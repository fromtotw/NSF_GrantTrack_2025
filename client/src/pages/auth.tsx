import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Chrome, Shield, Code2 } from "lucide-react";

export default function AuthPage() {
  const handleOAuthLogin = () => {
    // Open OAuth flow in a popup window
    const popup = window.open(
      '/api/login',
      'oauth-popup',
      'width=500,height=600,scrollbars=yes,resizable=yes'
    );

    // Check for popup completion
    const checkPopup = setInterval(() => {
      try {
        if (popup?.closed) {
          clearInterval(checkPopup);
          // Refresh the page to check authentication status
          window.location.reload();
        }
      } catch (error) {
        // Cross-origin error means popup is still working
      }
    }, 1000);

    // Cleanup after 10 minutes
    setTimeout(() => {
      clearInterval(checkPopup);
      if (popup && !popup.closed) {
        popup.close();
      }
    }, 600000);
  };

  const handleGoogleLogin = handleOAuthLogin;
  const handleAppleLogin = handleOAuthLogin;  
  const handleReplitLogin = handleOAuthLogin;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Welcome to NSF Grants Explorer</CardTitle>
          <CardDescription>
            Sign in to access AI-powered grant analysis with your 30-day free trial
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={handleReplitLogin}
            variant="default"
            className="w-full"
            data-testid="button-replit-login"
          >
            <Code2 className="mr-2 h-4 w-4" />
            Continue with Replit
          </Button>
          
          <Button
            onClick={handleGoogleLogin}
            variant="outline"
            className="w-full"
            data-testid="button-google-login"
          >
            <Chrome className="mr-2 h-4 w-4" />
            Continue with Google
          </Button>
          
          <Button
            onClick={handleAppleLogin}
            variant="outline"
            className="w-full"
            data-testid="button-apple-login"
          >
            <Shield className="mr-2 h-4 w-4" />
            Continue with Apple
          </Button>
          
          <div className="text-center text-sm text-muted-foreground mt-6">
            <p>🎉 <strong>30-day free trial</strong> included</p>
            <p className="mt-2">• Unlimited keyword tracking</p>
            <p>• AI-powered grant analysis</p>
            <p>• Email notifications</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}