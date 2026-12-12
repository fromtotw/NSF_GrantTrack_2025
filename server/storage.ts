import { NSFGrant, InsertGrant, GrantFilters, GrantStats, AgentConfig, User, UpsertUser } from "@shared/schema";
import { FileManager } from './services/fileManager';
import { grantStore } from './services/grantStore';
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
        const insertedGrants = await grantStore.insertNewGrants(newGrants);
        console.log(`Upserted grants into database: ${insertedGrants.length} new of ${newGrants.length} fetched`);

        if (insertedGrants.length > 0) {
          await this.agentService.sendGrantRefreshSummary(insertedGrants);

          // Analyze only rows newly inserted by this refresh to avoid duplicate alerts.
          try {
            await this.agentService.analyzeNewGrants(insertedGrants);
          } catch (agentError) {
            console.error('Error in agent analysis:', agentError);
          }
        }
      }

      // Mark the refresh time so staleness checks work across restarts/deployments
      await grantStore.setLastUpdated();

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
    return await grantStore.getGrants(filters);
  }

  async getStats(): Promise<GrantStats | null> {
    return await grantStore.getStats();
  }

  async getCurrentMonthStats(): Promise<{ fundPrograms: { name: string; count: number }[], totalGrants: number, totalFunding: number } | null> {
    return await grantStore.getCurrentMonthStats();
  }

  async getCategories(): Promise<string[]> {
    return await grantStore.getMonths();
  }

  async getFundPrograms(): Promise<string[]> {
    return await grantStore.getFundPrograms();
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
      const lastUpdatedIso = await grantStore.getLastUpdated();
      if (lastUpdatedIso) {
        const lastUpdated = new Date(lastUpdatedIso);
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
