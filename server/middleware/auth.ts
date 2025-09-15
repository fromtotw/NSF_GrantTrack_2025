import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/authService';

const authService = new AuthService();

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: any;
      sessionId?: string;
    }
  }
}

// Authentication middleware - checks for valid session
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionId = req.cookies?.session_id || req.headers.authorization?.replace('Bearer ', '');
    
    if (!sessionId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please sign in to access this resource'
      });
    }

    const session = await authService.getSession(sessionId);
    if (!session) {
      // Clear invalid session cookie
      res.clearCookie('session_id');
      return res.status(401).json({ 
        error: 'Invalid or expired session',
        message: 'Please sign in again'
      });
    }

    const user = await authService.findUserById(session.userId!);
    if (!user) {
      await authService.deleteSession(sessionId);
      res.clearCookie('session_id');
      return res.status(401).json({ 
        error: 'User not found',
        message: 'Please sign in again'
      });
    }

    req.user = user;
    req.sessionId = sessionId;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ 
      error: 'Authentication error',
      message: 'Please try again'
    });
  }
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

    const isActive = authService.isSubscriptionActive(req.user);
    if (!isActive) {
      const trialDays = authService.getTrialDaysRemaining(req.user);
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

// Admin middleware - checks if user is admin (for future use)
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please sign in first'
      });
    }

    // Add admin field to user schema in future if needed
    // For now, just check email domain or specific emails
    const adminEmails = ['admin@nsftracker.app']; // Configure as needed
    
    if (!adminEmails.includes(req.user.email)) {
      return res.status(403).json({ 
        error: 'Admin access required',
        message: 'Insufficient permissions'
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