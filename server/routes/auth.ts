import { Router, Request } from 'express';
import { AuthService } from '../services/authService';
import { userRegistrationSchema, userLoginSchema } from '@shared/schema';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import { jwtVerify, createRemoteJWKSet } from 'jose';
import type { AppleUserInfo } from '../services/authService';

// Apple JWKS endpoint for ID token verification
const APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
const APPLE_JWKS = createRemoteJWKSet(new URL(APPLE_JWKS_URL));

// Extend Express session to include OAuth data
declare module 'express-session' {
  interface SessionData {
    oauth?: {
      state: string;
      codeVerifier: string;
      provider: string;
      nonce?: string; // Add nonce for Apple OAuth security
    };
  }
}

const router = Router();
const authService = new AuthService();

// Environment variables validation
const requiredEnvVars = {
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  BASE_URL: process.env.BASE_URL || 'http://localhost:5000'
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

// Generate cryptographically secure nonce for Apple OAuth
const generateNonce = () => {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

// Helper function to hash nonce for Apple OAuth according to OIDC spec
// Apple requires nonce parameter to be base64url(SHA-256(rawNonce))
const hashNonceForApple = async (rawNonce: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(rawNonce);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Buffer.from(hashBuffer).toString('base64url');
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

    // Save session explicitly before redirect
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const redirectUri = `${requiredEnvVars.BASE_URL}/api/auth/google/callback`;
    const params = new URLSearchParams({
      client_id: requiredEnvVars.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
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

    console.log('OAuth callback debug:', {
      hasCode: !!code,
      hasState: !!state,
      error,
      sessionId: req.sessionID,
      sessionExists: !!req.session,
      sessionOAuth: req.session?.oauth,
      receivedState: state,
      host: req.get('Host'),
      userAgent: req.get('User-Agent')
    });

    if (error) {
      console.error('OAuth error from Google:', error);
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=${encodeURIComponent(error as string)}`);
    }

    if (!code || !state) {
      console.error('Missing code or state in callback');
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=missing_parameters`);
    }

    // Verify state parameter (CSRF protection)
    const sessionOAuth = req.session?.oauth;
    if (!sessionOAuth) {
      console.error('No OAuth session data found');
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=session_lost`);
    }
    
    if (sessionOAuth.state !== state) {
      console.error('State mismatch:', { 
        expected: sessionOAuth.state, 
        received: state,
        sessionProvider: sessionOAuth.provider 
      });
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=state_mismatch`);
    }
    
    if (sessionOAuth.provider !== 'google') {
      console.error('Provider mismatch:', { 
        expected: 'google', 
        received: sessionOAuth.provider 
      });
      return res.redirect(`${requiredEnvVars.FRONTEND_URL}/auth/error?error=provider_mismatch`);
    }

    // Exchange code for tokens
    const redirectUri = `${requiredEnvVars.BASE_URL}/api/auth/google/callback`;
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
        redirect_uri: redirectUri,
        code_verifier: sessionOAuth.codeVerifier
      })
    });

    if (!tokenResponse.ok) {
      const errorData = await tokenResponse.text();
      console.error('Token exchange failed:', {
        status: tokenResponse.status,
        statusText: tokenResponse.statusText,
        error: errorData
      });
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

// Apple OAuth Routes
router.get('/apple', async (req, res) => {
  try {
    // Check Apple OAuth configuration
    if (!process.env.APPLE_CLIENT_ID || !process.env.APPLE_TEAM_ID || !process.env.APPLE_KEY_ID || !process.env.APPLE_PRIVATE_KEY) {
      return res.status(500).json({ 
        error: 'Apple OAuth not configured',
        message: 'Please contact support'
      });
    }

    const state = generateState();
    const rawNonce = generateNonce(); // Generate raw nonce for OIDC security
    const { codeVerifier, codeChallenge } = await generatePKCE();
    
    // Regenerate session to prevent session fixation attacks
    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Store OAuth data in session including raw nonce
    req.session.oauth = {
      state,
      codeVerifier,
      provider: 'apple',
      nonce: rawNonce  // Store raw nonce in session
    };

    // Save session
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Build Apple OAuth URL with raw nonce
    // Apple expects raw nonce and will hash it themselves to put in ID token
    const params = new URLSearchParams({
      client_id: process.env.APPLE_CLIENT_ID!,
      redirect_uri: `${process.env.BASE_URL || 'http://localhost:5000'}/api/auth/apple/callback`,
      response_type: 'code',
      scope: 'name email',
      response_mode: 'form_post', // Apple recommends form_post for web apps
      state,
      nonce: rawNonce, // Send raw nonce - Apple will hash it for the ID token
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    const authUrl = `https://appleid.apple.com/auth/authorize?${params.toString()}`;
    res.redirect(authUrl);
  } catch (error) {
    console.error('Apple OAuth initiation error:', error);
    res.status(500).json({ error: 'Failed to initiate Apple authentication' });
  }
});

router.post('/apple/callback', async (req, res) => {
  try {
    const { code, state, error } = req.body;

    // Check for OAuth errors
    if (error) {
      console.error('Apple OAuth error:', error);
      return res.redirect('/login?error=apple_oauth_error');
    }

    // Validate state parameter and get nonce
    if (!req.session.oauth || 
        req.session.oauth.state !== state || 
        req.session.oauth.provider !== 'apple') {
      console.error('Invalid state parameter');
      return res.redirect('/login?error=invalid_state');
    }

    const { codeVerifier, nonce: rawNonce } = req.session.oauth;
    
    if (!rawNonce) {
      console.error('Missing nonce in session');
      return res.redirect('/login?error=missing_nonce');
    }

    // Generate Apple client secret JWT
    const clientSecret = authService.generateAppleClientSecret();

    // Exchange code for tokens
    const tokenResponse = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env.APPLE_CLIENT_ID!,
        client_secret: clientSecret,
        code,
        code_verifier: codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: `${process.env.BASE_URL || 'http://localhost:5000'}/api/auth/apple/callback`
      })
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error('Apple token exchange failed:', errorText);
      return res.redirect('/login?error=token_exchange_failed');
    }

    const tokens = await tokenResponse.json();
    
    // Properly verify ID token using Apple JWKS
    let verifiedIdToken: any;
    try {
      const { payload } = await jwtVerify(tokens.id_token, APPLE_JWKS, {
        issuer: 'https://appleid.apple.com',
        audience: process.env.APPLE_CLIENT_ID,
        algorithms: ['ES256']
      });
      
      verifiedIdToken = payload;
    } catch (error) {
      console.error('ID token verification failed:', error);
      return res.redirect('/login?error=invalid_id_token');
    }
    
    // Validate nonce claim in ID token by hashing raw nonce from session
    // Apple OIDC spec requires nonce comparison with hashed value
    const expectedHashedNonce = await hashNonceForApple(rawNonce);
    if (verifiedIdToken.nonce !== expectedHashedNonce) {
      console.error('Nonce mismatch in ID token');
      return res.redirect('/login?error=nonce_mismatch');
    }
    
    if (!verifiedIdToken.email) {
      console.error('Missing email in ID token');
      return res.redirect('/login?error=missing_email');
    }

    // Create Apple user info object from verified token
    const appleUser: AppleUserInfo = {
      sub: verifiedIdToken.sub as string,
      email: verifiedIdToken.email as string,
      email_verified: verifiedIdToken.email_verified === 'true' || verifiedIdToken.email_verified === true,
      name: req.body.user ? JSON.parse(req.body.user).name : undefined
    };

    // Create or update user
    const user = await authService.createOrUpdateAppleUser(appleUser);

    // Create application session
    const session = await authService.createSession(user.id);

    // Clear OAuth session data
    req.session.oauth = undefined;
    await new Promise<void>((resolve, reject) => {
      req.session.save((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Set session cookie
    res.cookie('session_id', session.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });

    // Redirect to dashboard
    res.redirect('/dashboard');
  } catch (error) {
    console.error('Apple OAuth callback error:', error);
    res.redirect('/login?error=callback_failed');
  }
});

export default router;