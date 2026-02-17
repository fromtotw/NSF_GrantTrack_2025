import fs from 'fs/promises';
import path from 'path';
import { NSFGrant, GrantStats } from '@shared/schema';

export class FileManager {
  private dataDir = path.join(process.cwd(), 'data');
  private grantsDir = path.join(this.dataDir, 'grants');
  private monthlyDir = path.join(this.dataDir, 'monthly_grants');
  private cachedGrants: NSFGrant[] | null = null;
  private cacheTimestamp: number = 0;

  async ensureDirectories(): Promise<void> {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
      await fs.mkdir(this.grantsDir, { recursive: true });
      await fs.mkdir(this.monthlyDir, { recursive: true });
    } catch (error) {
      console.error('Error creating directories:', error);
    }
  }

  async saveGrantsByCategory(grants: NSFGrant[]): Promise<void> {
    await this.ensureDirectories();
    
    // Group grants by file category
    const groupedGrants = grants.reduce((acc, grant) => {
      const category = grant.fileCategory;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(grant);
      return acc;
    }, {} as Record<string, NSFGrant[]>);

    // Save each category to its own file
    for (const [category, categoryGrants] of Object.entries(groupedGrants)) {
      const filename = `${category}.json`;
      const filepath = path.join(this.grantsDir, filename);
      
      try {
        // Read existing data if file exists
        let existingGrants: NSFGrant[] = [];
        try {
          const existingData = await fs.readFile(filepath, 'utf-8');
          existingGrants = JSON.parse(existingData);
        } catch (error) {
          // File doesn't exist or is invalid, start fresh
        }

        // Merge with existing grants (avoid duplicates by ID)
        const existingIds = new Set(existingGrants.map(g => g.id));
        const newGrants = categoryGrants.filter(g => !existingIds.has(g.id));
        const mergedGrants = [...existingGrants, ...newGrants];

        await fs.writeFile(filepath, JSON.stringify(mergedGrants, null, 2));
        console.log(`Saved ${newGrants.length} new grants to ${filename} (total: ${mergedGrants.length})`);
      } catch (error) {
        console.error(`Error saving grants to ${filename}:`, error);
      }
    }

    this.invalidateCache();
    
    // Save summary stats
    await this.saveStats(grants);
  }

  private async saveStats(newGrants: NSFGrant[]): Promise<void> {
    // Load grants from monthly files only
    const allGrants = await this.loadGrantsFromMonthlyFiles();
    
    // Calculate last month's grants count
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthYear = lastMonth.getFullYear();
    const lastMonthNumber = lastMonth.getMonth() + 1; // 1-based
    
    const lastMonthGrants = allGrants.filter(grant => {
      if (!grant.date) return false;
      const parts = grant.date.split('/');
      if (parts.length !== 3) return false;
      const grantMonth = parseInt(parts[0]);
      const grantYear = parseInt(parts[2]);
      return grantYear === lastMonthYear && grantMonth === lastMonthNumber;
    });
    
    const stats: GrantStats = {
      totalGrants: allGrants.length,
      totalFunding: allGrants.reduce((sum, grant) => {
        const amount = parseInt(grant.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
        return sum + amount;
      }, 0),
      uniqueInstitutions: new Set(allGrants.map(g => g.awardeeName)).size,
      newGrants: lastMonthGrants.length, // Now shows actual last month count
      lastUpdated: new Date().toISOString()
    };

    const statsPath = path.join(this.dataDir, 'stats.json');
    await fs.writeFile(statsPath, JSON.stringify(stats, null, 2));
  }

  async loadAllGrants(): Promise<NSFGrant[]> {
    await this.ensureDirectories();
    
    try {
      const files = await fs.readdir(this.grantsDir);
      const jsonFiles = files.filter(file => file.endsWith('.json'));
      
      const allGrants: NSFGrant[] = [];
      const seenIds = new Set<string>();
      
      for (const file of jsonFiles) {
        try {
          const filepath = path.join(this.grantsDir, file);
          const data = await fs.readFile(filepath, 'utf-8');
          const grants: NSFGrant[] = JSON.parse(data);
          
          // Add only unique grants based on ID
          grants.forEach(grant => {
            if (!seenIds.has(grant.id)) {
              seenIds.add(grant.id);
              allGrants.push(grant);
            }
          });
        } catch (error) {
          console.error(`Error reading file ${file}:`, error);
        }
      }
      
      return allGrants;
    } catch (error) {
      console.error('Error loading grants:', error);
      return [];
    }
  }

  async loadStats(): Promise<GrantStats | null> {
    try {
      const statsPath = path.join(this.dataDir, 'stats.json');
      const data = await fs.readFile(statsPath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      return null;
    }
  }

  async forceStatsUpdate(): Promise<void> {
    // Force stats regeneration by calling saveStats with empty array
    // This will trigger the new last month calculation logic
    await this.saveStats([]);
  }

  async saveGrantsForMonth(grants: NSFGrant[], year: number, month: number): Promise<void> {
    await this.ensureDirectories();
    
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const filename = `${monthKey}.csv`;
    const filepath = path.join(this.monthlyDir, filename);
    const jsonFilepath = path.join(this.monthlyDir, `${monthKey}.json`);
    
    try {
      // Read existing grants if file exists
      let existingGrants: NSFGrant[] = [];
      try {
        const existingData = await fs.readFile(jsonFilepath, 'utf-8');
        existingGrants = JSON.parse(existingData);
      } catch (error) {
        // File doesn't exist or is invalid, start fresh
      }

      // Merge with existing grants (avoid duplicates by ID)
      const existingIds = new Set(existingGrants.map(g => g.id));
      const newGrants = grants.filter(g => !existingIds.has(g.id));
      const mergedGrants = [...existingGrants, ...newGrants];

      if (newGrants.length === 0) {
        console.log(`No new grants to add to ${filename} (all already exist)`);
        return;
      }

      // Convert merged grants to CSV format
      const csvHeader = 'id,agency,title,abstractText,awardeeCity,awardeeName,awardeeStateCode,awardeeZipCode,date,startDate,expDate,fundsObligatedAmt,estimatedTotalAmt,piFirstName,piLastName,piEmail,fundProgramName,cfdaNumber,transType,perfCity,perfStateCode,perfLocation,coPDPI,poName,poEmail,poPhone,primaryProgram,fetchedAt,category\n';
      
      const csvRows = mergedGrants.map(grant => {
        // Escape commas and quotes in text fields
        const escapeCSV = (value: string) => {
          if (value.includes(',') || value.includes('"') || value.includes('\n')) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return value;
        };
        
        return [
          grant.id,
          grant.agency,
          escapeCSV(grant.title),
          escapeCSV(grant.abstractText || ''),
          escapeCSV(grant.awardeeCity || ''),
          escapeCSV(grant.awardeeName),
          grant.awardeeStateCode || '',
          grant.awardeeZipCode || '',
          grant.date || '',
          grant.startDate || '',
          grant.expDate || '',
          grant.fundsObligatedAmt,
          grant.estimatedTotalAmt,
          escapeCSV(grant.piFirstName || ''),
          escapeCSV(grant.piLastName || ''),
          grant.piEmail || '',
          escapeCSV(grant.fundProgramName || ''),
          grant.cfdaNumber || '',
          grant.transType || '',
          escapeCSV(grant.perfCity || ''),
          grant.perfStateCode || '',
          escapeCSV(grant.perfLocation || ''),
          escapeCSV(grant.coPDPI || ''),
          escapeCSV(grant.poName || ''),
          grant.poEmail || '',
          grant.poPhone || '',
          escapeCSV(grant.primaryProgram || ''),
          grant.fetchedAt,
          escapeCSV(grant.category)
        ].join(',');
      });
      
      const csvContent = csvHeader + csvRows.join('\n');
      await fs.writeFile(filepath, csvContent);
      
      console.log(`Saved ${newGrants.length} new grants to ${filename} (total: ${mergedGrants.length})`);
      
      // Save merged grants as JSON for easier loading in the app
      await fs.writeFile(jsonFilepath, JSON.stringify(mergedGrants));
      
      this.invalidateCache();
      
      // Update global stats after saving monthly data
      await this.saveStats(newGrants);
      
    } catch (error) {
      console.error(`Error saving grants for ${monthKey}:`, error);
    }
  }

  invalidateCache(): void {
    this.cachedGrants = null;
    this.cacheTimestamp = 0;
  }

  async loadGrantsFromMonthlyFiles(): Promise<NSFGrant[]> {
    if (this.cachedGrants !== null) {
      return this.cachedGrants;
    }

    await this.ensureDirectories();
    
    try {
      const files = await fs.readdir(this.monthlyDir);
      const jsonFiles = files.filter(file => file.endsWith('.json'));
      
      const allGrants: NSFGrant[] = [];
      const seenIds = new Set<string>();
      
      for (const file of jsonFiles) {
        try {
          const filepath = path.join(this.monthlyDir, file);
          const rawData = await fs.readFile(filepath, 'utf-8');
          const grants: NSFGrant[] = JSON.parse(rawData);
          
          for (let i = 0; i < grants.length; i++) {
            const grant = grants[i];
            if (!seenIds.has(grant.id)) {
              seenIds.add(grant.id);
              grant.abstractText = grant.abstractText ? grant.abstractText.substring(0, 200) : '';
              allGrants.push(grant);
            }
          }
        } catch (error) {
          console.error(`Error reading monthly file ${file}:`, error);
        }
      }
      
      this.cachedGrants = allGrants;
      this.cacheTimestamp = Date.now();
      console.log(`Loaded and cached ${allGrants.length} grants from ${jsonFiles.length} monthly files`);
      return allGrants;
    } catch (error) {
      console.error('Error loading grants from monthly files:', error);
      return [];
    }
  }

  async getGrantCategories(): Promise<string[]> {
    await this.ensureDirectories();
    
    try {
      const files = await fs.readdir(this.grantsDir);
      return files
        .filter(file => file.endsWith('.json'))
        .map(file => file.replace('.json', ''));
    } catch (error) {
      return [];
    }
  }

  async getMonthlyFiles(): Promise<string[]> {
    await this.ensureDirectories();
    
    try {
      const files = await fs.readdir(this.monthlyDir);
      return files
        .filter(file => file.endsWith('.csv'))
        .map(file => file.replace('.csv', ''))
        .sort(); // Sort chronologically
    } catch (error) {
      return [];
    }
  }

  async getCurrentMonthStats(): Promise<{ fundPrograms: { name: string; count: number }[], totalGrants: number, totalFunding: number } | null> {
    await this.ensureDirectories();
    
    try {
      // Get the most recent month file
      const monthlyFiles = await this.getMonthlyFiles();
      if (monthlyFiles.length === 0) {
        return null;
      }
      
      // Sort and get the latest month
      const latestMonth = monthlyFiles.sort().reverse()[0];
      const filepath = path.join(this.monthlyDir, `${latestMonth}.json`);
      
      const data = await fs.readFile(filepath, 'utf-8');
      const grants: NSFGrant[] = JSON.parse(data);
      
      // Count grants by fund program category
      const programCounts = grants.reduce((acc, grant) => {
        const category = grant.category || 'Other';
        acc[category] = (acc[category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      // Convert to array and sort by count (descending)
      const fundPrograms = Object.entries(programCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
      
      // Calculate total funding
      const totalFunding = grants.reduce((sum, grant) => {
        const amount = parseInt(grant.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
        return sum + amount;
      }, 0);
      
      return {
        fundPrograms,
        totalGrants: grants.length,
        totalFunding
      };
    } catch (error) {
      console.error('Error loading current month stats:', error);
      return null;
    }
  }
}
