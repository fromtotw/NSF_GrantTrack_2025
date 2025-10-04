import { Router } from 'express';
import { StripeService } from '../services/stripeService';
import { AuthService } from '../services/authService';
import { requireAuth } from '../middleware/auth';
import { createSubscriptionSchema } from '@shared/schema';
import { z } from 'zod';

const router = Router();
const stripeService = new StripeService();
const authService = new AuthService();

// Get subscription plans
router.get('/plans', async (req, res) => {
  try {
    const plans = await stripeService.getSubscriptionPlans();
    res.json({ plans });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch subscription plans',
      message: 'Please try again'
    });
  }
});

// Create checkout session
router.post('/create-checkout-session', requireAuth, async (req, res) => {
  try {
    const planSchema = z.object({
      planId: z.string().min(1, 'Plan ID is required')
    });

    const result = planSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ 
        error: 'Invalid request data',
        details: result.error.issues
      });
    }

    const { planId } = result.data;
    
    // User is already attached to req by requireAuth middleware
    const user = (req as any).user;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if user already has active PAID subscription (not trial)
    // Users on trial should be allowed to upgrade
    if (user.subscriptionStatus === 'active' && authService.isSubscriptionActive(user)) {
      return res.status(400).json({ 
        error: 'User already has an active subscription',
        message: 'Please manage your existing subscription'
      });
    }

    // Build URLs server-side to prevent open redirect attacks
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const successUrl = `${frontendUrl}/dashboard?payment=success`;
    const cancelUrl = `${frontendUrl}/pricing?payment=canceled`;

    const session = await stripeService.createCheckoutSession(
      user,
      planId,
      successUrl,
      cancelUrl
    );

    res.json({ 
      url: session.url,
      sessionId: session.id
    });
  } catch (error) {
    console.error('Create checkout session error:', error);
    res.status(500).json({ 
      error: 'Failed to create checkout session',
      message: 'Please try again'
    });
  }
});

// Create billing portal session
router.post('/create-portal-session', requireAuth, async (req, res) => {
  try {
    // User is already attached to req by requireAuth middleware
    const user = (req as any).user;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!user.stripeCustomerId) {
      return res.status(400).json({ 
        error: 'No billing information found',
        message: 'Please create a subscription first'
      });
    }

    // Build return URL server-side to prevent open redirect attacks
    const returnUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard`;

    const session = await stripeService.createBillingPortalSession(
      user,
      returnUrl
    );

    res.json({ 
      url: session.url
    });
  } catch (error) {
    console.error('Create portal session error:', error);
    res.status(500).json({ 
      error: 'Failed to create billing portal session',
      message: 'Please try again'
    });
  }
});

// Get current subscription status
router.get('/subscription', requireAuth, async (req, res) => {
  try {
    // User is already attached to req by requireAuth middleware
    const user = (req as any).user;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isActive = authService.isSubscriptionActive(user);
    const trialDaysRemaining = authService.getTrialDaysRemaining(user);

    let stripeSubscription = null;
    if (user.subscriptionId) {
      try {
        stripeSubscription = await stripeService.getSubscription(user.subscriptionId);
      } catch (error) {
        console.warn('Failed to fetch Stripe subscription:', error);
      }
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionEndsAt: user.subscriptionEndsAt,
        trialEndsAt: user.trialEndsAt
      },
      isActive,
      trialDaysRemaining,
      stripeSubscription: stripeSubscription ? {
        id: stripeSubscription.id,
        status: stripeSubscription.status,
        current_period_end: (stripeSubscription as any).current_period_end,
        cancel_at_period_end: stripeSubscription.cancel_at_period_end
      } : null
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch subscription information',
      message: 'Please try again'
    });
  }
});

// Stripe webhook endpoint
router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['stripe-signature'];
    
    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature header' });
    }

    const payload = req.body;
    
    await stripeService.handleWebhook(payload, signature as string);
    
    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({ 
      error: 'Webhook handling failed',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;