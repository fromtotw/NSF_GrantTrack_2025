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
      <div className="flex items-center gap-2 sm:gap-4">
        <Link
          href="/auth"
          className="wb-button whitespace-nowrap text-[13px] font-medium text-[#566a75] hover:text-[#174d56] px-2 py-1.5"
          data-testid="button-login"
        >
          Sign In
        </Link>
        <Link
          href="/pricing"
          className="wb-button wb-focus inline-flex h-9 items-center rounded-md bg-[#174d56] px-3.5 text-[12px] font-semibold text-white hover:bg-[#103f47] sm:px-4"
          data-testid="button-pricing"
        >
          Pricing
        </Link>
      </div>
    );
  }

  const getStatusBadge = () => {
    if (isSubscriptionActive) {
      return (
        <Badge
          variant="default"
          className="border border-[#cbe0d7] bg-[#edf6f1] text-[#28614f] hover:bg-[#edf6f1] font-medium"
          data-testid="badge-active"
        >
          <Crown className="w-3 h-3 mr-1" />
          Active
        </Badge>
      );
    }
    if (isTrialActive) {
      return (
        <Badge
          variant="secondary"
          className="border border-[#d8e5e3] bg-[#edf4f2] text-[#355d61]"
          data-testid="badge-trial"
        >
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
          <Button
            variant="ghost"
            className="relative h-9 w-9 rounded-full border border-[#dce4e7] bg-white p-0 hover:bg-[#f1f6f5]"
            data-testid="button-user-menu"
          >
            <Avatar className="h-8 w-8">
              <AvatarImage src={user?.avatarUrl} alt={user?.name || ""} />
              <AvatarFallback className="bg-[#e8f0ef] text-[#174d56]">
                <User className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56 border-[#dce4e7]" align="end" forceMount>
          <div className="flex items-center justify-start gap-2 p-2">
            <div className="flex flex-col space-y-1 leading-none">
              <p className="font-medium text-[#1b2b38]" data-testid="text-user-name">
                {user?.name}
              </p>
              <p
                className="w-[200px] truncate text-xs text-[#677783]"
                data-testid="text-user-email"
              >
                {user?.email}
              </p>
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile" className="cursor-pointer" data-testid="link-profile">
              <Settings className="mr-2 h-4 w-4 text-[#566a75]" />
              <span>Profile & Settings</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/pricing" className="cursor-pointer" data-testid="link-subscription">
              <CreditCard className="mr-2 h-4 w-4 text-[#566a75]" />
              <span>Subscription</span>
            </Link>
          </DropdownMenuItem>
          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/nmin_123" className="cursor-pointer" data-testid="link-admin">
                  <Shield className="mr-2 h-4 w-4 text-[#566a75]" />
                  <span>Admin Dashboard</span>
                </Link>
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => logout()}
            className="cursor-pointer text-[#b42318]"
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
