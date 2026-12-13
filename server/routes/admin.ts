import { Router } from 'express';
import { getRequestOrigin } from '../requestOrigin';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { AuthService } from '../services/authService';
import { multiEmailService } from '../services/alternativeEmailService';
import { z } from 'zod';

const router = Router();
const authService = new AuthService();

// Apply auth middleware to all admin routes
router.use(requireAuth);
router.use(requireAdmin);

// GET /api/admin/users - Get all users with their subscription data
router.get('/users', async (req, res) => {
  try {
    const users = await authService.getAllUsersWithSubscriptions();
    
    res.json({
      users,
      total: users.length
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      error: 'Failed to fetch users',
      message: 'Please try again'
    });
  }
});

// GET /api/admin/users/:id - Get specific user details
router.get('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        error: 'User ID required',
        message: 'Please provide a valid user ID'
      });
    }

    const user = await authService.getUserWithKeywords(id);
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'The requested user does not exist'
      });
    }

    // Add additional computed fields
    const userWithStats = {
      ...user,
      trialDaysRemaining: authService.getTrialDaysRemaining(user),
      isSubscriptionActive: authService.isSubscriptionActive(user)
    };

    res.json(userWithStats);
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({
      error: 'Failed to fetch user details',
      message: 'Please try again'
    });
  }
});

// POST /api/admin/users/:id/make-admin - Make a user an admin
router.post('/users/:id/make-admin', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        error: 'User ID required',
        message: 'Please provide a valid user ID'
      });
    }

    const success = await authService.makeAdmin(id);
    if (!success) {
      return res.status(404).json({
        error: 'Failed to update user',
        message: 'User not found or update failed'
      });
    }

    res.json({
      success: true,
      message: 'User has been granted admin privileges'
    });
  } catch (error) {
    console.error('Error making user admin:', error);
    res.status(500).json({
      error: 'Failed to update user',
      message: 'Please try again'
    });
  }
});

// POST /api/admin/users/:id/extend-subscription - Extend a user's subscription
router.post('/users/:id/extend-subscription', async (req, res) => {
  try {
    const { id } = req.params;
    const schema = z.object({ months: z.number().int().refine(v => v === 1 || v === 3, { message: 'Months must be 1 or 3' }) });
    const { months } = schema.parse(req.body);

    const result = await authService.extendSubscription(id, months);
    if (!result.success || !result.user || !result.newEndDate) {
      return res.status(404).json({ error: 'Failed to extend subscription', message: 'User not found or update failed' });
    }

    const formattedDate = result.newEndDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const appOrigin = getRequestOrigin(req);

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px; padding: 30px; text-align: center; color: white; margin-bottom: 24px;">
          <h1 style="margin: 0; font-size: 24px;">Subscription Extended!</h1>
        </div>
        <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
          <p style="margin: 0 0 16px 0; font-size: 16px; color: #333;">Hi ${result.user.name || 'there'},</p>
          <p style="margin: 0 0 16px 0; font-size: 16px; color: #333;">Great news! Your NSF Grant Tracker subscription has been extended by <strong>${months} month${months > 1 ? 's' : ''}</strong>.</p>
          <div style="background: white; border-radius: 8px; padding: 16px; border-left: 4px solid #667eea; margin: 16px 0;">
            <p style="margin: 0; font-size: 14px; color: #666;">New expiration date:</p>
            <p style="margin: 4px 0 0 0; font-size: 20px; font-weight: bold; color: #333;">${formattedDate}</p>
          </div>
          <p style="margin: 16px 0 0 0; font-size: 14px; color: #666;">You can continue using all features including AI-powered grant matching and email notifications.</p>
        </div>
        <div style="text-align: center; padding: 16px;">
          <a href="${appOrigin}/" style="display: inline-block; background: #667eea; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Visit NSF Grant Tracker</a>
        </div>
        <p style="text-align: center; font-size: 12px; color: #999; margin-top: 24px;">NSF Grant Tracker - Your AI-Powered Grant Discovery Platform</p>
      </div>
    `;

    try {
      const agentConfig = { email: result.user.email, emailService: 'resend' } as any;
      await multiEmailService.sendEmail(agentConfig, `Your NSF Grant Tracker Subscription Extended by ${months} Month${months > 1 ? 's' : ''}`, htmlContent);
      console.log(`Subscription extension email sent to ${result.user.email}`);
    } catch (emailError) {
      console.error('Failed to send extension notification email:', emailError);
    }

    res.json({
      success: true,
      message: `Subscription extended by ${months} month${months > 1 ? 's' : ''} until ${formattedDate}`,
      newEndDate: result.newEndDate.toISOString()
    });
  } catch (error) {
    console.error('Error extending subscription:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid request', message: 'Please select 1 or 3 months' });
    }
    res.status(500).json({ error: 'Failed to extend subscription', message: 'Please try again' });
  }
});

// GET /api/admin/stats - Get admin dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    const users = await authService.getAllUsersWithSubscriptions();
    
    const stats = {
      totalUsers: users.length,
      activeUsers: users.filter(u => u.isActive).length,
      trialUsers: users.filter(u => u.subscriptionStatus === 'trial').length,
      subscribedUsers: users.filter(u => u.subscriptionStatus === 'active').length,
      adminUsers: users.filter(u => u.isAdmin).length,
      totalSubscriptions: users.reduce((sum, u) => sum + u.subscriptionCount, 0),
      recentUsers: users.filter(u => {
        if (!u.createdAt) return false;
        const createdAt = new Date(u.createdAt);
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return createdAt > weekAgo;
      }).length
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching admin stats:', error);
    res.status(500).json({
      error: 'Failed to fetch statistics',
      message: 'Please try again'
    });
  }
});

export default router;