import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function AuthSuccess() {
  const [, setLocation] = useLocation();
  const { user, isLoading, trialDaysRemaining } = useAuth();
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (user && !isLoading) {
      setRedirecting(true);
      // Redirect to dashboard after successful login
      setTimeout(() => {
        setLocation('/');
      }, 2000);
    }
  }, [user, isLoading, setLocation]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <CheckCircle className="h-16 w-16 text-green-500" />
          </div>
          <CardTitle className="text-2xl font-bold text-green-700 dark:text-green-400">
            Welcome to NSF Grants Explorer!
          </CardTitle>
          <CardDescription>
            {isLoading ? "Setting up your account..." : "Sign in successful! Your 30-day free trial has started."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {user && (
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Welcome, {user.name}!</p>
              <p className="text-xs text-muted-foreground mt-2">
                Trial days remaining: {trialDaysRemaining || 30}
              </p>
            </div>
          )}
          
          {redirecting ? (
            <div className="flex items-center justify-center">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              <span className="text-sm">Redirecting to dashboard...</span>
            </div>
          ) : (
            <Button 
              onClick={() => setLocation('/')}
              className="w-full"
              data-testid="button-continue-dashboard"
            >
              Continue to Dashboard
            </Button>
          )}
          
          <div className="text-center text-sm text-muted-foreground mt-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <p className="font-semibold text-green-700 dark:text-green-400">🎉 Your free trial includes:</p>
            <p>• Unlimited keyword tracking</p>
            <p>• AI-powered grant analysis</p>
            <p>• Email notifications for matching grants</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}