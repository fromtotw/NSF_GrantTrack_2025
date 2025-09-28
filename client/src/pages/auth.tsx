import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Chrome, Shield, Code2 } from "lucide-react";

export default function AuthPage() {
  const handleLogin = () => {
    // Use direct redirect for now - more reliable than popup
    window.location.href = '/api/login';
  };

  const handleGoogleLogin = handleLogin;
  const handleAppleLogin = handleLogin;  
  const handleReplitLogin = handleLogin;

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
            onClick={handleLogin}
            variant="default"
            className="w-full"
            data-testid="button-login"
          >
            <Code2 className="mr-2 h-4 w-4" />
            Sign In
          </Button>
          
          <div className="text-center text-xs text-muted-foreground">
            <p>Sign in with Google, Apple, GitHub, or email</p>
          </div>
          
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