import { NSFGrant, InsertGrant, GrantFilters, GrantStats, AgentConfig, User, UpsertUser } from "@shared/schema";
import { FileManager } from './services/fileManager';
import { NSFApiService } from './services/nsfApi';
import { AgentService } from './services/agentService';
import { NotificationSchedulerService } from './services/notificationScheduler';
import { AuthService } from './services/authService';
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  refreshGrantsData(): Promise<void>;
  fetchAllHistoricalData(): Promise<void>;
  getGrants(filters?: GrantFilters): Promise<{ grants: NSFGrant[]; total: number }>;
  getStats(): Promise<GrantStats | null>;
  getCurrentMonthStats(): Promise<{ fundPrograms: { name: string; count: number }[], totalGrants: number, totalFunding: number } | null>;
  getCategories(): Promise<string[]>;
  getFundPrograms(): Promise<string[]>;
  startAutoRefresh(): void;
  
  // Agent methods
  saveAgentConfig(config: AgentConfig): Promise<AgentConfig>;
  getAgentConfig(): Promise<AgentConfig | null>;
  testAgent(): Promise<{ matchCount: number; totalAnalyzed: number }>;
  
  // User operations (IMPORTANT) these user operations are mandatory for Replit Auth.
  getUser(id: string): Promise<any>;
  upsertUser(user: UpsertUser): Promise<User>;
}

