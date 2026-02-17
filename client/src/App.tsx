import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Dashboard from "@/pages/dashboard";
import AgentPage from "@/pages/agent";
import AuthPage from "@/pages/auth";
import AuthSuccess from "@/pages/auth-success";
import AuthError from "@/pages/auth-error";
import ProfilePage from "@/pages/profile";
import PricingPage from "@/pages/pricing";
import GrantAlertsPage from "@/pages/grant-alerts";
import AdminPage from "@/pages/admin";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/auth/success" component={AuthSuccess} />
      <Route path="/auth/error" component={AuthError} />
      <Route path="/profile" component={ProfilePage} />
      <Route path="/pricing" component={PricingPage} />
      <Route path="/agent" component={AgentPage} />
      <Route path="/grant-alerts" component={GrantAlertsPage} />
      <Route path="/nmin_123" component={AdminPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
