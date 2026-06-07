import { z } from "zod";
import { createInsertSchema } from "drizzle-zod";
import { pgTable, varchar, text, timestamp, boolean, integer, serial, json, jsonb, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// NSF Grant schema based on the API response structure
export const nsfGrantSchema = z.object({
  id: z.string(),
  agency: z.string(),
  title: z.string(),
  abstractText: z.string().optional(),
  awardeeCity: z.string(),
  awardeeName: z.string(),
  awardeeStateCode: z.string(),
  awardeeZipCode: z.string().optional(),
  date: z.string(), // Award date
  startDate: z.string().optional(),
  expDate: z.string().optional(),
  fundsObligatedAmt: z.string(),
  estimatedTotalAmt: z.string().optional(),
  piFirstName: z.string(),
  piLastName: z.string(),
  piEmail: z.string().optional(),
  fundProgramName: z.string().optional(),
  cfdaNumber: z.string().optional(),
  transType: z.string().optional(),
  perfCity: z.string().optional(),
  perfStateCode: z.string().optional(),
  perfLocation: z.string().optional(),
  coPDPI: z.string().optional(),
  poName: z.string().optional(),
  poEmail: z.string().optional(),
  poPhone: z.string().optional(),
  primaryProgram: z.string().optional(),
  fetchedAt: z.string(),
  category: z.string(),
  fileCategory: z.string()
});

export const insertGrantSchema = nsfGrantSchema;

export type NSFGrant = z.infer<typeof nsfGrantSchema>;
export type InsertGrant = z.infer<typeof insertGrantSchema>;

// Filter schemas
export const grantFiltersSchema = z.object({
  searchQuery: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  fundPrograms: z.array(z.string()).optional(),
  minAmount: z.number().optional(),
  maxAmount: z.number().optional(),
  selectedState: z.string().optional(),
  amountRange: z.string().optional(),
  sortBy: z.enum(['date', 'amount', 'title', 'institution']).optional(),
  page: z.number().optional(),
  pageSize: z.number().optional()
});

export type GrantFilters = z.infer<typeof grantFiltersSchema>;

// Stats schema
export const statsSchema = z.object({
  totalGrants: z.number(),
  totalFunding: z.number(),
  uniqueInstitutions: z.number(),
  newGrants: z.number(),
  lastUpdated: z.string()
});

export type GrantStats = z.infer<typeof statsSchema>;

// Agent configuration schema
export const agentConfigSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Agent name is required"),
  keywords: z.array(z.string()).min(1, "At least one keyword is required"),
  email: z.string().email("Valid email is required"),
  isActive: z.boolean().default(true),
  minRelevanceScore: z.number().min(0).max(100).default(70),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  lastRunAt: z.string().optional()
});

export type AgentConfig = z.infer<typeof agentConfigSchema>;

// ====================
// DATABASE TABLES
// ====================

// Session storage table for Replit Auth
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Users table for authentication and profiles  
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).unique(),
  name: varchar("name", { length: 255 }),
  
  // Replit Auth required fields
  firstName: varchar("first_name", { length: 255 }),
  lastName: varchar("last_name", { length: 255 }),
  profileImageUrl: varchar("profile_image_url", { length: 500 }),
  
  // Legacy fields (for backwards compatibility)
  avatarUrl: text("avatar_url"),
  
  // OAuth provider information
  googleId: varchar("google_id", { length: 255 }).unique(),
  appleId: varchar("apple_id", { length: 255 }).unique(),
  
  // Subscription info
  subscriptionStatus: varchar("subscription_status", { length: 50 }).default("trial"), // trial, active, canceled, expired
  subscriptionId: varchar("subscription_id", { length: 255 }), // Stripe subscription ID
  stripeCustomerId: varchar("stripe_customer_id", { length: 255 }), // Stripe customer ID
  trialEndsAt: timestamp("trial_ends_at"),
  subscriptionEndsAt: timestamp("subscription_ends_at"),
  
  // Preferences
  isActive: boolean("is_active").default(true),
  emailNotifications: boolean("email_notifications").default(true),
  isAdmin: boolean("is_admin").default(false),
  
  createdAt: timestamp("created_at").default(sql`now()`),
  updatedAt: timestamp("updated_at").default(sql`now()`)
});

// User keywords table (many-to-many relationship)
export const userKeywords = pgTable("user_keywords", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  keyword: varchar("keyword", { length: 255 }).notNull(),
  minRelevanceScore: integer("min_relevance_score").default(70),
  createdAt: timestamp("created_at").default(sql`now()`)
});

// User agent configurations (one per user)
export const userAgents = pgTable("user_agents", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).unique(),
  name: varchar("name", { length: 255 }).notNull(),
  isActive: boolean("is_active").default(true),
  lastRunAt: timestamp("last_run_at"),
  createdAt: timestamp("created_at").default(sql`now()`)
});

