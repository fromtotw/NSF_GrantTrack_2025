import { AgentConfig, NSFGrant } from "@shared/schema";
import { OpenAIService } from "./openai";
import { EmailService } from "./emailService";
import { FileManager } from "./fileManager";
import fs from 'fs/promises';
import path from 'path';

export class AgentService {
  private openai: OpenAIService;
  private emailService: EmailService;
  private fileManager: FileManager;
  private configPath: string;

  constructor() {
    this.openai = new OpenAIService();
    this.emailService = new EmailService();
    this.fileManager = new FileManager();
    this.configPath = path.join(process.cwd(), 'data', 'agent-config.json');
  }

  async saveConfig(config: AgentConfig): Promise<AgentConfig> {
    const now = new Date().toISOString();
    const configWithTimestamps: AgentConfig = {
      ...config,
      id: config.id || 'default',
      createdAt: config.createdAt || now,
      updatedAt: now
    };

    await fs.mkdir(path.dirname(this.configPath), { recursive: true });
    await fs.writeFile(this.configPath, JSON.stringify(configWithTimestamps, null, 2));
    
    console.log('Agent configuration saved:', configWithTimestamps.name);
    return configWithTimestamps;
  }

  async getConfig(): Promise<AgentConfig | null> {
    try {
      const data = await fs.readFile(this.configPath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      return null;
    }
  }

  async analyzeNewGrants(newGrants: NSFGrant[]): Promise<void> {
    const config = await this.getConfig();
    if (!config || !config.isActive || newGrants.length === 0) {
      console.log('Agent is inactive or no new grants to analyze');
      return;
    }

    console.log(`Running AI agent analysis for ${newGrants.length} new grants with keywords: ${config.keywords.join(', ')}`);

    try {
      // Analyze grants with AI
      const analysisResults = await this.openai.batchAnalyzeGrants(newGrants, config.keywords);
      
      // Filter by relevance score
      const relevantGrants = analysisResults.filter(
        result => result.analysis.isRelevant && result.analysis.relevanceScore >= config.minRelevanceScore
      );

      console.log(`Found ${relevantGrants.length} relevant grants out of ${newGrants.length} analyzed`);

      if (relevantGrants.length > 0) {
        // Send email with results
        const success = await this.emailService.sendGrantMatches(
          relevantGrants.map(r => ({ grant: r.grant, analysis: r.analysis })),
          config.keywords,
          config.email
        );

        if (success) {
          console.log(`Email sent successfully to ${config.email} with ${relevantGrants.length} matching grants`);
        } else {
          console.error('Failed to send email notification');
        }
      }

      // Update last run time
      await this.updateLastRunTime();

    } catch (error) {
      console.error('Error in agent analysis:', error);
      throw error;
    }
  }

  async testAgent(): Promise<{ matchCount: number; totalAnalyzed: number }> {
    const config = await this.getConfig();
    if (!config || !config.keywords || config.keywords.length === 0) {
      throw new Error('Agent not configured or no keywords set');
    }

    if (!config.email) {
      throw new Error('No email configured for agent');
    }

    console.log('Running agent test with current configuration');

    // Get recent grants for testing (last 50 grants)
    const allGrants = await this.fileManager.loadGrantsFromMonthlyFiles();
    const recentGrants = allGrants.slice(0, 50); // Test with 50 most recent grants

    if (recentGrants.length === 0) {
      throw new Error('No grants available for testing');
    }

    // Analyze grants
    const analysisResults = await this.openai.batchAnalyzeGrants(recentGrants, config.keywords);
    
    // Filter by relevance score
    const relevantGrants = analysisResults.filter(
      result => result.analysis.isRelevant && result.analysis.relevanceScore >= config.minRelevanceScore
    );

    // Send test email
    const success = await this.emailService.sendGrantMatches(
      relevantGrants.map(r => ({ grant: r.grant, analysis: r.analysis })),
      config.keywords,
      config.email,
      'grants@nsftracker.app' // from email
    );

    if (!success) {
      throw new Error('Failed to send test email');
    }

    return {
      matchCount: relevantGrants.length,
      totalAnalyzed: recentGrants.length
    };
  }

  private async updateLastRunTime(): Promise<void> {
    const config = await this.getConfig();
    if (config) {
      config.lastRunAt = new Date().toISOString();
      await this.saveConfig(config);
    }
  }

  async isConfigured(): Promise<boolean> {
    const config = await this.getConfig();
    return !!(config && config.keywords && config.keywords.length > 0 && config.email);
  }
}