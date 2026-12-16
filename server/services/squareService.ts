import { SquareClient, SquareEnvironment, SquareError, WebhooksHelper } from 'square';
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { eq, sql } from 'drizzle-orm';
import { users, subscriptionPlans } from '@shared/schema';
import type { User } from '@shared/schema';
import { isDisplayablePlan, planAvailability } from '@shared/planAvailability';
import crypto from 'crypto';

const neonSql = neon(process.env.DATABASE_URL!);
const db = drizzle(neonSql);

export class PlanUnavailableError extends Error {}

export class SquareService {
  private client: SquareClient;
  private locationId: string;
  private isSandbox: boolean;

  constructor() {
    const accessToken = process.env.SQUARE_ACCESS_TOKEN;
    const applicationId = process.env.SQUARE_APPLICATION_ID;
    this.locationId = process.env.SQUARE_LOCATION_ID || '';

    if (!accessToken || !applicationId) {
      console.warn('Square credentials not configured. Payment features will be limited.');
    }

    this.isSandbox = applicationId?.startsWith('sandbox-') || false;

    this.client = new SquareClient({
      token: accessToken || '',
      environment: this.isSandbox ? SquareEnvironment.Sandbox : SquareEnvironment.Production,
    });

    console.log(`Square initialized in ${this.isSandbox ? 'SANDBOX' : 'PRODUCTION'} mode`);
  }

  async getOrCreateCustomer(user: User): Promise<string> {
    if (user.stripeCustomerId) {
      return user.stripeCustomerId;
    }

    try {
      const result = await this.client.customers.create({
        idempotencyKey: crypto.randomUUID(),
        emailAddress: user.email || undefined,
        givenName: user.name || undefined,
        referenceId: user.id,
      });

      const customerId = result.customer?.id;
      if (!customerId) {
        throw new Error('Failed to create Square customer');
      }

      await db
        .update(users)
        .set({ stripeCustomerId: customerId })
        .where(eq(users.id, user.id));

      return customerId;
    } catch (error) {
      console.error('Error creating Square customer:', error);
      throw error;
    }
  }

  async createCheckoutSession(user: User, planId: string, successUrl: string, cancelUrl: string) {
    const [plan] = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.id, planId))
      .limit(1);

    if (planAvailability(plan) !== 'paid') {
      throw new PlanUnavailableError('This plan is not available for checkout.');
    }

    const customerId = await this.getOrCreateCustomer(user);
    console.log(`Creating Square checkout: sandbox=${this.isSandbox}, plan=${planId}, customer=${customerId}`);

    try {
      const result = await this.client.checkout.paymentLinks.create({
        idempotencyKey: crypto.randomUUID(),
        order: {
          locationId: this.locationId,
          customerId: customerId,
          lineItems: [
            {
              name: plan.name,
              quantity: '1',
              basePriceMoney: {
                amount: BigInt(plan.priceMonthly),
                currency: 'USD',
              },
            },
          ],
          metadata: {
            userId: user.id,
            planId: planId,
          },
        },
        checkoutOptions: {
          redirectUrl: successUrl,
          askForShippingAddress: false,
        },
        prePopulatedData: {
          buyerEmail: user.email || undefined,
        },
      });

      return {
        url: result.paymentLink?.url,
        id: result.paymentLink?.id,
      };
    } catch (error: any) {
      if (error instanceof SquareError) {
        console.error('Square API error:', error.message);
      }
      throw error;
    }
  }

  async getSubscriptionPlans() {
    const plans = await db
      .select()
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.isActive, true));
    return plans.filter(isDisplayablePlan);
  }

  async handleWebhook(rawBody: string, signature: string, notificationUrl: string) {
    const webhookSignatureKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;

    if (webhookSignatureKey && signature) {
      const isValid = WebhooksHelper.verifySignature({
        requestBody: rawBody,
        signatureHeader: signature,
        signatureKey: webhookSignatureKey,
        notificationUrl: notificationUrl,
      });

      if (!isValid) {
        throw new Error('Square webhook signature verification failed');
      }
    } else {
      console.warn('Square webhook signature verification skipped (no SQUARE_WEBHOOK_SIGNATURE_KEY configured)');
    }

    const payload = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
    console.log('Square webhook received:', payload?.type || 'unknown');

    if (!payload || !payload.type) {
      throw new Error('Invalid webhook payload');
    }

    const eventType = payload.type;

    switch (eventType) {
      case 'payment.completed': {
        const payment = payload.data?.object?.payment;
        if (payment) {
          const orderId = payment.order_id;
          if (orderId) {
            try {
              const result = await this.client.orders.get({ orderId });
              const userId = result.order?.metadata?.userId;
              if (userId) {
                const subscriptionEndsAt = new Date();
                subscriptionEndsAt.setMonth(subscriptionEndsAt.getMonth() + 1);

                await db
                  .update(users)
                  .set({
                    subscriptionStatus: 'active',
                    subscriptionEndsAt,
                    subscriptionId: payment.id,
                    updatedAt: new Date(),
                  })
                  .where(eq(users.id, userId));

                console.log(`Activated subscription for user ${userId} via Square payment`);
              }
            } catch (err) {
              console.error('Error processing Square payment webhook:', err);
            }
          }
        }
        break;
      }
      default:
        console.log(`Unhandled Square event type: ${eventType}`);
    }

    return { received: true };
  }

  getApplicationId(): string {
    return process.env.SQUARE_APPLICATION_ID || '';
  }

  getLocationId(): string {
    return this.locationId;
  }

  isSandboxMode(): boolean {
    return this.isSandbox;
  }
}