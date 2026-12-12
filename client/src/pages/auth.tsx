import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FlaskConical, ArrowRight, Check } from "lucide-react";

export default function AuthPage() {
  const handleLogin = () => {
    // Use direct redirect for now - more reliable than popup
    window.location.href = '/api/login';
  };


  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <a href="/" className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-lg bg-primary text-white" aria-label="Dashboard"><FlaskConical size={22}/></a>
          <CardTitle className="text-xl">NSF Grants Tracker</CardTitle>
          <CardDescription>
            Sign in to manage your research alerts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={handleLogin}
            variant="default"
            className="w-full"
            data-testid="button-login"
          >
            Sign in <ArrowRight size={15} className="ml-2" />
          </Button>
          
          <div className="text-center text-xs text-muted-foreground">
            <p>Sign in with Google, Apple, GitHub, or email</p>
          </div>
          
          <div className="space-y-2 rounded-lg bg-[#f1f6f5] p-4 text-sm text-[#405660]">
            <p className="text-[11px] uppercase tracking-widest font-semibold text-primary">30-day free trial</p>
            {["Unlimited keyword tracking", "AI-powered grant analysis", "Email notifications"].map(label => <p key={label} className="flex items-center gap-2"><Check size={14} className="text-primary" />{label}</p>)}
          </div>
          <a href="/" className="block text-center text-xs text-primary hover:underline">Back to dashboard</a>
        </CardContent>
      </Card>
    </div>
  );
}