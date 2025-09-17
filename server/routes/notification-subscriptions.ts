import { Router } from 'express';
import { AuthService } from '../services/authService';
import { requireAuth } from '../middleware/auth';
import { 
  createNotificationSubscriptionSchema, 
  updateNotificationSubscriptionSchema,
  notificationSubscriptions,
  type NotificationSubscription,
  type CreateNotificationSubscription,
  type UpdateNotificationSubscription
} from '@shared/schema';
import { db } from '../db';
import { eq, and, desc } from 'drizzle-orm';

const router = Router();
const authService = new AuthService();

// Get all notification subscriptions for the authenticated user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    
    const userSubscriptions = await db
      .select()
      .from(notificationSubscriptions)
      .where(eq(notificationSubscriptions.userId, userId))
      .orderBy(desc(notificationSubscriptions.createdAt));

    res.json({ subscriptions: userSubscriptions });
  } catch (error) {
    console.error('Get notification subscriptions error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch notification subscriptions',
      message: 'Please try again'
    });
  }
});

// Create a new notification subscription
router.post('/', requireAuth, async (req, res) => {
  try {
    const result = createNotificationSubscriptionSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ 
        error: 'Invalid subscription data',
        details: result.error.issues
      });
    }

    const userId = (req as any).userId;
    const user = await authService.findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const subscriptionData = {
      ...result.data,
      userId: userId
    };

    const [newSubscription] = await db
      .insert(notificationSubscriptions)
      .values(subscriptionData)
      .returning();

    res.status(201).json({ 
      subscription: newSubscription,
      message: 'Notification subscription created successfully'
    });
  } catch (error) {
    console.error('Create notification subscription error:', error);
    res.status(500).json({ 
      error: 'Failed to create notification subscription',
      message: 'Please try again'
    });
  }
});

// Update a notification subscription
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id);
    if (isNaN(subscriptionId)) {
      return res.status(400).json({ error: 'Invalid subscription ID' });
    }

    const result = updateNotificationSubscriptionSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ 
        error: 'Invalid subscription data',
        details: result.error.issues
      });
    }

    const userId = (req as any).userId;

    // Check if the subscription exists and belongs to the user
    const [existingSubscription] = await db
      .select()
      .from(notificationSubscriptions)
      .where(and(
        eq(notificationSubscriptions.id, subscriptionId),
        eq(notificationSubscriptions.userId, userId)
      ))
      .limit(1);

    if (!existingSubscription) {
      return res.status(404).json({ error: 'Notification subscription not found' });
    }

    const updateData = {
      ...result.data,
      updatedAt: new Date()
    };

    // Remove undefined values
    const cleanUpdateData = Object.fromEntries(
      Object.entries(updateData).filter(([_, value]) => value !== undefined)
    );

    const [updatedSubscription] = await db
      .update(notificationSubscriptions)
      .set(cleanUpdateData)
      .where(and(
        eq(notificationSubscriptions.id, subscriptionId),
        eq(notificationSubscriptions.userId, userId)
      ))
      .returning();

    res.json({ 
      subscription: updatedSubscription,
      message: 'Notification subscription updated successfully'
    });
  } catch (error) {
    console.error('Update notification subscription error:', error);
    res.status(500).json({ 
      error: 'Failed to update notification subscription',
      message: 'Please try again'
    });
  }
});

// Delete a notification subscription
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id);
    if (isNaN(subscriptionId)) {
      return res.status(400).json({ error: 'Invalid subscription ID' });
    }

    const userId = (req as any).userId;

    // Check if the subscription exists and belongs to the user
    const [existingSubscription] = await db
      .select()
      .from(notificationSubscriptions)
      .where(and(
        eq(notificationSubscriptions.id, subscriptionId),
        eq(notificationSubscriptions.userId, userId)
      ))
      .limit(1);

    if (!existingSubscription) {
      return res.status(404).json({ error: 'Notification subscription not found' });
    }

    await db
      .delete(notificationSubscriptions)
      .where(and(
        eq(notificationSubscriptions.id, subscriptionId),
        eq(notificationSubscriptions.userId, userId)
      ));

    res.json({ 
      message: 'Notification subscription deleted successfully'
    });
  } catch (error) {
    console.error('Delete notification subscription error:', error);
    res.status(500).json({ 
      error: 'Failed to delete notification subscription',
      message: 'Please try again'
    });
  }
});

// Get a specific notification subscription
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const subscriptionId = parseInt(req.params.id);
    if (isNaN(subscriptionId)) {
      return res.status(400).json({ error: 'Invalid subscription ID' });
    }

    const userId = (req as any).userId;

    const [subscription] = await db
      .select()
      .from(notificationSubscriptions)
      .where(and(
        eq(notificationSubscriptions.id, subscriptionId),
        eq(notificationSubscriptions.userId, userId)
      ))
      .limit(1);

    if (!subscription) {
      return res.status(404).json({ error: 'Notification subscription not found' });
    }

    res.json({ subscription });
  } catch (error) {
    console.error('Get notification subscription error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch notification subscription',
      message: 'Please try again'
    });
  }
});

export default router;