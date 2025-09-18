import { NotificationSubscription, NSFGrant } from "@shared/schema";
import { GeminiService } from "./gemini";
import { EmailService } from "./emailService";
import { multiEmailService } from "./alternativeEmailService";
import { NSFApiService } from "./nsfApi";
import { db } from "../db";
import { notificationSubscriptions, notifications } from "@shared/schema";
import { eq, and, or, lt, isNull } from "drizzle-orm";
import { sql } from "drizzle-orm";

export class NotificationSchedulerService {
  private gemini: GeminiService;
  private emailService: EmailService;
  private nsfApi: NSFApiService;

  constructor() {
    this.gemini = new GeminiService();
    this.emailService = new EmailService();
    this.nsfApi = new NSFApiService();
  }

  async runScheduledNotifications(): Promise<void> {
    console.log('Starting scheduled notification check...');
    
    try {
      // Get all active subscriptions that are due for notifications
      const dueSubscriptions = await this.getDueSubscriptions();
      
      if (dueSubscriptions.length === 0) {
        console.log('No subscriptions due for notifications');
        return;
      }

      console.log(`Processing ${dueSubscriptions.length} due subscriptions`);

      for (const subscription of dueSubscriptions) {
        try {
          await this.processSubscription(subscription);
        } catch (error) {
          console.error(`Error processing subscription ${subscription.id}:`, error);
          // Continue processing other subscriptions even if one fails
        }
      }

    } catch (error) {
      console.error('Error in notification scheduler:', error);
    }
  }

  private async getDueSubscriptions(): Promise<NotificationSubscription[]> {
    const now = new Date();
    
    // Calculate the cutoff times for each frequency
    const fiveDaysAgo = new Date(now.getTime() - (5 * 24 * 60 * 60 * 1000));
    const fifteenDaysAgo = new Date(now.getTime() - (15 * 24 * 60 * 60 * 1000));
    const monthAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));

    const dueSubscriptions = await db
      .select()
      .from(notificationSubscriptions)
      .where(
        and(
          eq(notificationSubscriptions.isActive, true),
          or(
            // Never sent before
            isNull(notificationSubscriptions.lastNotificationAt),
            // 5-day frequency and last sent more than 5 days ago
            and(
              eq(notificationSubscriptions.notificationFrequency, '5days'),
              lt(notificationSubscriptions.lastNotificationAt, fiveDaysAgo)
            ),
            // 15-day frequency and last sent more than 15 days ago
            and(
              eq(notificationSubscriptions.notificationFrequency, '15days'),
              lt(notificationSubscriptions.lastNotificationAt, fifteenDaysAgo)
            ),
            // Monthly frequency and last sent more than 30 days ago
            and(
              eq(notificationSubscriptions.notificationFrequency, 'monthly'),
              lt(notificationSubscriptions.lastNotificationAt, monthAgo)
            )
          )
        )
      );

    return dueSubscriptions;
  }

  private async processSubscription(subscription: NotificationSubscription): Promise<void> {
    console.log(`Processing subscription "${subscription.name}" for user ${subscription.userId}`);

    // Determine how many days to fetch based on frequency
    const dayMap = {
      '5days': 5,
      '15days': 15,
      'monthly': 30
    };
    
    const daysToFetch = dayMap[subscription.notificationFrequency as keyof typeof dayMap] || 30;
    
    // Fetch recent grants
    const recentGrants = await this.nsfApi.fetchRecentGrants(daysToFetch);
    
    if (recentGrants.length === 0) {
      console.log(`No recent grants found for subscription ${subscription.id}`);
      await this.updateLastNotificationTime(subscription.id);
      return;
    }

    console.log(`Analyzing ${recentGrants.length} recent grants for subscription "${subscription.name}"`);

    // Analyze grants with AI using subscription's keywords and threshold
    const analysisResults = await this.gemini.batchAnalyzeGrants(recentGrants, subscription.keywords);
    
    // Filter by relevance score
    const minScore = subscription.minRelevanceScore || 70;
    const relevantGrants = analysisResults.filter(
      result => result.analysis.isRelevant && result.analysis.relevanceScore >= minScore
    );

    console.log(`Found ${relevantGrants.length} relevant grants for subscription "${subscription.name}"`);

    if (relevantGrants.length > 0) {
      // Generate email content
      const matches = relevantGrants.map(r => ({ grant: r.grant, analysis: r.analysis }));
      const emailContent = this.emailService.generateGrantMatchesEmail(
        matches, 
        subscription.keywords, 
        'grants@nsftracker.app'
      );
      
      // Create config object for email service (similar to agent config)
      const emailConfig = {
        name: subscription.name,
        email: subscription.email,
        keywords: subscription.keywords,
        minRelevanceScore: subscription.minRelevanceScore || 70,
        isActive: subscription.isActive || true
      };

      // Send email using the existing multi-email service
      const emailResult = await multiEmailService.sendEmail(
        emailConfig, 
        `${relevantGrants.length} New Matching NSF Grants Found - ${subscription.name}`,
        emailContent
      );

      if (emailResult.success) {
        console.log(`Email sent successfully to ${subscription.email} for subscription "${subscription.name}" with ${relevantGrants.length} matching grants using ${emailResult.provider}`);
        
        // Log the notification
        await this.logNotification(
          subscription.userId, 
          subscription.email, 
          'Notification sent successfully', 
          relevantGrants.length,
          'email-sent'
        );
      } else {
        console.error(`Email service failed for subscription ${subscription.id}:`, emailResult.error);
        
        // Log the failed notification
        await this.logNotification(
          subscription.userId, 
          subscription.email, 
          `Email failed: ${emailResult.error}`, 
          relevantGrants.length,
          null,
          'failed'
        );
      }
    } else {
      console.log(`No relevant grants found for subscription "${subscription.name}" - skipping email`);
    }

    // Update last notification time regardless of whether email was sent
    await this.updateLastNotificationTime(subscription.id);
  }

  private async updateLastNotificationTime(subscriptionId: number): Promise<void> {
    await db
      .update(notificationSubscriptions)
      .set({ 
        lastNotificationAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(notificationSubscriptions.id, subscriptionId));
  }

  private async logNotification(
    userId: string, 
    email: string, 
    message: string, 
    grantCount: number,
    emailId: string | null,
    status: 'sent' | 'failed' = 'sent'
  ): Promise<void> {
    try {
      await db.insert(notifications).values({
        userId,
        type: 'email',
        title: 'Grant Notification',
        message,
        grantCount,
        emailId,
        status
      });
    } catch (error) {
      console.error('Error logging notification:', error);
      // Don't throw error as this is not critical
    }
  }

  // Method to start the scheduler (called by storage or main service)
  async startScheduler(): Promise<void> {
    console.log('Starting notification scheduler...');
    
    // Run immediately on start
    await this.runScheduledNotifications();
    
    // Set up interval to run every hour
    setInterval(async () => {
      try {
        await this.runScheduledNotifications();
      } catch (error) {
        console.error('Error in scheduled notification run:', error);
      }
    }, 60 * 60 * 1000); // Run every hour
    
    console.log('Notification scheduler started - will check every hour');
  }
}