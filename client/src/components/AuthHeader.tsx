import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { User, LogOut, CreditCard, Crown, Settings, Shield } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";

export default function AuthHeader() {
  const { user, isAuthenticated, isTrialActive, isSubscriptionActive, isAdmin, trialDaysRemaining, logout } = useAuth();

  if (!isAuthenticated) {
    return (
      <div className="flex items-center space-x-2">
        <Link href="/auth">
          <Button variant="outline" size="sm" data-testid="button-login">
            Sign In
          </Button>
        </Link>
        <Link href="/pricing">
          <Button size="sm" data-testid="button-pricing">
            Pricing
          </Button>
        </Link>
      </div>
    );
  }

  const getStatusBadge = () => {
    if (isSubscriptionActive) {
      return (
        <Badge variant="default" className="bg-green-500" data-testid="badge-active">
          <Crown className="w-3 h-3 mr-1" />
          Active
        </Badge>
      );
    }
    if (isTrialActive) {
      return (
        <Badge variant="secondary" data-testid="badge-trial">
          {trialDaysRemaining} days left
        </Badge>
      );
    }
    return (
      <Badge variant="destructive" data-testid="badge-expired">
        Expired
      </Badge>
    );
  };

  return (
    <div className="flex items-center space-x-3">
      {getStatusBadge()}
      
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-8 w-8 rounded-full" data-testid="button-user-menu">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user?.avatarUrl} alt={user?.name || ""} />
              <AvatarFallback>
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <div className="flex items-center justify-start gap-2 p-2">
            <div className="flex flex-col space-y-1 leading-none">
              <p className="font-medium" data-testid="text-user-name">{user?.name}</p>
              <p className="w-[200px] truncate text-sm text-muted-foreground" data-testid="text-user-email">
                {user?.email}
              </p>
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile" className="cursor-pointer" data-testid="link-profile">
              <Settings className="mr-2 h-4 w-4" />
              <span>Profile & Settings</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/pricing" className="cursor-pointer" data-testid="link-subscription">
              <CreditCard className="mr-2 h-4 w-4" />
              <span>Subscription</span>
            </Link>
          </DropdownMenuItem>
          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/nmin_123" className="cursor-pointer" data-testid="link-admin">
                  <Shield className="mr-2 h-4 w-4" />
                  <span>Admin Dashboard</span>
                </Link>
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => logout()}
            className="cursor-pointer"
            data-testid="button-logout"
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}