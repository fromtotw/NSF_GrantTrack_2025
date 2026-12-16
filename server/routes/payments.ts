import { Router } from 'express';
import { PlanUnavailableError, SquareService } from '../services/squareService';
import { AuthService } from '../services/authService';
import { requireAuth } from '../middleware/auth';
import { z } from 'zod';
import { getRequestOrigin } from '../requestOrigin';

const router = Router();
const squareService = new SquareService();
const authService = new AuthService();

router.get('/plans', async (req, res) => {
  try {
    const plans = await squareService.getSubscriptionPlans();
    res.json({ plans });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch subscription plans',
      message: 'Please try again'
    });
  }
});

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
    
    const user = (req as any).user;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.subscriptionStatus === 'active' && authService.isSubscriptionActive(user)) {
      return res.status(400).json({ 
        error: 'User already has an active subscription',
        message: 'Please manage your existing subscription'
      });
    }

    // Square requires absolute return URLs. Build them from the current
    // request so checkout returns to the site hostname the user started on.
    const requestOrigin = getRequestOrigin(req);
    const successUrl = new URL('/dashboard?payment=success', requestOrigin).toString();
    const cancelUrl = new URL('/pricing?payment=canceled', requestOrigin).toString();

    const session = await squareService.createCheckoutSession(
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
    if (error instanceof PlanUnavailableError) {
      return res.status(409).json({ message: error.message });
    }
    console.error('Create checkout session error:', error);
    res.status(500).json({ 
      error: 'Failed to create checkout session',
      message: 'Please try again'
    });
  }
});

router.get('/subscription', requireAuth, async (req, res) => {
  try {
    const user = (req as any).user;
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isActive = authService.isSubscriptionActive(user);
    const trialDaysRemaining = authService.getTrialDaysRemaining(user);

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
      squareSubscription: null
    });
  } catch (error) {
    console.error('Get subscription error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch subscription information',
      message: 'Please try again'
    });
  }
});

router.post('/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-square-hmacsha256-signature'] as string || '';
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const notificationUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    
    await squareService.handleWebhook(rawBody, signature, notificationUrl);
    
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