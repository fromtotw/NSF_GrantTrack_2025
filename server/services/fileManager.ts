import fs from 'fs/promises';
import path from 'path';
import { NSFGrant, GrantStats } from '@shared/schema';

export class FileManager {
  private dataDir = path.join(process.cwd(), 'data');
  private grantsDir = path.join(this.dataDir, 'grants');

  async ensureDirectories(): Promise<void> {
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
      await fs.mkdir(this.grantsDir, { recursive: true });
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

    // Save summary stats
    await this.saveStats(grants);
  }

  private async saveStats(newGrants: NSFGrant[]): Promise<void> {
    const allGrants = await this.loadAllGrants();
    
    const stats: GrantStats = {
      totalGrants: allGrants.length,
      totalFunding: allGrants.reduce((sum, grant) => {
        const amount = parseInt(grant.fundsObligatedAmt.replace(/[^\d]/g, '')) || 0;
        return sum + amount;
      }, 0),
      uniqueInstitutions: new Set(allGrants.map(g => g.awardeeName)).size,
      newGrants: newGrants.length,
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
}
