import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FlaskConical, ArrowRight, Check } from "lucide-react";

export default function AuthPage() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      const data = await res.json();
      if (!res.ok) setMessage(data.message || "Sign-in failed");
      else if (data.success) window.location.assign("/");
      else {
        setSent(true);
        setMessage("Enter the eight-digit code within ten minutes.");
      }
    } catch {
      setMessage("Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const handleLogin = () => {
    // Use direct redirect for now - more reliable than popup
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <a
            href="/"
            className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-lg bg-primary text-white"
            aria-label="Dashboard"
          >
            <FlaskConical size={22} />
          </a>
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
            Sign in with Google <ArrowRight size={15} className="ml-2" />
          </Button>

          <form onSubmit={submit} className="space-y-3">
            <input
              className="w-full rounded-md border p-2 text-sm"
              type="email"
              name="email"
              aria-label="Email"
              placeholder="Email address"
              autoComplete="email"
              readOnly={sent}
              required
            />
            {sent && (
              <input
                className="w-full rounded-md border p-2 text-sm"
                name="code"
                aria-label="Sign-in code"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{8}"
                placeholder="Eight-digit code"
                required
              />
            )}
            <Button
              type="submit"
              variant="outline"
              className="w-full"
              disabled={busy}
            >
              {sent ? "Verify code" : "Email me a code"}
            </Button>
            {message && (
              <p role="status" className="text-sm">
                {message}
              </p>
            )}
            {sent && (
              <button
                type="button"
                className="text-sm underline"
                onClick={() => {
                  setSent(false);
                  setMessage("");
                }}
              >
                Start over
              </button>
            )}
          </form>
          <div className="text-center text-xs text-muted-foreground">
            <p>Use the email address associated with your grant alerts.</p>
          </div>

          <div className="space-y-2 rounded-lg bg-[#f1f6f5] p-4 text-sm text-[#405660]">
            <p className="text-[11px] uppercase tracking-widest font-semibold text-primary">
              30-day free trial
            </p>
            {[
              "Unlimited keyword tracking",
              "AI-powered grant analysis",
              "Email notifications",
            ].map((label) => (
              <p key={label} className="flex items-center gap-2">
                <Check size={14} className="text-primary" />
                {label}
              </p>
            ))}
          </div>
          <a
            href="/"
            className="block text-center text-xs text-primary hover:underline"
          >
            Back to dashboard
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
