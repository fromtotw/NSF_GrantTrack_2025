import { Router } from 'express';
import { AuthService } from '../services/authService';
import { requireAuth } from '../middleware/auth';
import { 
  createSubscriptionRequestSchema, 
  updateSubscriptionRequestSchema,
  subscriptionRequests,
  type SubscriptionRequest,
  type CreateSubscriptionRequest,
  type UpdateSubscriptionRequest
} from '@shared/schema';
import { db } from '../db';
import { eq, and, desc } from 'drizzle-orm';

const router = Router();
const authService = new AuthService();

// Get all subscription requests for the authenticated user
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    
    const userRequests = await db
      .select()
      .from(subscriptionRequests)
      .where(eq(subscriptionRequests.userId, userId))
      .orderBy(desc(subscriptionRequests.createdAt));

    res.json({ requests: userRequests });
  } catch (error) {
    console.error('Get subscription requests error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch subscription requests',
      message: 'Please try again'
    });
  }
});

// Create a new subscription request
router.post('/', requireAuth, async (req, res) => {
  try {
    const result = createSubscriptionRequestSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ 
        error: 'Invalid request data',
        details: result.error.issues
      });
    }

    const userId = (req as any).userId;
    const user = await authService.findUserById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const requestData = {
      ...result.data,
      userId: userId,
      // Convert price from dollars to cents if provided
      requestedPrice: result.data.requestedPrice !== undefined && result.data.requestedPrice !== null 
        ? Math.round(result.data.requestedPrice * 100) 
        : null
    };

    const [newRequest] = await db
      .insert(subscriptionRequests)
      .values(requestData)
      .returning();

    res.status(201).json({ 
      request: newRequest,
      message: 'Subscription request created successfully'
    });
  } catch (error) {
    console.error('Create subscription request error:', error);
    res.status(500).json({ 
      error: 'Failed to create subscription request',
      message: 'Please try again'
    });
  }
});

// Update a subscription request
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const requestId = parseInt(req.params.id);
    if (isNaN(requestId)) {
      return res.status(400).json({ error: 'Invalid request ID' });
    }

    const result = updateSubscriptionRequestSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ 
        error: 'Invalid request data',
        details: result.error.issues
      });
    }

    const userId = (req as any).userId;

    // Check if the request exists and belongs to the user
    const [existingRequest] = await db
      .select()
      .from(subscriptionRequests)
      .where(and(
        eq(subscriptionRequests.id, requestId),
        eq(subscriptionRequests.userId, userId)
      ))
      .limit(1);

    if (!existingRequest) {
      return res.status(404).json({ error: 'Subscription request not found' });
    }

    const updateData = {
      ...result.data,
      // Convert price from dollars to cents if provided
      requestedPrice: result.data.requestedPrice !== undefined && result.data.requestedPrice !== null 
        ? Math.round(result.data.requestedPrice * 100) 
        : undefined,
      updatedAt: new Date()
    };

    // Remove undefined values
    const cleanUpdateData = Object.fromEntries(
      Object.entries(updateData).filter(([_, value]) => value !== undefined)
    );

    const [updatedRequest] = await db
      .update(subscriptionRequests)
      .set(cleanUpdateData)
      .where(and(
        eq(subscriptionRequests.id, requestId),
        eq(subscriptionRequests.userId, userId)
      ))
      .returning();

    res.json({ 
      request: updatedRequest,
      message: 'Subscription request updated successfully'
    });
  } catch (error) {
    console.error('Update subscription request error:', error);
    res.status(500).json({ 
      error: 'Failed to update subscription request',
      message: 'Please try again'
    });
  }
});

// Delete a subscription request
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const requestId = parseInt(req.params.id);
    if (isNaN(requestId)) {
      return res.status(400).json({ error: 'Invalid request ID' });
    }

    const userId = (req as any).userId;

    // Check if the request exists and belongs to the user
    const [existingRequest] = await db
      .select()
      .from(subscriptionRequests)
      .where(and(
        eq(subscriptionRequests.id, requestId),
        eq(subscriptionRequests.userId, userId)
      ))
      .limit(1);

    if (!existingRequest) {
      return res.status(404).json({ error: 'Subscription request not found' });
    }

    await db
      .delete(subscriptionRequests)
      .where(and(
        eq(subscriptionRequests.id, requestId),
        eq(subscriptionRequests.userId, userId)
      ));

    res.json({ 
      message: 'Subscription request deleted successfully'
    });
  } catch (error) {
    console.error('Delete subscription request error:', error);
    res.status(500).json({ 
      error: 'Failed to delete subscription request',
      message: 'Please try again'
    });
  }
});

// Get a specific subscription request
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const requestId = parseInt(req.params.id);
    if (isNaN(requestId)) {
      return res.status(400).json({ error: 'Invalid request ID' });
    }

    const userId = (req as any).userId;

    const [request] = await db
      .select()
      .from(subscriptionRequests)
      .where(and(
        eq(subscriptionRequests.id, requestId),
        eq(subscriptionRequests.userId, userId)
      ))
      .limit(1);

    if (!request) {
      return res.status(404).json({ error: 'Subscription request not found' });
    }

    res.json({ request });
  } catch (error) {
    console.error('Get subscription request error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch subscription request',
      message: 'Please try again'
    });
  }
});

export default router;