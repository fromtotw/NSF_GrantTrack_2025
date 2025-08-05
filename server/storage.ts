import { NSFGrant, InsertGrant, GrantFilters, GrantStats } from "@shared/schema";
import { FileManager } from './services/fileManager';
import { NSFApiService } from './services/nsfApi';

export interface IStorage {
  refreshGrantsData(): Promise<void>;
  fetchAllHistoricalData(): Promise<void>;
  getGrants(filters?: GrantFilters): Promise<{ grants: NSFGrant[]; total: number }>;
  getStats(): Promise<GrantStats | null>;
  getCurrentMonthStats(): Promise<{ fundPrograms: { name: string; count: number }[], totalGrants: number, totalFunding: number } | null>;
  getCategories(): Promise<string[]>;
  startAutoRefresh(): void;
}

export class MemStorage implements IStorage {
  private fileManager: FileManager;
  private nsfApi: NSFApiService;
  private refreshInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.fileManager = new FileManager();
    this.nsfApi = new NSFApiService();
    this.startAutoRefresh();
  }

  async refreshGrantsData(): Promise<void> {
    try {
      console.log('Starting NSF grants data refresh...');
      const newGrants = await this.nsfApi.fetchLastMonthGrants();
      
      // Save to monthly CSV files instead of category files
      if (newGrants.length > 0) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1; // 1-based month
        await this.fileManager.saveGrantsForMonth(newGrants, year, month);
      }
      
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
      grants = grants.filter(grant => {
        const grantDate = new Date(grant.date);
        const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : new Date('1900-01-01');
        const toDate = filters.dateTo ? new Date(filters.dateTo) : new Date('2100-01-01');
        return grantDate >= fromDate && grantDate <= toDate;
      });
    }

    if (filters.fundPrograms && filters.fundPrograms.length > 0) {
      grants = grants.filter(grant => {
        return filters.fundPrograms!.some(program => {
          const grantCategory = grant.category.toLowerCase();
          const grantFundProgram = grant.fundProgramName.toLowerCase();
          const grantTitle = grant.title.toLowerCase();
          const grantAbstract = (grant.abstractText || '').toLowerCase();
          const filterProgram = program.toLowerCase();
          
          // Direct category match (exact or partial)
          if (grantCategory.includes(filterProgram) || 
              filterProgram.includes(grantCategory)) {
            return true;
          }
          
          // Check against fund program name and other fields for better matching
          const allText = grantFundProgram + ' ' + grantTitle + ' ' + grantAbstract;
          
          // Map filter names to search terms
          switch (filterProgram) {
            case 'social sciences':
              return allText.includes('social') || allText.includes('psychology') || 
                     allText.includes('anthropology') || allText.includes('sociology') ||
                     allText.includes('economics') || allText.includes('political') ||
                     allText.includes('linguistics') || allText.includes('behavioral');
                     
            case 'education':
              return allText.includes('education') || allText.includes('teaching') ||
                     allText.includes('learning') || allText.includes('student') ||
                     allText.includes('curriculum') || grantFundProgram.includes('iuse') ||
                     grantFundProgram.includes('twoyear college') || grantFundProgram.includes('i-corps') ||
                     grantFundProgram.includes('stem ed');
                     
            case 'environmental sciences':
              return allText.includes('environmental') || allText.includes('environment') ||
                     allText.includes('sustainability') || allText.includes('conservation') ||
                     allText.includes('pollution') || allText.includes('renewable') ||
                     grantFundProgram.includes('enve');
                     
            case 'chemistry':
              return allText.includes('chemistry') || allText.includes('chemical') ||
                     allText.includes('catalysis') || allText.includes('synthesis') ||
                     allText.includes('reaction') || allText.includes('molecules') ||
                     grantFundProgram.includes('che');
                     
            case 'computer & information science':
              return allText.includes('computer') || allText.includes('information') ||
                     allText.includes('cyberspace') || allText.includes('cybersecurity') ||
                     allText.includes('networking') || allText.includes('software') ||
                     allText.includes('algorithmic') || grantFundProgram.includes('ci');
                     
            case 'biological sciences':
              return allText.includes('biological') || allText.includes('bio') ||
                     allText.includes('ecology') || allText.includes('evolution') ||
                     allText.includes('genetics') || allText.includes('molecular');
                     
            case 'engineering':
              return allText.includes('engineering') || allText.includes('engineer') ||
                     grantFundProgram.includes('epmd') || allText.includes('manufacturing');
                     
            case 'mathematical sciences':
              return allText.includes('mathematical') || allText.includes('mathematics') ||
                     allText.includes('algebra') || allText.includes('geometry') ||
                     allText.includes('analysis') || allText.includes('statistics');
                     
            case 'physical sciences':
              return allText.includes('physics') || allText.includes('physical') ||
                     allText.includes('astronomy') || allText.includes('quantum') ||
                     allText.includes('atomic') || allText.includes('materials research');
                     
            case 'geosciences':
              return allText.includes('geoscience') || allText.includes('geology') ||
                     allText.includes('atmospheric') || allText.includes('earth') ||
                     allText.includes('climate') || grantFundProgram.includes('geo');
                     
            default:
              // Fallback to partial match
              return grantCategory.includes(filterProgram);
          }
        });
      });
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

    // Apply sorting
    if (filters.sortBy) {
      grants.sort((a, b) => {
        switch (filters.sortBy) {
          case 'date':
            return new Date(b.date).getTime() - new Date(a.date).getTime();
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
      grants.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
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

  startAutoRefresh(): void {
    // Refresh every 3 days (3 * 24 * 60 * 60 * 1000 milliseconds)
    const threeDaysInMs = 3 * 24 * 60 * 60 * 1000;
    
    console.log('Starting automatic refresh every 3 days...');
    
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

  stopAutoRefresh(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
      console.log('Automatic refresh stopped');
    }
  }
}

export const storage = new MemStorage();
