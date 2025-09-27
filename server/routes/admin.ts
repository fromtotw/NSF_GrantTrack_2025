import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { AuthService } from '../services/authService';
import { z } from 'zod';

const router = Router();
const authService = new AuthService();

// Apply auth middleware to all admin routes
// TEMPORARILY DISABLED FOR TESTING
// router.use(requireAuth);
// router.use(requireAdmin);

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