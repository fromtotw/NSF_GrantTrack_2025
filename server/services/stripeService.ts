import Stripe from 'stripe';
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { eq, sql } from 'drizzle-orm';
import { users, subscriptionPlans, webhookEvents } from '@shared/schema';
import type { User, InsertWebhookEvent } from '@shared/schema';

const neonSql = neon(process.env.DATABASE_URL!);
const db = drizzle(neonSql);

export class StripeService {
  private stripe: Stripe;
  private isTestMode: boolean;

  constructor() {
    const isDev = process.env.NODE_ENV === 'development';
    const stripeKey = isDev && process.env.TESTING_STRIPE_SECRET_KEY
      ? process.env.TESTING_STRIPE_SECRET_KEY
      : process.env.STRIPE_SECRET_KEY;

    if (!stripeKey) {
      throw new Error('STRIPE_SECRET_KEY environment variable is required');
    }
    
    this.stripe = new Stripe(stripeKey);
    this.isTestMode = stripeKey.startsWith('sk_test_');
    console.log(`Stripe initialized in ${this.isTestMode ? 'TEST' : 'LIVE'} mode (env: ${isDev ? 'development' : 'production'})`);
  }

  // Create or get Stripe customer for user
  async getOrCreateCustomer(user: User): Promise<string> {
    if (user.stripeCustomerId) {
      return user.stripeCustomerId;
    }

    // Create new Stripe customer
    const customer = await this.stripe.customers.create({
      email: user.email || undefined,
      name: user.name || undefined,
      metadata: {
        userId: user.id
      }
    });

    // Update user with Stripe customer ID
    await db
      .update(users)
      .set({ stripeCustomerId: customer.id })
      .where(eq(users.id, user.id));

    return customer.id;
  }

  // Create Stripe Checkout Session for subscription
  async createCheckoutSession(user: User, planId: string, successUrl: string, cancelUrl: string) {
    const customerId = await this.getOrCreateCustomer(user);
    
    // Get subscription plan
    const [plan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.id, planId))
      .limit(1);
    
    if (!plan || !plan.isActive) {
      throw new Error('Invalid subscription plan');
    }

    // Use test price ID in test mode, live price ID in live mode
    const priceId = this.isTestMode ? plan.stripeTestPriceId : plan.stripePriceId;
    
    if (!priceId) {
      throw new Error(`No ${this.isTestMode ? 'test' : 'live'} mode price ID configured for plan ${planId}`);
    }

