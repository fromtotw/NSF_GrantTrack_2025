import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";

// Replit Auth integration - based on Replit Auth blueprint
if (!process.env.REPLIT_DOMAINS) {
  throw new Error("Environment variable REPLIT_DOMAINS not provided");
}

const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: true,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      domain: undefined,
      path: '/',
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(
  claims: any,
): Promise<string> {
  // Check if user exists by email to preserve existing ID
  const existingUser = await storage.findUserByEmail(claims["email"]);
  
  if (existingUser) {
    // Update existing user without changing ID
    await storage.upsertUser({
      id: existingUser.id, // Preserve existing ID
      email: claims["email"],
      firstName: claims["first_name"],
      lastName: claims["last_name"],
      profileImageUrl: claims["profile_image_url"],
    });
    return existingUser.id; // Return the preserved ID
  } else {
    // New user - use Replit sub as ID
    await storage.upsertUser({
      id: claims["sub"],
      email: claims["email"],
      firstName: claims["first_name"],
      lastName: claims["last_name"],
      profileImageUrl: claims["profile_image_url"],
    });
    return claims["sub"]; // Return the new ID
  }
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    try {
      console.log(`[AUTH] Verify function called with tokens`);
      const user = {};
      updateUserSession(user, tokens);
      console.log(`[AUTH] User session updated:`, user);
      const actualUserId = await upsertUser(tokens.claims());
      console.log(`[AUTH] User upserted successfully with ID: ${actualUserId}`);
      
      // Update the claims with the actual database user ID
      (user as any).claims.sub = actualUserId;
      console.log(`[AUTH] Updated session with database user ID: ${actualUserId}`);
      
      verified(null, user);
    } catch (error) {
      console.error(`[AUTH] Error in verify function:`, error);
      verified(error, null);
    }
  };

  for (const domain of process.env
    .REPLIT_DOMAINS!.split(",")) {
    const strategy = new Strategy(
      {
        name: `replitauth:${domain}`,
        config,
        scope: "openid email profile offline_access",
        callbackURL: `https://${domain}/api/callback`,
      },
      verify,
    );
    passport.use(strategy);
  }

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    console.log(`[AUTH] Login attempt for hostname: ${req.hostname}`);
    console.log(`[AUTH] Host header: ${req.get('host')}`);
    console.log(`[AUTH] X-Forwarded-Host: ${req.get('x-forwarded-host')}`);
    console.log(`[AUTH] Session ID at login: ${req.sessionID}`);
    console.log(`[AUTH] Available strategies: ${Object.keys((passport as any)._strategies || {})}`);
    
    // Handle localhost in development by using the first available domain
    let targetHostname = req.hostname;
    if (req.hostname === 'localhost' || req.hostname.includes('localhost')) {
      const availableDomains = process.env.REPLIT_DOMAINS!.split(",");
      targetHostname = availableDomains[0]; // Use first domain for localhost
      console.log(`[AUTH] Localhost detected, using strategy for: ${targetHostname}`);
    }
    
    // Check if strategy exists for this hostname
    const strategyName = `replitauth:${targetHostname}`;
    const strategies = Object.keys((passport as any)._strategies || {});
    
    if (!strategies.includes(strategyName)) {
      console.log(`[AUTH] ERROR: Strategy '${strategyName}' not found. Available: ${strategies.join(', ')}`);
      return res.status(500).json({ 
        error: 'Authentication not configured for this domain',
        hostname: req.hostname,
        targetHostname,
        availableStrategies: strategies
      });
    }
    
    passport.authenticate(strategyName, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  app.get("/api/callback", (req, res, next) => {
    console.log(`[AUTH] Callback received for hostname: ${req.hostname}`);
    console.log(`[AUTH] Query params:`, req.query);
    console.log(`[AUTH] Session ID:`, req.sessionID);
    console.log(`[AUTH] Session data:`, req.session);
    
    // Handle localhost in development by using the first available domain (same logic as login)
    let targetHostname = req.hostname;
    if (req.hostname === 'localhost' || req.hostname.includes('localhost')) {
      const availableDomains = process.env.REPLIT_DOMAINS!.split(",");
      targetHostname = availableDomains[0]; // Use first domain for localhost
      console.log(`[AUTH] Localhost detected in callback, using strategy for: ${targetHostname}`);
    }
    
    console.log(`[AUTH] Using strategy: replitauth:${targetHostname}`);
    
    passport.authenticate(`replitauth:${targetHostname}`, (err: any, user: any, info: any) => {
      console.log(`[AUTH] Authentication result - err:`, err, 'user:', user, 'info:', info);
      
      if (err) {
        console.error(`[AUTH] Authentication error:`, err);
        return res.redirect("/api/login");
      }
      
      if (!user) {
        console.log(`[AUTH] No user returned, redirecting to login`);
        return res.redirect("/api/login");
      }
      
      req.logIn(user, (err) => {
        if (err) {
          console.error(`[AUTH] Login error:`, err);
          return res.redirect("/api/login");
        }
        console.log(`[AUTH] User logged in successfully, redirecting to /`);
        return res.redirect("/");
      });
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const user = req.user as any;

  if (!req.isAuthenticated() || !user.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};