export class MemStorage implements IStorage {
  private fileManager: FileManager;
  private nsfApi: NSFApiService;
  private agentService: AgentService;
  private authService: AuthService;
  private notificationScheduler: NotificationSchedulerService;
  private refreshInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.fileManager = new FileManager();
    this.nsfApi = new NSFApiService();
    this.agentService = new AgentService();
    this.authService = new AuthService();
    this.notificationScheduler = new NotificationSchedulerService();
    this.startAutoRefresh();
    this.startNotificationScheduler();
  }

  private async startNotificationScheduler(): Promise<void> {
    try {
      await this.notificationScheduler.startScheduler();
    } catch (error) {
      console.error('Error starting notification scheduler:', error);
    }
  }

  async refreshGrantsData(daysBack: number = 7): Promise<void> {
    try {
      console.log('Starting NSF grants data refresh...');
      const newGrants = await this.nsfApi.fetchRecentGrants(daysBack);
      
      if (newGrants.length > 0) {
        // Group grants by their actual year/month so they go into the correct monthly files
        const grantsByMonth = new Map<string, { year: number; month: number; grants: NSFGrant[] }>();
        
        for (const grant of newGrants) {
          let year: number;
          let month: number;
          
          if (grant.date) {
            // Grant dates are in MM/DD/YYYY format
            const parts = grant.date.split('/');
            if (parts.length === 3) {
              month = parseInt(parts[0], 10);
              year = parseInt(parts[2], 10);
            } else {
              const d = new Date(grant.date);
              year = d.getFullYear();
              month = d.getMonth() + 1;
            }
          } else {
            const now = new Date();
            year = now.getFullYear();
            month = now.getMonth() + 1;
          }
          
          const key = `${year}-${String(month).padStart(2, '0')}`;
          if (!grantsByMonth.has(key)) {
            grantsByMonth.set(key, { year, month, grants: [] });
          }
          grantsByMonth.get(key)!.grants.push(grant);
        }
        
        // Save each month's grants to the correct monthly file
        for (const { year, month, grants } of grantsByMonth.values()) {
          await this.fileManager.saveGrantsForMonth(grants, year, month);
        }
        
        // Run agent analysis on new grants
        try {
          await this.agentService.analyzeNewGrants(newGrants);
        } catch (agentError) {
          console.error('Error in agent analysis:', agentError);
        }
      }
      
      // Always regenerate stats after refresh to pick up any calculation changes
      await this.fileManager.forceStatsUpdate();
      
      console.log('Data refresh completed successfully');
    } catch (error) {
      console.error('Error refreshing grants data:', error);
      throw error;
    }
  }

  async fetchAllHistoricalData(): Promise<void> {
    try {
      console.log('Starting to fetch all historical NSF grants data from January 2023...');
      await this.nsfApi.fetchAllHistoricalGrants();
      console.log('Historical data fetch completed successfully');
    } catch (error) {
      console.error('Error fetching historical grants data:', error);
      throw error;
    }
  }

  async getGrants(filters?: GrantFilters): Promise<{ grants: NSFGrant[]; total: number }> {
    // Load from monthly files only
    let grants = await this.fileManager.loadGrantsFromMonthlyFiles();
    
    if (!filters) {
      return { grants: grants.slice(0, 25), total: grants.length };
    }

    // Apply filters
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      grants = grants.filter(grant => 
        grant.title.toLowerCase().includes(query) ||
        grant.awardeeName.toLowerCase().includes(query) ||
        grant.piFirstName.toLowerCase().includes(query) ||
        grant.piLastName.toLowerCase().includes(query) ||
        grant.abstractText?.toLowerCase().includes(query)
      );
    }

    if (filters.dateFrom || filters.dateTo) {
      // Helper to parse MM/DD/YYYY format correctly
      const parseGrantDate = (dateStr: string) => {
        if (!dateStr) return new Date(0);
        // Grant dates are in MM/DD/YYYY format
        const [month, day, year] = dateStr.split('/');
        if (month && day && year) {
          return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        }
        return new Date(dateStr);
      };
      
      grants = grants.filter(grant => {
        const grantDate = parseGrantDate(grant.date);
        const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : new Date('1900-01-01');
        const toDate = filters.dateTo ? new Date(filters.dateTo) : new Date('2100-01-01');
        // Set toDate to end of day for inclusive filtering
        toDate.setHours(23, 59, 59, 999);
        return grantDate >= fromDate && grantDate <= toDate;
      });
    }

    if (filters.fundPrograms && filters.fundPrograms.length > 0) {
      grants = grants.filter(grant => 
        filters.fundPrograms!.some(program => 
          (grant.fundProgramName || '') === program
        )
      );
    }

    if (filters.minAmount || filters.maxAmount) {
      grants = grants.filter(grant => {
        const amount = parseInt(grant.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
        const min = filters.minAmount || 0;
        const max = filters.maxAmount || Number.MAX_SAFE_INTEGER;
        return amount >= min && amount <= max;
      });
    }

    if (filters.selectedState) {
      grants = grants.filter(grant => 
        grant.awardeeStateCode === filters.selectedState
      );
    }

    // Helper to parse MM/DD/YYYY format for sorting
    const parseDate = (dateStr: string) => {
      if (!dateStr) return new Date(0);
      const [month, day, year] = dateStr.split('/');
      if (month && day && year) {
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
      return new Date(dateStr);
    };

    // Apply sorting
    if (filters.sortBy) {
      grants.sort((a, b) => {
        switch (filters.sortBy) {
          case 'date':
            return parseDate(b.date).getTime() - parseDate(a.date).getTime();
          case 'amount':
            const amountA = parseInt(a.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
            const amountB = parseInt(b.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
            return amountB - amountA;
          case 'title':
            return a.title.localeCompare(b.title);
          case 'institution':
            return a.awardeeName.localeCompare(b.awardeeName);
          default:
            return 0;
        }
      });
    } else {
      // Default sort by date (newest first)
      grants.sort((a, b) => parseDate(b.date).getTime() - parseDate(a.date).getTime());
    }

    const total = grants.length;
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 25;
    const startIndex = (page - 1) * pageSize;
    const paginatedGrants = grants.slice(startIndex, startIndex + pageSize);

    return { grants: paginatedGrants, total };
  }

  async getStats(): Promise<GrantStats | null> {
    return await this.fileManager.loadStats();
  }

  async getCurrentMonthStats(): Promise<{ fundPrograms: { name: string; count: number }[], totalGrants: number, totalFunding: number } | null> {
    return await this.fileManager.getCurrentMonthStats();
  }

  async getCategories(): Promise<string[]> {
    // Get monthly files only
    const monthlyFiles = await this.fileManager.getMonthlyFiles();
    return monthlyFiles;
  }

  async getFundPrograms(): Promise<string[]> {
    // Load all grants and get unique fund program names with counts
    const grants = await this.fileManager.loadGrantsFromMonthlyFiles();
    const fundProgramCounts = new Map<string, number>();
    
    grants.forEach(grant => {
      if (grant.fundProgramName && grant.fundProgramName.trim()) {
        const program = grant.fundProgramName;
        fundProgramCounts.set(program, (fundProgramCounts.get(program) || 0) + 1);
      }
    });
    
    // Sort by count (most popular first), then alphabetically
    return Array.from(fundProgramCounts.entries())
      .sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1]; // Sort by count descending
        return a[0].localeCompare(b[0]); // Then alphabetically
      })
      .map(([program]) => program);
  }

  startAutoRefresh(): void {
    // Refresh every 3 days (3 * 24 * 60 * 60 * 1000 milliseconds)
    const threeDaysInMs = 3 * 24 * 60 * 60 * 1000;
    
    console.log('Starting automatic refresh every 3 days...');
    
    // Check if we need an immediate refresh on startup
    this.checkAndRefreshIfNeeded();
    
    this.refreshInterval = setInterval(async () => {
      try {
        console.log('Running scheduled data refresh...');
        await this.refreshGrantsData();
        console.log('Scheduled refresh completed successfully');
      } catch (error) {
        console.error('Error in scheduled refresh:', error);
      }
    }, threeDaysInMs);
  }

  private async checkAndRefreshIfNeeded(): Promise<void> {
    try {
      const stats = await this.fileManager.loadStats();
      if (stats && stats.lastUpdated) {
        const lastUpdated = new Date(stats.lastUpdated);
        const now = new Date();
        const daysSinceLastUpdate = (now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60 * 24);
        
        if (daysSinceLastUpdate >= 3) {
          // Fetch all missing days plus a 1-day buffer to avoid gaps
          const daysToFetch = Math.ceil(daysSinceLastUpdate) + 1;
          console.log(`Data is ${daysSinceLastUpdate.toFixed(1)} days old. Running catch-up refresh for ${daysToFetch} days...`);
          await this.refreshGrantsData(daysToFetch);
        } else {
          console.log(`Data is ${daysSinceLastUpdate.toFixed(1)} days old. No immediate refresh needed.`);
        }
      } else {
        console.log('No stats found. Running immediate refresh...');
        await this.refreshGrantsData();
      }
    } catch (error) {
      console.error('Error checking refresh status:', error);
      // If we can't check, try to refresh anyway
      try {
        await this.refreshGrantsData();
      } catch (refreshError) {
        console.error('Error in fallback refresh:', refreshError);
      }
    }
  }

  stopAutoRefresh(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
      console.log('Automatic refresh stopped');
    }
  }

  // Agent methods
  async saveAgentConfig(config: AgentConfig): Promise<AgentConfig> {
    return await this.agentService.saveConfig(config);
  }

  async getAgentConfig(): Promise<AgentConfig | null> {
    return await this.agentService.getConfig();
  }

  async testAgent(): Promise<{ matchCount: number; totalAnalyzed: number }> {
    return await this.agentService.testAgent();
  }

  // User operations (IMPORTANT) these user operations are mandatory for Replit Auth.
  async getUser(id: string): Promise<any> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    if (!user) return undefined;
    
    // Add calculated fields
    return {
      ...user,
      isSubscriptionActive: this.authService.isSubscriptionActive(user),
      trialDaysRemaining: this.authService.getTrialDaysRemaining(user)
    };
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.email,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }
}

export const storage = new MemStorage();
