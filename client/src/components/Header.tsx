import { useState } from 'react';
import { Link } from 'wouter';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Activity, FlaskConical } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { refreshAwards } from '@/lib/refreshAwards';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import AuthHeader from '@/components/AuthHeader';

interface HeaderProps {
  lastUpdated?: string;
}

export default function Header({ lastUpdated }: HeaderProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading } = useAuth();
  const [loginRequired, setLoginRequired] = useState(false);
  const label = isAuthenticated ? 'Sync with NSF' : 'Refresh data';

  const refreshMutation = useMutation({
    mutationFn: () => refreshAwards(queryClient, isAuthenticated),
    onSuccess: (result) => {
      if (result === 'login-required') {
        setLoginRequired(true);
        return;
      }
      toast({ title: 'NSF sync complete' });
    },
    onError: () => {
      toast({
        title: "Could not refresh award data",
        description: "Please check your connection and try again.",
        variant: "destructive",
      });
    }
  });

  const handleRefresh = () => {
    refreshMutation.mutate();
  };

  const formatLastUpdated = (dateString?: string) => {
    if (!dateString) return 'Not synced';

    const date = new Date(dateString);
    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - date.getTime());
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffDays > 0) {
      return `${diffDays}d ago`;
    } else if (diffHours > 0) {
      return `${diffHours}h ago`;
    } else if (diffMinutes > 0) {
      return `${diffMinutes}m ago`;
    } else {
      return 'just now';
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#dce4e7] bg-[#f8fafa]/95 backdrop-blur-md">
      <div className="mx-auto flex h-[70px] max-w-[1480px] items-center justify-between gap-4 px-3 sm:px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3.5 group">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#174d56] text-[#eff8f5] transition-colors group-hover:bg-[#103f47]">
              <FlaskConical size={18} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="wb-display text-[13px] leading-tight sm:text-[15px] font-bold tracking-[-0.035em] text-[#1b2b38]">
                NSF Grants Tracker
              </div>
              <div className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[#82919b] sm:block">
                Research intelligence platform
              </div>
            </div>
          </Link>

          {lastUpdated && <span className="ml-2 hidden items-center gap-2 border-l border-[#dce4e7] pl-5 text-[12px] text-[#73838c] md:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7cb6a5] opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4b957f]" />
            </span>
            Index synced{' '}
            <span className="wb-mono text-[#4e626d]">
              {formatLastUpdated(lastUpdated)}
            </span>
          </span>}
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={handleRefresh}
            disabled={isLoading || refreshMutation.isPending}
            className="wb-button wb-focus inline-flex h-9 items-center gap-2 rounded-md border border-[#d4dfe1] bg-white px-3 text-[12px] font-semibold text-[#38525e] hover:bg-[#f1f6f5] disabled:opacity-60"
            aria-label={label}
            title={isAuthenticated ? label : 'Sign in to refresh award data.'}
            data-testid="button-refresh-data"
          >
            <Activity
              size={14}
              className={refreshMutation.isPending ? 'animate-pulse text-[#174d56]' : ''}
            />
            <span className="hidden sm:inline">
              {refreshMutation.isPending ? (isAuthenticated ? 'Syncing…' : 'Refreshing…') : label}
            </span>
          </button>

          <a href="/mcp" className="px-1 py-2 text-xs font-bold text-[#174d56] hover:underline" title="Connect an AI assistant to NSF grants">MCP</a>
          <AuthHeader />
          <AlertDialog open={loginRequired} onOpenChange={setLoginRequired}>
            <AlertDialogContent className="w-[92vw] max-w-sm rounded-xl">
              <AlertDialogHeader>
                <AlertDialogTitle className="wb-display">Sign in required</AlertDialogTitle>
                <AlertDialogDescription>
                  Please sign in to refresh award data from NSF.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction asChild>
                  <Link href="/auth">Sign in</Link>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </header>
  );
}
