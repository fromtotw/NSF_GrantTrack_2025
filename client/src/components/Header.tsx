import { Link } from 'wouter';
import { Activity, FlaskConical } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { grantsApi } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import AuthHeader from '@/components/AuthHeader';

interface HeaderProps {
  lastUpdated?: string;
}

export default function Header({ lastUpdated }: HeaderProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const refreshMutation = useMutation({
    mutationFn: grantsApi.refreshData,
    onSuccess: (data) => {
      toast({
        title: "Award index updated",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/grants'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to sync data",
        description: error.message || "An error occurred while refreshing NSF records",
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
      <div className="mx-auto flex h-[70px] max-w-[1480px] items-center justify-between gap-4 px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-3.5 group">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#174d56] text-[#eff8f5] transition-colors group-hover:bg-[#103f47]">
              <FlaskConical size={18} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <div className="wb-display truncate text-[15px] font-bold tracking-[-0.035em] text-[#1b2b38]">
                NSF Grants Tracker
              </div>
              <div className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[#82919b] sm:block">
                Research intelligence platform
              </div>
            </div>
          </Link>

          <span className="ml-2 hidden items-center gap-2 border-l border-[#dce4e7] pl-5 text-[12px] text-[#73838c] md:flex">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7cb6a5] opacity-40" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4b957f]" />
            </span>
            Index synced{' '}
            <span className="wb-mono text-[#4e626d]">
              {formatLastUpdated(lastUpdated)}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <button
            onClick={handleRefresh}
            disabled={refreshMutation.isPending}
            className="wb-button wb-focus inline-flex h-9 items-center gap-2 rounded-md border border-[#d4dfe1] bg-white px-3 text-[12px] font-semibold text-[#38525e] hover:bg-[#f1f6f5] disabled:opacity-60"
            aria-label="Refresh award data"
            data-testid="button-refresh-data"
          >
            <Activity
              size={14}
              className={refreshMutation.isPending ? 'animate-pulse text-[#174d56]' : ''}
            />
            <span className="hidden sm:inline">
              {refreshMutation.isPending ? 'Syncing…' : 'Sync status'}
            </span>
          </button>

          <AuthHeader />
        </div>
      </div>
    </header>
  );
}