    console.log(`Creating Stripe checkout: mode=${this.isTestMode ? 'test' : 'live'}, priceId=${priceId}, customer=${customerId}`);
    console.log(`Success URL: ${successUrl}, Cancel URL: ${cancelUrl}`);

    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        userId: user.id,
        planId: planId
      },
      subscription_data: {
        trial_period_days: 30,
        metadata: {
          userId: user.id,
          planId: planId
        }
      }
    });

    return session;
  }

  // Create billing portal session for subscription management
  async createBillingPortalSession(user: User, returnUrl: string) {
    if (!user.stripeCustomerId) {
      throw new Error('User has no Stripe customer ID');
    }

    const session = await this.stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: returnUrl
    });

    return session;
  }

  // Get subscription details
  async getSubscription(subscriptionId: string) {
    return await this.stripe.subscriptions.retrieve(subscriptionId);
  }

  // Cancel subscription
  async cancelSubscription(subscriptionId: string) {
    return await this.stripe.subscriptions.cancel(subscriptionId);
  }

  // Handle webhook events
  async handleWebhook(payload: string, signature: string) {
    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      throw new Error('STRIPE_WEBHOOK_SECRET environment variable is required');
    }

    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      throw new Error(`Webhook signature verification failed: ${err}`);
    }

    // Check for duplicate webhook processing (idempotency) using database
    const [existingEvent] = await db
      .select()
      .from(webhookEvents)
      .where(eq(webhookEvents.id, event.id))
      .limit(1);

    if (existingEvent && existingEvent.processed) {
      console.log(`Duplicate webhook event ${event.id}, skipping`);
      return { received: true };
    }

    // Insert event as unprocessed initially if it doesn't exist
    if (!existingEvent) {
      await db.insert(webhookEvents).values({
        id: event.id,
        eventType: event.type,
        processed: false
      });
    } else if (!existingEvent.processed) {
      // Reset unprocessed event to ensure clean retry state
      await db
        .update(webhookEvents)
        .set({ 
          eventType: event.type,
          processed: false,
          processedAt: null
        })
        .where(eq(webhookEvents.id, event.id));
    }

    try {
      // Handle different event types
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdate(event.data.object as Stripe.Subscription);
          break;
        
        case 'customer.subscription.deleted':
          await this.handleSubscriptionCanceled(event.data.object as Stripe.Subscription);
          break;
        
        case 'invoice.payment_succeeded':
          await this.handlePaymentSucceeded(event.data.object as Stripe.Invoice);
          break;
        
        case 'invoice.payment_failed':
          await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
          break;
        
        default:
          console.log(`Unhandled Stripe event type: ${event.type}`);
      }

      // Mark event as processed only after successful completion
      await db
        .update(webhookEvents)
        .set({ 
          processed: true,
          processedAt: sql`now()`
        })
        .where(eq(webhookEvents.id, event.id));

      return { received: true };
    } catch (error) {
      console.error(`Error processing webhook event ${event.id}:`, error);
      // Leave processed=false so Stripe will retry
      throw error;
    }
  }

  // Handle subscription updates
  private async handleSubscriptionUpdate(subscription: Stripe.Subscription) {
    const userId = subscription.metadata.userId;
    if (!userId) return;

    const status = this.mapStripeStatus(subscription.status);
    const subscriptionEndsAt = new Date((subscription as any).current_period_end * 1000);

    await db
      .update(users)
      .set({
        subscriptionStatus: status,
        subscriptionEndsAt,
        subscriptionId: subscription.id,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));
  }

  // Handle subscription cancellation
  private async handleSubscriptionCanceled(subscription: Stripe.Subscription) {
    const userId = subscription.metadata.userId;
    if (!userId) return;

    await db
      .update(users)
      .set({
        subscriptionStatus: 'expired',
        subscriptionEndsAt: new Date(),
        subscriptionId: null,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));
  }

  // Handle successful payment
  private async handlePaymentSucceeded(invoice: Stripe.Invoice) {
    if (!(invoice as any).subscription || !invoice.customer) return;

    const subscription = await this.stripe.subscriptions.retrieve(
      (invoice as any).subscription as string
    );
    
    const userId = subscription.metadata.userId;
    if (!userId) return;

    // Update subscription end date
    const subscriptionEndsAt = new Date((subscription as any).current_period_end * 1000);
    
    await db
      .update(users)
      .set({
        subscriptionStatus: 'active',
        subscriptionEndsAt,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));
  }

  // Handle failed payment
  private async handlePaymentFailed(invoice: Stripe.Invoice) {
    if (!(invoice as any).subscription || !invoice.customer) return;

    const subscription = await this.stripe.subscriptions.retrieve(
      (invoice as any).subscription as string
    );
    
    const userId = subscription.metadata.userId;
    if (!userId) return;

    // Mark subscription as past due
    await db
      .update(users)
      .set({
        subscriptionStatus: 'past_due',
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));
  }

  // Map Stripe subscription status to our status
  private mapStripeStatus(stripeStatus: string): 'trial' | 'active' | 'past_due' | 'canceled' | 'expired' {
    switch (stripeStatus) {
      case 'active':
        return 'active';
      case 'trialing':
        return 'trial';
      case 'incomplete':
        return 'trial'; // Treat incomplete subscriptions as trial until payment succeeds
      case 'past_due':
        return 'past_due';
      case 'canceled':
      case 'unpaid':
        return 'canceled';
      case 'incomplete_expired':
        return 'expired';
      default:
        // CRITICAL SECURITY FIX: Never default to 'active' - use 'expired' for unknown statuses
        console.warn(`Unknown Stripe subscription status: ${stripeStatus}, defaulting to 'expired'`);
        return 'expired';
    }
  }

  // Get all available subscription plans
  async getSubscriptionPlans() {
    return await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.isActive, true));
  }
}