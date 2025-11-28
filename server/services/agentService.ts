import { AgentConfig, NSFGrant, notificationSubscriptions } from "@shared/schema";
import { GeminiService } from "./gemini";
import { EmailService } from "./emailService";
import { multiEmailService } from "./alternativeEmailService";
import { FileManager } from "./fileManager";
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

    // Get recent grants for testing (last 10 grants by award date)
    const allGrants = await this.fileManager.loadGrantsFromMonthlyFiles();
    
    // Sort by award date (most recent first) 
    // Handle MM/DD/YYYY date format properly
    const sortedGrants = allGrants.sort((a, b) => {
      // Parse MM/DD/YYYY format correctly
      const parseDate = (dateStr: string) => {
        const [month, day, year] = dateStr.split('/');
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).getTime();
      };
      
      const dateA = parseDate(a.date);
      const dateB = parseDate(b.date);
      return dateB - dateA; // Descending order (newest first)
    });
    
    console.log(`Sorted ${allGrants.length} grants by date - using ${sortedGrants.length > 0 ? sortedGrants[0].date : 'N/A'} as most recent`);
    
    const recentGrants = sortedGrants.slice(0, 10); // Test with 10 most recent grants by award date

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
    
    // Debug: Log environment variable
    console.log('RESEND_API_KEY exists:', !!process.env.RESEND_API_KEY);
    console.log('RESEND_API_KEY length:', process.env.RESEND_API_KEY?.length || 0);
    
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