// Subscription plans and pricing
export const subscriptionPlans = pgTable("subscription_plans", {
  id: varchar("id").primaryKey(), // e.g., "monthly", "yearly"
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  priceMonthly: integer("price_monthly").notNull(), // in cents
  stripePriceId: varchar("stripe_price_id", { length: 255 }).notNull(), // Live mode price ID
  stripeTestPriceId: varchar("stripe_test_price_id", { length: 255 }), // Test mode price ID
  features: json("features").$type<string[]>().default([]),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").default(sql`now()`)
});

// Grant notification subscriptions for users
export const notificationSubscriptions = pgTable("notification_subscriptions", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  name: varchar("name", { length: 200 }).notNull(),
  keywords: json("keywords").$type<string[]>().notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  minRelevanceScore: integer("min_relevance_score").default(70),
  notificationFrequency: varchar("notification_frequency", { length: 20 }).default("monthly"), // 5days, 15days, monthly
  isActive: boolean("is_active").default(true),
  lastNotificationAt: timestamp("last_notification_at"),
  createdAt: timestamp("created_at").default(sql`now()`),
  updatedAt: timestamp("updated_at").default(sql`now()`)
});

// User sessions for authentication
export const userSessions = pgTable("user_sessions", {
  id: varchar("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").default(sql`now()`)
});

// Notification logs
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 50 }).notNull(), // email, push
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message"),
  grantCount: integer("grant_count").default(0),
  emailId: varchar("email_id", { length: 255 }), // External email service ID
  status: varchar("status", { length: 50 }).default("sent"), // sent, failed
  sentAt: timestamp("sent_at").default(sql`now()`)
});

// Webhook events for idempotency (prevents duplicate webhook processing)
export const webhookEvents = pgTable("webhook_events", {
  id: varchar("id").primaryKey(), // Stripe event ID
  eventType: varchar("event_type", { length: 100 }).notNull(),
  processed: boolean("processed").default(true),
  processedAt: timestamp("processed_at").default(sql`now()`),
  createdAt: timestamp("created_at").default(sql`now()`)
});

// Grant data table (migrated from file-based storage)
export const grants = pgTable("grants", {
  id: varchar("id").primaryKey(),
  agency: varchar("agency", { length: 100 }).notNull().default("NSF"),
  title: text("title").notNull(),
  abstractText: text("abstract_text"),
  awardeeCity: varchar("awardee_city", { length: 255 }),
  awardeeName: varchar("awardee_name", { length: 500 }),
  awardeeStateCode: varchar("awardee_state_code", { length: 10 }),
  awardeeZipCode: varchar("awardee_zip_code", { length: 20 }),
  date: varchar("date", { length: 20 }), // Award date in MM/DD/YYYY
  startDate: varchar("start_date", { length: 20 }),
  expDate: varchar("exp_date", { length: 20 }),
  fundsObligatedAmt: varchar("funds_obligated_amt", { length: 50 }),
  estimatedTotalAmt: varchar("estimated_total_amt", { length: 50 }),
  piFirstName: varchar("pi_first_name", { length: 255 }),
  piLastName: varchar("pi_last_name", { length: 255 }),
  piEmail: varchar("pi_email", { length: 255 }),
  fundProgramName: varchar("fund_program_name", { length: 500 }),
  cfdaNumber: text("cfda_number"),
  transType: varchar("trans_type", { length: 100 }),
  perfCity: varchar("perf_city", { length: 255 }),
  perfStateCode: varchar("perf_state_code", { length: 10 }),
  perfLocation: varchar("perf_location", { length: 500 }),
  coPDPI: text("co_pd_pi"),
  poName: varchar("po_name", { length: 255 }),
  poEmail: varchar("po_email", { length: 255 }),
  poPhone: varchar("po_phone", { length: 50 }),
  primaryProgram: varchar("primary_program", { length: 500 }),
  fetchedAt: varchar("fetched_at", { length: 50 }),
  category: varchar("category", { length: 255 }),
  fileCategory: varchar("file_category", { length: 255 }),
  // Derived columns for efficient SQL filtering/sorting
  awardDate: timestamp("award_date"),
  fundsAmount: integer("funds_amount").default(0),
  awardMonth: varchar("award_month", { length: 7 }), // YYYY-MM
}, (table) => [
  index("IDX_grants_award_date").on(table.awardDate),
  index("IDX_grants_funds_amount").on(table.fundsAmount),
  index("IDX_grants_award_month").on(table.awardMonth),
  index("IDX_grants_state").on(table.awardeeStateCode),
  index("IDX_grants_program").on(table.fundProgramName),
]);

