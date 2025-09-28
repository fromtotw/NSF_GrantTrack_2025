import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Chrome, Shield, Code2 } from "lucide-react";

export default function AuthPage() {
  const handleGoogleLogin = () => {
    // Redirect to Replit Auth where user can choose Google
    window.location.href = '/api/login';
  };

  const handleAppleLogin = () => {
    // Redirect to Replit Auth where user can choose Apple  
    window.location.href = '/api/login';
  };

  const handleReplitLogin = () => {
    // Redirect to Replit Auth
    window.location.href = '/api/login';
  };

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