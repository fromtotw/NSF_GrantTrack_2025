import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { grantFiltersSchema, agentConfigSchema } from "@shared/schema";
import authRoutes from "./routes/auth";
import paymentRoutes from "./routes/payments";
import notificationSubscriptionsRoutes from "./routes/notification-subscriptions";
import adminRoutes from "./routes/admin";
import { setupAuth, isAuthenticated } from "./replitAuth";

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup Replit Auth middleware
  await setupAuth(app);

  // Legacy authentication routes (keep for backwards compatibility during transition)
  app.use("/api/auth", authRoutes);
  
  // Replit Auth user endpoint
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
  
  // Payment routes
  app.use("/api/payments", paymentRoutes);
  
  // Notification subscriptions routes
  app.use("/api/notification-subscriptions", notificationSubscriptionsRoutes);
  
  // Admin routes
  app.use("/api/nmin_123", adminRoutes);

  // Refresh grants data from NSF API
  app.post("/api/grants/refresh", isAuthenticated, async (req, res) => {
    try {
      await storage.refreshGrantsData();
      res.json({ success: true, message: "Data refreshed successfully" });
    } catch (error) {
      console.error('Error refreshing data:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : "Failed to refresh data" 
      });
    }
  });

  // Fetch all historical data from January 2023 to today
  app.post("/api/grants/fetch-historical", isAuthenticated, async (req, res) => {
    try {
      // Send immediate response since this is a long-running operation
      res.json({ success: true, message: "Historical data fetch started. This may take several minutes..." });
      
      // Start the historical fetch in the background
      storage.fetchAllHistoricalData().catch(error => {
        console.error('Background historical fetch failed:', error);
      });
    } catch (error) {
      console.error('Error starting historical data fetch:', error);
      res.status(500).json({ 
        success: false, 
        message: error instanceof Error ? error.message : "Failed to start historical data fetch" 
      });
    }
  });

  // Get grants with filtering
  app.get("/api/grants", async (req, res) => {
    try {
      const filters = grantFiltersSchema.parse({
        searchQuery: req.query.searchQuery,
        dateFrom: req.query.dateFrom,
        dateTo: req.query.dateTo,
        fundPrograms: req.query.fundPrograms ? 
          (Array.isArray(req.query.fundPrograms) ? req.query.fundPrograms : [req.query.fundPrograms]) : 
          undefined,
        minAmount: req.query.minAmount ? Number(req.query.minAmount) : undefined,
        maxAmount: req.query.maxAmount ? Number(req.query.maxAmount) : undefined,
        selectedState: req.query.selectedState,
        amountRange: req.query.amountRange,
        sortBy: req.query.sortBy,
        page: req.query.page ? Number(req.query.page) : undefined,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined
      });

      const result = await storage.getGrants(filters);
      res.json(result);
    } catch (error) {
      console.error('Error fetching grants:', error);
      res.status(500).json({ 
        message: "Failed to fetch grants",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Get statistics
  app.get("/api/stats", async (req, res) => {
    try {
      const stats = await storage.getStats();
      if (!stats) {
        res.json({
          totalGrants: 0,
          totalFunding: 0,
          uniqueInstitutions: 0,
          newGrants: 0,
          lastUpdated: new Date().toISOString()
        });
      } else {
        res.json(stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
      res.status(500).json({ 
        message: "Failed to fetch statistics",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Get current month statistics for fund programs
  app.get("/api/stats/current-month", async (req, res) => {
    try {
      const stats = await storage.getCurrentMonthStats();
      if (!stats) {
        res.json({
          fundPrograms: [],
          totalGrants: 0,
          totalFunding: 0
        });
      } else {
        res.json(stats);
      }
    } catch (error) {
      console.error('Error fetching current month stats:', error);
      res.status(500).json({ 
        message: "Failed to fetch current month statistics",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Get available categories
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      console.error('Error fetching categories:', error);
      res.status(500).json({ 
        message: "Failed to fetch categories",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Get available fund programs
  app.get("/api/fund-programs", async (req, res) => {
    try {
      const fundPrograms = await storage.getFundPrograms();
      res.json(fundPrograms);
    } catch (error) {
      console.error('Error fetching fund programs:', error);
      res.status(500).json({ 
        message: "Failed to fetch fund programs",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Export grants data
  app.get("/api/grants/export", async (req, res) => {
    try {
      const filters = grantFiltersSchema.parse({
        searchQuery: req.query.searchQuery,
        dateFrom: req.query.dateFrom,
        dateTo: req.query.dateTo,
        fundPrograms: req.query.fundPrograms ? 
          (Array.isArray(req.query.fundPrograms) ? req.query.fundPrograms : [req.query.fundPrograms]) : 
          undefined,
        minAmount: req.query.minAmount ? Number(req.query.minAmount) : undefined,
        maxAmount: req.query.maxAmount ? Number(req.query.maxAmount) : undefined,
        selectedState: req.query.selectedState,
        sortBy: req.query.sortBy
      });

      const { grants } = await storage.getGrants(filters);
      
      // Convert to CSV format
      const headers = [
        'ID', 'Title', 'PI Name', 'Institution', 'City', 'State', 
        'Funding Amount', 'Award Date', 'Program', 'Category'
      ];
      
      const csvRows = [
        headers.join(','),
        ...grants.map(grant => [
          grant.id,
          `"${grant.title.replace(/"/g, '""')}"`,
          `"${grant.piFirstName} ${grant.piLastName}"`,
          `"${grant.awardeeName.replace(/"/g, '""')}"`,
          grant.awardeeCity,
          grant.awardeeStateCode,
          grant.fundsObligatedAmt,
          grant.date,
          `"${grant.fundProgramName?.replace(/"/g, '""') || ''}"`,
          grant.category
        ].join(','))
      ];

      const csvContent = csvRows.join('\n');
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=nsf_grants.csv');
      res.send(csvContent);
    } catch (error) {
      console.error('Error exporting grants:', error);
      res.status(500).json({ 
        message: "Failed to export grants",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Agent configuration routes
  app.get("/api/agent/config", isAuthenticated, async (req, res) => {
    try {
      const config = await storage.getAgentConfig();
      res.json(config || {});
    } catch (error) {
      console.error('Error fetching agent config:', error);
      res.status(500).json({ 
        message: "Failed to fetch agent configuration",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  app.post("/api/agent/config", isAuthenticated, async (req, res) => {
    try {
      const config = agentConfigSchema.parse(req.body);
      const savedConfig = await storage.saveAgentConfig(config);
      res.json(savedConfig);
    } catch (error) {
      console.error('Error saving agent config:', error);
      res.status(500).json({ 
        message: "Failed to save agent configuration",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  app.post("/api/agent/test", isAuthenticated, async (req, res) => {
    try {
      const result = await storage.testAgent();
      res.json(result);
    } catch (error) {
      console.error('Error testing agent:', error);
      res.status(500).json({ 
        message: "Failed to test agent",
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Test email endpoint
  app.post("/api/test-email", isAuthenticated, async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: 'Email address required' });
      }

      console.log(`Sending test email to ${email}`);
      
      // Import services dynamically
      const { EmailService } = await import('./services/emailService');
      const { multiEmailService } = await import('./services/alternativeEmailService');
      const { grantStore } = await import('./services/grantStore');
      
      // Load recent grants from the database
      const { grants: recentGrants } = await grantStore.getGrants({ sortBy: 'date', page: 1, pageSize: 10 });
      
      console.log(`Found ${recentGrants.length} recent grants`);
      
      // Generate HTML content
      const emailService = new EmailService();
      
      // Create simple test matches
      const testMatches = recentGrants.map(grant => ({
        grant,
        analysis: {
          isRelevant: true,
          relevanceScore: 85,
          reasoning: "Test email with recent grant data",
          keyMatches: ["AI"]
        }
      }));
      
      const htmlContent = emailService.generateGrantMatchesEmail(
        testMatches,
        ["AI"],
        "onboarding@resend.dev"
      );
      
      // Send via Resend
      const result = await multiEmailService.sendEmail(
        { email } as any,
        "Test: 10 Recent NSF Grants",
        htmlContent
      );
      
      if (result.success) {
        res.json({ 
          success: true, 
          message: `Test email sent successfully to ${email} using ${result.provider}`,
          grantsCount: recentGrants.length
        });
      } else {
        res.status(500).json({ 
          success: false, 
          error: result.error || 'Failed to send email'
        });
      }
      
    } catch (error) {
      console.error('Test email error:', error);
      res.status(500).json({ error: 'Failed to send test email' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
