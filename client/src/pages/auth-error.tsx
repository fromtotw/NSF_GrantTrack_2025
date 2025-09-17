import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function AuthError() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string>('');

  useEffect(() => {
    // Get error parameter from URL
    const urlParams = new URLSearchParams(window.location.search);
    const errorParam = urlParams.get('error');
    setError(errorParam || 'unknown_error');
  }, []);

  const getErrorMessage = (errorCode: string) => {
    switch (errorCode) {
      case 'invalid_state':
        return 'Security validation failed. Please try signing in again.';
      case 'token_exchange_failed':
        return 'Authentication failed during token exchange. Please try again.';
      case 'session_lost':
        return 'Your session expired. Please start the sign-in process again.';
      case 'state_mismatch':
        return 'Security error occurred. Please clear your browser cookies and try again.';
      case 'provider_mismatch':
        return 'Authentication provider mismatch. Please try again.';
      case 'user_info_failed':
        return 'Failed to retrieve your profile information. Please try again.';
      case 'missing_parameters':
        return 'Required authentication parameters are missing. Please try again.';
      case 'callback_failed':
        return 'Authentication callback failed. Please try again.';
      default:
        return 'An unexpected error occurred during sign-in. Please try again.';
    }
  };

  const handleRetry = () => {
    setLocation('/auth');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-rose-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <AlertCircle className="h-16 w-16 text-red-500" />
          </div>
          <CardTitle className="text-2xl font-bold text-red-700 dark:text-red-400">
            Sign-in Failed
          </CardTitle>
          <CardDescription>
            {getErrorMessage(error)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={handleRetry}
            className="w-full"
            data-testid="button-retry-signin"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
          
          <Button 
            onClick={() => setLocation('/')}
            variant="outline"
            className="w-full"
            data-testid="button-back-home"
          >
            Back to Home
          </Button>
          
          <div className="text-center text-sm text-muted-foreground mt-4 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
            <p className="font-semibold text-red-700 dark:text-red-400">Need help?</p>
            <p className="mt-2">If this problem persists:</p>
            <p>• Clear your browser cookies</p>
            <p>• Try using an incognito/private window</p>
            <p>• Contact support if the issue continues</p>
          </div>
          
          {error && (
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Error code: {error}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}