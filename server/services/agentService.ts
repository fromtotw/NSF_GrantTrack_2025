import { AgentConfig, NSFGrant } from "@shared/schema";
import { OpenAIService } from "./openai";
import { EmailService } from "./emailService";
import { multiEmailService } from "./alternativeEmailService";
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
        // Generate email content
        const matches = relevantGrants.map(r => ({ grant: r.grant, analysis: r.analysis }));
        const emailContent = this.emailService.generateGrantMatchesEmail(matches, config.keywords, 'grants@nsftracker.app');
        
        // Try alternative email services first, fallback to SendGrid
        const emailResult = await multiEmailService.sendEmail(
          config, 
          `${relevantGrants.length} New Matching NSF Grants Found`,
          emailContent
        );

        if (emailResult.success) {
          console.log(`Email sent successfully to ${config.email} with ${relevantGrants.length} matching grants using ${emailResult.provider}`);
        } else {
          console.log('Alternative email services failed, trying SendGrid...');
          const fallbackSuccess = await this.emailService.sendEmail({
            to: config.email,
            from: 'grants@nsftracker.app',
            subject: `${relevantGrants.length} New Matching NSF Grants Found`,
            html: emailContent
          });

          if (fallbackSuccess) {
            console.log(`Email sent successfully to ${config.email} using SendGrid fallback`);
          } else {
            console.error('All email services failed:', emailResult.error);
          }
        }
      }

      // Update last run time
      await this.updateLastRunTime();

    } catch (error: any) {
      console.error('Error in agent analysis:', error);
      
      // Handle specific OpenAI quota errors gracefully
      if (error.code === 'insufficient_quota' || error.status === 429) {
        console.log('OpenAI API quota exceeded - agent will retry on next data refresh cycle');
        
        // Notify user about quota issue via email
        const quotaEmailContent = `
          <html>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
              <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
                <h2 style="color: #dc3545;">NSF Grants Agent - API Quota Issue</h2>
                <p>Your AI grants agent encountered an API quota limitation and couldn't analyze new grants.</p>
                <p><strong>What happened:</strong> OpenAI API usage limit reached</p>
                <p><strong>What to do:</strong> Check your OpenAI billing dashboard and increase your quota limit</p>
                <p><strong>Next steps:</strong> The agent will automatically retry when new grants are refreshed in 3 days</p>
              </div>
            </body>
          </html>
        `;
        
        const emailResult = await multiEmailService.sendEmail(
          config, 
          'NSF Grants Agent - API Quota Exceeded',
          quotaEmailContent
        );
        
        return; // Don't throw error, just log and continue
      }
      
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

    try {
      // Analyze grants
      const analysisResults = await this.openai.batchAnalyzeGrants(recentGrants, config.keywords);
      
      // Filter by relevance score
      const relevantGrants = analysisResults.filter(
        result => result.analysis.isRelevant && result.analysis.relevanceScore >= config.minRelevanceScore
      );

      // Generate email content
      const matches = relevantGrants.map(r => ({ grant: r.grant, analysis: r.analysis }));
      const emailContent = this.emailService.generateGrantMatchesEmail(matches, config.keywords, 'grants@nsftracker.app');
      
      // Try alternative email services first
      const emailResult = await multiEmailService.sendEmail(
        config, 
        `Test: ${relevantGrants.length} Matching NSF Grants Found`,
        emailContent
      );

      let emailSuccess = emailResult.success;
      if (!emailSuccess) {
        // Fallback to SendGrid
        emailSuccess = await this.emailService.sendEmail({
          to: config.email,
          from: 'grants@nsftracker.app',
          subject: `Test: ${relevantGrants.length} Matching NSF Grants Found`,
          html: emailContent
        });
      }

      if (!emailSuccess) {
        console.log('Email services failed, but returning test results anyway');
      }

      return {
        matchCount: relevantGrants.length,
        totalAnalyzed: recentGrants.length
      };

    } catch (error: any) {
      console.error('Error in agent test:', error);
      
      // Handle OpenAI quota errors gracefully
      if (error.code === 'insufficient_quota' || error.status === 429) {
        return {
          matchCount: 0,
          totalAnalyzed: recentGrants.length
        };
      }
      
      throw error;
    }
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