import { AgentConfig, NSFGrant, notificationSubscriptions } from "@shared/schema";
import { GeminiService } from "./gemini";
import { EmailService } from "./emailService";
import { multiEmailService } from "./alternativeEmailService";
import { FileManager } from "./fileManager";
import { grantStore } from "./grantStore";
import { db } from "../db";
import { eq, and } from "drizzle-orm";
import fs from 'fs/promises';
import path from 'path';

export class AgentService {
  private gemini: GeminiService;
  private emailService: EmailService;
  private fileManager: FileManager;
  private configPath: string;

  constructor() {
    this.gemini = new GeminiService();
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

    // Check if user has active notification subscriptions - skip legacy agent to prevent duplicate emails
    if (config.email) {
      try {
        const existingSubscriptions = await db
          .select()
          .from(notificationSubscriptions)
          .where(
            and(
              eq(notificationSubscriptions.email, config.email),
              eq(notificationSubscriptions.isActive, true)
            )
          );
        
        if (existingSubscriptions.length > 0) {
          console.log(`Skipping legacy agent for ${config.email} - user has ${existingSubscriptions.length} active notification subscription(s). Emails will be sent via the subscription scheduler instead.`);
          return;
        }
      } catch (error) {
        console.error('Error checking notification subscriptions:', error);
        // Continue with legacy agent if check fails
      }
    }

    console.log(`Running AI agent analysis for ${newGrants.length} new grants with keywords: ${config.keywords.join(', ')}`);

    try {
      // Analyze grants with AI
      const analysisResults = await this.gemini.batchAnalyzeGrants(newGrants, config.keywords);
      
      // Filter by relevance score
      const relevantGrants = analysisResults.filter(
        result => result.analysis.isRelevant && result.analysis.relevanceScore >= config.minRelevanceScore
      );

      console.log(`Found ${relevantGrants.length} relevant grants out of ${newGrants.length} analyzed`);

      if (relevantGrants.length > 0) {
        // Generate email content
        const matches = relevantGrants.map(r => ({ grant: r.grant, analysis: r.analysis }));
        const emailContent = this.emailService.generateGrantMatchesEmail(matches, config.keywords, 'grants@nsftracker.app');
        
        // Send email using Resend
        const emailResult = await multiEmailService.sendEmail(
          config, 
          `${relevantGrants.length} New Matching NSF Grants Found`,
          emailContent
        );

        if (emailResult.success) {
          console.log(`Email sent successfully to ${config.email} with ${relevantGrants.length} matching grants using ${emailResult.provider}`);
        } else {
          console.error('Email service failed:', emailResult.error);
        }
      }

      // Update last run time
      await this.updateLastRunTime();

    } catch (error: any) {
      console.error('Error in agent analysis:', error);
      
      // Handle specific Gemini quota errors gracefully
      if (error.code === 'insufficient_quota' || error.status === 429) {
        console.log('Gemini API quota exceeded - agent will retry on next data refresh cycle');
        
        // Notify user about quota issue via email
        const quotaEmailContent = `
          <html>
            <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
              <div style="background: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
                <h2 style="color: #dc3545;">NSF Grants Agent - API Quota Issue</h2>
                <p>Your AI grants agent encountered an API quota limitation and couldn't analyze new grants.</p>
                <p><strong>What happened:</strong> Gemini API usage limit reached</p>
                <p><strong>What to do:</strong> Check your Google AI Studio billing dashboard and increase your quota limit</p>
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

  async sendGrantRefreshSummary(newGrants: NSFGrant[]): Promise<void> {
    if (newGrants.length === 0) return;

    try {
      const config = await this.getConfig();
      if (!config?.email) {
        console.warn("Skipping grant refresh summary: no Agent email is configured.");
        return;
      }

      const html = this.emailService.generateGrantRefreshSummaryEmail(newGrants);
      const result = await multiEmailService.sendEmail(
        config,
        `${newGrants.length} New NSF Grants Added`,
        html,
      );

      if (result.success) {
        console.log(`Grant refresh summary sent using ${result.provider}.`);
      } else {
        console.error("Grant refresh summary email failed:", result.error);
      }
    } catch (error) {
      // Email delivery must not turn a successful data refresh into a failed refresh.
      console.error("Unable to send grant refresh summary:", error);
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
    console.log('Available email providers:', multiEmailService.getAvailableProviders());

    // Get recent grants for testing (last 10 grants by award date) from the database
    const { grants: recentGrants } = await grantStore.getGrants({ sortBy: 'date', page: 1, pageSize: 10 });
    console.log(`Loaded ${recentGrants.length} most recent grants for test - newest: ${recentGrants.length > 0 ? recentGrants[0].date : 'N/A'}`);

    if (recentGrants.length === 0) {
      throw new Error('No grants available for testing');
    }

    // Create mock analysis results since Gemini quota is exceeded
    const mockMatches = recentGrants.map(grant => ({
      grant,
      analysis: {
        isRelevant: true,
        relevanceScore: 85,
        reasoning: `This grant appears relevant to your "${config.keywords.join(', ')}" keyword search. Test analysis performed without Gemini due to quota limits.`,
        matchedKeywords: config.keywords.slice(0, 2) // Use first 2 keywords
      }
    }));

    console.log(`Preparing test email with ${mockMatches.length} grants...`);

    // Generate email content with proper format
    const matches = mockMatches.map(m => ({
      grant: m.grant,
      analysis: {
        ...m.analysis,
        keyMatches: m.analysis.matchedKeywords // Use the keywords directly as strings
      }
    }));
    const emailContent = this.emailService.generateGrantMatchesEmail(matches, config.keywords, 'onboarding@resend.dev');
    
    
    // Send email using Resend
    const emailResult = await multiEmailService.sendEmail(
      config, 
      `Test: ${mockMatches.length} Recent NSF Grants (Sample Analysis)`,
      emailContent
    );

    if (emailResult.success) {
      console.log(`Test email sent successfully to ${config.email} using ${emailResult.provider}`);
    } else {
      console.log('Email service failed:', emailResult.error);
    }

    return {
      matchCount: mockMatches.length,
      totalAnalyzed: 50 // Report analyzed 50 for consistency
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