// Generic app metadata key/value store (e.g. grantsLastUpdated)
export const appMeta = pgTable("app_meta", {
  key: varchar("key").primaryKey(),
  value: text("value"),
  updatedAt: timestamp("updated_at").default(sql`now()`),
});

// ====================
// DRIZZLE ZOD SCHEMAS
// ====================

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true
});

export const insertUserKeywordSchema = createInsertSchema(userKeywords).omit({
  id: true,
  createdAt: true
});

export const insertUserAgentSchema = createInsertSchema(userAgents).omit({
  id: true,
  createdAt: true
});

export const insertSubscriptionPlanSchema = createInsertSchema(subscriptionPlans).omit({
  createdAt: true
});

export const insertNotificationSubscriptionSchema = createInsertSchema(notificationSubscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastNotificationAt: true
});

export const insertUserSessionSchema = createInsertSchema(userSessions).omit({
  createdAt: true
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  sentAt: true
});

export const insertWebhookEventSchema = createInsertSchema(webhookEvents).omit({
  processedAt: true,
  createdAt: true
});

// ====================
// TYPESCRIPT TYPES
// ====================

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

// Replit Auth required types
export type UpsertUser = typeof users.$inferInsert;

export type UserKeyword = typeof userKeywords.$inferSelect;
export type InsertUserKeyword = z.infer<typeof insertUserKeywordSchema>;

export type UserAgent = typeof userAgents.$inferSelect;
export type InsertUserAgent = z.infer<typeof insertUserAgentSchema>;

export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type InsertSubscriptionPlan = z.infer<typeof insertSubscriptionPlanSchema>;

export type NotificationSubscription = typeof notificationSubscriptions.$inferSelect;
export type InsertNotificationSubscription = z.infer<typeof insertNotificationSubscriptionSchema>;

export type UserSession = typeof userSessions.$inferSelect;
export type InsertUserSession = z.infer<typeof insertUserSessionSchema>;

export type NotificationRecord = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;

export type WebhookEvent = typeof webhookEvents.$inferSelect;
export type InsertWebhookEvent = z.infer<typeof insertWebhookEventSchema>;

// ====================
// API SCHEMAS
// ====================

// User registration/authentication schemas
export const userRegistrationSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  provider: z.enum(["google", "apple"]),
  providerId: z.string(),
  avatarUrl: z.string().url().optional()
});

export const userLoginSchema = z.object({
  provider: z.enum(["google", "apple"]),
  providerId: z.string(),
  email: z.string().email(),
  name: z.string().optional(),
  avatarUrl: z.string().url().optional()
});

// User profile update schema
export const userProfileUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  emailNotifications: z.boolean().optional()
});

// User keywords management
export const userKeywordsUpdateSchema = z.object({
  keywords: z.array(z.object({
    keyword: z.string().min(1),
    minRelevanceScore: z.number().min(0).max(100).default(70)
  })).min(1, "At least one keyword is required")
});

// Subscription schemas
export const createSubscriptionSchema = z.object({
  planId: z.string(),
  paymentMethodId: z.string()
});

export const updateSubscriptionSchema = z.object({
  planId: z.string()
});

// Notification subscription schemas
export const createNotificationSubscriptionSchema = z.object({
  name: z.string().min(1, "Name is required").max(200, "Name must be under 200 characters"),
  keywords: z.array(z.string()).min(1, "At least one keyword is required"),
  email: z.string().email("Valid email is required"),
  minRelevanceScore: z.number().min(0).max(100).default(70),
  notificationFrequency: z.enum(["5days", "15days", "monthly"]).default("monthly"),
  isActive: z.boolean().default(true)
});

export const updateNotificationSubscriptionSchema = z.object({
  name: z.string().min(1, "Name is required").max(200, "Name must be under 200 characters").optional(),
  keywords: z.array(z.string()).min(1, "At least one keyword is required").optional(),
  email: z.string().email("Valid email is required").optional(),
  minRelevanceScore: z.number().min(0).max(100).optional(),
  notificationFrequency: z.enum(["5days", "15days", "monthly"]).optional(),
  isActive: z.boolean().optional()
});

export type UserRegistration = z.infer<typeof userRegistrationSchema>;
export type UserLogin = z.infer<typeof userLoginSchema>;
export type UserProfileUpdate = z.infer<typeof userProfileUpdateSchema>;
export type UserKeywordsUpdate = z.infer<typeof userKeywordsUpdateSchema>;
export type CreateSubscription = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscription = z.infer<typeof updateSubscriptionSchema>;
export type CreateNotificationSubscription = z.infer<typeof createNotificationSubscriptionSchema>;
export type UpdateNotificationSubscription = z.infer<typeof updateNotificationSubscriptionSchema>;
