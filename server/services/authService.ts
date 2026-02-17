import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { eq, and } from 'drizzle-orm';
import { users, userSessions, userAgents, userKeywords, notificationSubscriptions, insertUserSchema, insertUserSessionSchema } from '@shared/schema';
import type { User, InsertUser, UserSession } from '@shared/schema';
import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

export interface GoogleTokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  id_token: string;
}

export interface GoogleUserInfo {
  id: string;
  email: string;
  verified_email: boolean;
  name: string;
  given_name: string;
  family_name: string;
  picture: string;
}

export interface AppleUserInfo {
  sub: string; // Apple's unique user identifier
  email: string;
  email_verified: boolean;
  name?: {
    firstName?: string;
    lastName?: string;
  };
}

export class AuthService {
  // Google OAuth configuration
  private googleConfig = {
    clientId: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    redirectUri: `${process.env.BASE_URL || 'http://localhost:5000'}/api/auth/google/callback`,
    scope: 'openid email profile'
  };

  // Apple OAuth configuration
  private appleConfig = {
    clientId: process.env.APPLE_CLIENT_ID!, // Service ID from Apple Developer
    teamId: process.env.APPLE_TEAM_ID!,     // Team ID from Apple Developer  
    keyId: process.env.APPLE_KEY_ID!,       // Key ID from Apple Developer
    privateKey: process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, '\n') || '', // Normalize escaped newlines in .p8 private key
    redirectUri: `${process.env.BASE_URL || 'http://localhost:5000'}/api/auth/apple/callback`,
    scope: 'name email'
  };

  // Generate Apple client secret JWT
  generateAppleClientSecret(): string {
    const now = Math.floor(Date.now() / 1000);
    
    const payload = {
      iss: this.appleConfig.teamId,
      iat: now,
      exp: now + 3600, // 1 hour expiration
      aud: 'https://appleid.apple.com',
      sub: this.appleConfig.clientId
    };

    return jwt.sign(payload, this.appleConfig.privateKey, {
      algorithm: 'ES256',
      keyid: this.appleConfig.keyId
    });
  }
  // Session management
  async createSession(userId: string): Promise<UserSession> {
    const sessionId = nanoid(32);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days

    const [session] = await db.insert(userSessions).values({
      id: sessionId,
      userId,
      expiresAt
    }).returning();

    return session;
  }

  async getSession(sessionId: string): Promise<UserSession | null> {
    const [session] = await db
      .select()
      .from(userSessions)
      .where(eq(userSessions.id, sessionId))
      .limit(1);

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await this.deleteSession(sessionId);
      }
      return null;
    }

    return session;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await db.delete(userSessions).where(eq(userSessions.id, sessionId));
  }

  async deleteAllUserSessions(userId: string): Promise<void> {
    await db.delete(userSessions).where(eq(userSessions.userId, userId));
  }

  // User management
  async findUserByGoogleId(googleId: string): Promise<User | null> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.googleId, googleId))
      .limit(1);

    return user || null;
  }

  async findUserByAppleId(appleId: string): Promise<User | null> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.appleId, appleId))
      .limit(1);

    return user || null;
  }

  async findUserByEmail(email: string): Promise<User | null> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return user || null;
  }

  async findUserById(userId: string): Promise<User | null> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return user || null;
  }

  // Google OAuth user creation/login
  async createOrUpdateGoogleUser(googleUser: GoogleUserInfo): Promise<User> {
    // Check if user exists by Google ID
    let user = await this.findUserByGoogleId(googleUser.id);
    
    if (user) {
      // Update existing user info
      const [updatedUser] = await db
        .update(users)
        .set({
          name: googleUser.name,
          avatarUrl: googleUser.picture,
          updatedAt: new Date()
        })
        .where(eq(users.id, user.id))
        .returning();
      
      return updatedUser;
    }

    // Check if user exists by email (link accounts)
    user = await this.findUserByEmail(googleUser.email);
    
    if (user) {
      // Link Google account to existing user
      const [updatedUser] = await db
        .update(users)
        .set({
          googleId: googleUser.id,
          name: googleUser.name,
          avatarUrl: googleUser.picture,
          updatedAt: new Date()
        })
        .where(eq(users.id, user.id))
        .returning();
      
      return updatedUser;
    }

    // Create new user with 30-day trial
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 30);

    const [newUser] = await db.insert(users).values({
      email: googleUser.email,
      name: googleUser.name,
      avatarUrl: googleUser.picture,
      googleId: googleUser.id,
      subscriptionStatus: 'trial',
      trialEndsAt,
      isActive: true,
      emailNotifications: true
    }).returning();

    // Create default agent configuration
    await db.insert(userAgents).values({
      userId: newUser.id,
      name: `${newUser.name}'s Grant Agent`,
      isActive: true
    });

    return newUser;
  }

  // Apple OAuth user creation/login
  async createOrUpdateAppleUser(appleUser: AppleUserInfo): Promise<User> {
    // Check if user exists by Apple ID
    let user = await this.findUserByAppleId(appleUser.sub);
    
    if (user) {
      // Update existing user info
      const [updatedUser] = await db
        .update(users)
        .set({
          updatedAt: new Date()
        })
        .where(eq(users.id, user.id))
        .returning();
      
      return updatedUser;
    }

    // Check if user exists by email (link accounts)
    user = await this.findUserByEmail(appleUser.email);
    
    if (user) {
      // Link Apple account to existing user
      const [updatedUser] = await db
        .update(users)
        .set({
          appleId: appleUser.sub,
          updatedAt: new Date()
        })
        .where(eq(users.id, user.id))
        .returning();
      
      return updatedUser;
    }

    // Create new user with 30-day trial
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 30);

    const userName = appleUser.name 
      ? `${appleUser.name.firstName || ''} ${appleUser.name.lastName || ''}`.trim()
      : appleUser.email.split('@')[0];

    const [newUser] = await db.insert(users).values({
      email: appleUser.email,
      name: userName,
      appleId: appleUser.sub,
      subscriptionStatus: 'trial',
      trialEndsAt,
      isActive: true,
      emailNotifications: true
    }).returning();

    // Create default agent configuration
    await db.insert(userAgents).values({
      userId: newUser.id,
      name: `${newUser.name}'s Grant Agent`,
      isActive: true
    });

    return newUser;
  }

  // Get user with keywords
  async getUserWithKeywords(userId: string) {
    const user = await this.findUserById(userId);
    if (!user) return null;

    const keywords = await db
      .select()
      .from(userKeywords)
      .where(eq(userKeywords.userId, userId));

    const userNotificationSubscriptions = await db
      .select()
      .from(notificationSubscriptions)
      .where(eq(notificationSubscriptions.userId, userId));

    const [agent] = await db
      .select()
      .from(userAgents)
      .where(eq(userAgents.userId, userId))
      .limit(1);

    return {
      ...user,
      keywords,
      notificationSubscriptions: userNotificationSubscriptions,
      agent
    };
  }

  // Update user keywords
  async updateUserKeywords(userId: string, keywords: Array<{ keyword: string; minRelevanceScore: number }>) {
    // Delete existing keywords
    await db.delete(userKeywords).where(eq(userKeywords.userId, userId));

    // Insert new keywords
    if (keywords.length > 0) {
      await db.insert(userKeywords).values(
        keywords.map(k => ({
          userId,
          keyword: k.keyword,
          minRelevanceScore: k.minRelevanceScore
        }))
      );
    }
  }

  // Check subscription status
  isSubscriptionActive(user: User): boolean {
    const now = new Date();
    
    if (user.subscriptionStatus === 'trial') {
      return user.trialEndsAt ? user.trialEndsAt > now : false;
    }
    
    if (user.subscriptionStatus === 'active') {
      return user.subscriptionEndsAt ? user.subscriptionEndsAt > now : true;
    }
    
    return false;
  }

  // Get trial days remaining
  getTrialDaysRemaining(user: User): number {
    if (user.subscriptionStatus !== 'trial' || !user.trialEndsAt) {
      return 0;
    }
    
    const now = new Date();
    const diffTime = user.trialEndsAt.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return Math.max(0, diffDays);
  }

  // Admin helper methods
  isAdmin(user: User): boolean {
    return user.isAdmin === true;
  }

  async makeAdmin(userId: string): Promise<boolean> {
    try {
      const [updated] = await db
        .update(users)
        .set({ 
          isAdmin: true,
          updatedAt: new Date()
        })
        .where(eq(users.id, userId))
        .returning();
      
      return !!updated;
    } catch (error) {
      console.error('Error making user admin:', error);
      return false;
    }
  }

  async extendSubscription(userId: string, months: number): Promise<{ success: boolean; newEndDate?: Date; user?: User }> {
    try {
      const user = await this.findUserById(userId);
      if (!user) return { success: false };

      const now = new Date();
      let newEndDate: Date;

      if (user.subscriptionEndsAt && user.subscriptionEndsAt > now) {
        newEndDate = new Date(user.subscriptionEndsAt);
      } else if (user.subscriptionStatus === 'trial' && user.trialEndsAt && user.trialEndsAt > now) {
        newEndDate = new Date(user.trialEndsAt);
      } else {
        newEndDate = new Date(now);
      }

      newEndDate.setMonth(newEndDate.getMonth() + months);

      const [updated] = await db
        .update(users)
        .set({
          subscriptionStatus: 'active',
          subscriptionEndsAt: newEndDate,
          updatedAt: new Date()
        })
        .where(eq(users.id, userId))
        .returning();

      return { success: !!updated, newEndDate, user: updated };
    } catch (error) {
      console.error('Error extending subscription:', error);
      return { success: false };
    }
  }

  async getAllUsersWithSubscriptions() {
    try {
      const usersWithData = await db
        .select()
        .from(users)
        .orderBy(users.createdAt);

      // For each user, get their subscription count
      const usersWithSubscriptionCounts = await Promise.all(
        usersWithData.map(async (user) => {
          const subscriptionCount = await db
            .select()
            .from(notificationSubscriptions)
            .where(eq(notificationSubscriptions.userId, user.id));

          return {
            ...user,
            subscriptionCount: subscriptionCount.length,
            trialDaysRemaining: this.getTrialDaysRemaining(user),
            isSubscriptionActive: this.isSubscriptionActive(user)
          };
        })
      );

      return usersWithSubscriptionCounts;
    } catch (error) {
      console.error('Error fetching users with subscriptions:', error);
      return [];
    }
  }
}