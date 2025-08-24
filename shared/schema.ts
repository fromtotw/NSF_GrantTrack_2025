import { z } from "zod";
import { createInsertSchema } from "drizzle-zod";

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
