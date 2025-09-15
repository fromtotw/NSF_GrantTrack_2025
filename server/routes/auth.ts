import { Router, Request } from 'express';
import { AuthService } from '../services/authService';
import { userRegistrationSchema, userLoginSchema } from '@shared/schema';
import { z } from 'zod';

// Extend Express session to include OAuth data
declare module 'express-session' {
  interface SessionData {
    oauth?: {
      state: string;
      codeVerifier: string;
      provider: string;
    };
  }
}

const router = Router();
const authService = new AuthService();

// Environment variables validation
const requiredEnvVars = {
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173'
};

// Google OAuth URLs
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

// Generate random state for CSRF protection
const generateState = () => {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

// Generate PKCE code verifier and challenge
const generatePKCE = () => {
  const codeVerifier = Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
  
  // Create code challenge from verifier using proper Node.js Buffer approach
  const encoder = new TextEncoder();
  const data = encoder.encode(codeVerifier);
  return crypto.subtle.digest('SHA-256', data).then(hash => {
    // Use Buffer.from with base64url encoding - proper Node.js approach
    const codeChallenge = Buffer.from(hash).toString('base64url');
    
    return { codeVerifier, codeChallenge };
  });
};

// GET /auth/google - Initiate Google OAuth flow
router.get('/google', async (req, res) => {
  try {
    if (!requiredEnvVars.GOOGLE_CLIENT_ID || !requiredEnvVars.GOOGLE_CLIENT_SECRET) {
      return res.status(500).json({ 
        error: 'Google OAuth not configured',
        message: 'Please contact support'
      });
    }

    const state = generateState();
    const { codeVerifier, codeChallenge } = await generatePKCE();
    
    // Regenerate session to prevent session fixation attacks
    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    
    // Store PKCE values and state in session/temporary storage
    // For production, use Redis or secure session storage
    req.session.oauth = {
      state,
      codeVerifier,
      provider: 'google'
    };

    const params = new URLSearchParams({
      client_id: requiredEnvVars.GOOGLE_CLIENT_ID,
      redirect_uri: `${req.protocol}://${req.get('Host')}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      access_type: 'offline',
      prompt: 'consent'
    });

    const authUrl = `${GOOGLE_AUTH_URL}?${params.toString()}`;
    res.redirect(authUrl);
  } catch (error) {
    console.error('Google OAuth initiation error:', error);
    res.status(500).json({ 
      error: 'OAuth initiation failed',
      message: 'Please try again'
    });
  }
});

// GET /auth/google/callback - Handle Google OAuth callback
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=${encodeURIComponent(error as string)}`);
    }

    if (!code || !state) {
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=missing_parameters`);
    }

    // Verify state parameter (CSRF protection)
    const sessionOAuth = req.session?.oauth;
    if (!sessionOAuth || sessionOAuth.state !== state || sessionOAuth.provider !== 'google') {
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=invalid_state`);
    }

    // Exchange code for tokens
    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: requiredEnvVars.GOOGLE_CLIENT_ID!,
        client_secret: requiredEnvVars.GOOGLE_CLIENT_SECRET!,
        code: code as string,
        grant_type: 'authorization_code',
        redirect_uri: `${req.protocol}://${req.get('Host')}/api/auth/google/callback`,
        code_verifier: sessionOAuth.codeVerifier
      })
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('Token exchange failed:', errorData);
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=token_exchange_failed`);
    }

    const tokens = await tokenResponse.json();

    // Get user info from Google
    const userResponse = await fetch(GOOGLE_USERINFO_URL, {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`
      }
    });

    if (!userResponse.ok) {
      console.error('Failed to fetch user info');
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=user_info_failed`);
    }

    const googleUser = await userResponse.json();

    // Create or update user in database
    const user = await authService.createOrUpdateGoogleUser({
      id: googleUser.id,
      email: googleUser.email,
      verified_email: googleUser.verified_email,
      name: googleUser.name,
      given_name: googleUser.given_name,
      family_name: googleUser.family_name,
      picture: googleUser.picture
    });

    // Create session
    const session = await authService.createSession(user.id);

    // Properly destroy OAuth session data for security
    req.session.oauth = undefined;
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Set secure session cookie
    res.cookie('session_id', session.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });

    // Redirect to frontend with success
    res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/success`);
  } catch (error) {
    console.error('Google OAuth callback error:', error);
    res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=callback_failed`);
  }
});

// POST /auth/logout - Logout user
router.post('/logout', async (req, res) => {
  try {
    const sessionId = req.cookies?.session_id;
    
    if (sessionId) {
      await authService.deleteSession(sessionId);
    }
    
    res.clearCookie('session_id');
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ 
      error: 'Logout failed',
      message: 'Please try again'
    });
  }
});

// GET /auth/me - Get current user info
router.get('/me', async (req, res) => {
  try {
    const sessionId = req.cookies?.session_id;
    
    if (!sessionId) {
      return res.status(401).json({ 
        error: 'Not authenticated',
        user: null
      });
    }

    const session = await authService.getSession(sessionId);
    if (!session) {
      res.clearCookie('session_id');
      return res.status(401).json({ 
        error: 'Invalid session',
        user: null
      });
    }

    const userWithKeywords = await authService.getUserWithKeywords(session.userId!);
    if (!userWithKeywords) {
      await authService.deleteSession(sessionId);
      res.clearCookie('session_id');
      return res.status(401).json({ 
        error: 'User not found',
        user: null
      });
    }

    const isSubscriptionActive = authService.isSubscriptionActive(userWithKeywords);
    const trialDaysRemaining = authService.getTrialDaysRemaining(userWithKeywords);

    res.json({
      user: {
        id: userWithKeywords.id,
        email: userWithKeywords.email,
        name: userWithKeywords.name,
        avatarUrl: userWithKeywords.avatarUrl,
        subscriptionStatus: userWithKeywords.subscriptionStatus,
        isSubscriptionActive,
        trialDaysRemaining,
        emailNotifications: userWithKeywords.emailNotifications,
        createdAt: userWithKeywords.createdAt
      },
      keywords: userWithKeywords.keywords,
      agent: userWithKeywords.agent
    });
  } catch (error) {
    console.error('Get user info error:', error);
    res.status(500).json({ 
      error: 'Failed to get user info',
      message: 'Please try again'
    });
  }
});

// PUT /auth/keywords - Update user keywords
router.put('/keywords', async (req, res) => {
  try {
    const sessionId = req.cookies?.session_id;
    
    if (!sessionId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'Please sign in first'
      });
    }

    const session = await authService.getSession(sessionId);
    if (!session) {
      res.clearCookie('session_id');
      return res.status(401).json({ 
        error: 'Invalid session',
        message: 'Please sign in again'
      });
    }

    // Validate request body
    const keywordsSchema = z.object({
      keywords: z.array(z.object({
        keyword: z.string().min(1),
        minRelevanceScore: z.number().min(0).max(100).default(70)
      })).min(1, "At least one keyword is required")
    });

    const result = keywordsSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ 
        error: 'Invalid keywords data',
        details: result.error.issues
      });
    }

    await authService.updateUserKeywords(session.userId!, result.data.keywords);

    res.json({ 
      message: 'Keywords updated successfully',
      keywords: result.data.keywords
    });
  } catch (error) {
    console.error('Update keywords error:', error);
    res.status(500).json({ 
      error: 'Failed to update keywords',
      message: 'Please try again'
    });
  }
});

export default router;