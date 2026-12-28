import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/authService';
import { isAuthenticated } from '../replitAuth';
import { storage } from '../storage';
import { User as DbUser } from '@shared/schema';

const authService = new AuthService();

// Extend the Passport Express.User type (Request.user is already declared by @types/passport)
declare global {
  namespace Express {
    interface User extends DbUser {}
    interface Request {
      sessionId?: string;
    }
  }
}

// Authentication middleware - checks for valid Replit Auth session
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  // Use Replit Auth middleware
  isAuthenticated(req, res, async (error) => {
    if (error) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please sign in to access this resource'
      });
    }

    try {
      // Get user from database using Replit Auth user ID
      const userId = (req as any).user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ 
          error: 'Invalid authentication',
          message: 'Please sign in again'
        });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(401).json({ 
          error: 'User not found',
          message: 'Please sign in again'
        });
      }

      req.user = user;
      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      res.status(500).json({ 
        error: 'Authentication error',
        message: 'Please try again'
      });
    }
  });
};

// Subscription middleware - checks if user has active subscription
export const requireSubscription = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please sign in first'
      });
    }

    // Check subscription status directly from user data
    const isActive = req.user.subscriptionStatus === 'active';
    if (!isActive) {
      // Calculate trial days remaining 
      const trialDays = req.user.trialEndsAt 
        ? Math.max(0, Math.ceil((new Date(req.user.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : 0;
      
      return res.status(403).json({ 
        error: 'Subscription required',
        message: trialDays > 0 
          ? `Trial expires in ${trialDays} days. Please upgrade to continue.`
          : 'Your trial has expired. Please subscribe to continue.',
        subscriptionStatus: req.user.subscriptionStatus,
        trialDaysRemaining: trialDays
      });
    }

    next();
  } catch (error) {
    console.error('Subscription middleware error:', error);
    res.status(500).json({ 
      error: 'Subscription check error',
      message: 'Please try again'
    });
  }
};

// Optional auth middleware - populates user if authenticated but doesn't require it
export const optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionId = req.cookies?.session_id || req.headers.authorization?.replace('Bearer ', '');
    
    if (sessionId) {
      const session = await authService.getSession(sessionId);
      if (session) {
        const user = await authService.findUserById(session.userId!);
        if (user) {
          req.user = user;
          req.sessionId = sessionId;
        }
      }
    }

    next();
  } catch (error) {
    console.error('Optional auth middleware error:', error);
    // Don't fail the request for optional auth
    next();
  }
};

// Admin middleware - checks if user is admin
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please sign in first'
      });
    }

    // Check admin status directly from user data
    const isAdmin = req.user.isAdmin;
    if (!isAdmin) {
      return res.status(403).json({ 
        error: 'Admin access required',
        message: 'You do not have administrator privileges'
      });
    }

    next();
  } catch (error) {
    console.error('Admin middleware error:', error);
    res.status(500).json({ 
      error: 'Authorization error',
      message: 'Please try again'
    });
  }
};