import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, ChartBar, Calendar, Download } from 'lucide-react';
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
        title: "Data refreshed successfully",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/grants'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to refresh data",
        description: error.message || "An error occurred while refreshing data",
        variant: "destructive",
      });
    }
  });

  const historicalMutation = useMutation({
    mutationFn: grantsApi.fetchHistoricalData,
    onSuccess: (data) => {
      toast({
        title: "Historical data fetch started",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/grants'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to start historical data fetch",
        description: error.message || "An error occurred while starting historical data fetch",
        variant: "destructive",
      });
    }
  });

  const handleRefresh = () => {
    refreshMutation.mutate();
  };

  const handleFetchHistorical = () => {
    historicalMutation.mutate();
  };

  const formatLastUpdated = (dateString?: string) => {
    if (!dateString) return 'Never';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    if (diffHours > 0) {
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else if (diffMinutes > 0) {
      return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
    } else {
      return 'Just now';
    }
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <ChartBar className="text-primary text-xl" />
              <h1 className="text-xl font-semibold text-gray-900">NSF Grant Tracker</h1>
            </div>
            <div className="hidden md:flex items-center space-x-2 bg-gray-100 px-3 py-1 rounded-full text-sm">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-gray-600">Live Data</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <Button 
              onClick={handleFetchHistorical}
              disabled={historicalMutation.isPending}
              variant="outline"
              className="flex items-center space-x-2"
            >
              <Download className="text-sm" />
              <span className="hidden sm:inline">
                {historicalMutation.isPending ? 'Fetching...' : 'Fetch All Data (2023-Today)'}
              </span>
            </Button>
            
            <Button 
              onClick={handleRefresh}
              disabled={refreshMutation.isPending}
              className="flex items-center space-x-2"
            >
              <RefreshCw className={`text-sm ${refreshMutation.isPending ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">
                {refreshMutation.isPending ? 'Refreshing...' : 'Refresh Data'}
              </span>
            </Button>
            
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <Calendar className="w-4 h-4" />
              <span>Last updated: {formatLastUpdated(lastUpdated)}</span>
            </div>
            
            <AuthHeader />
          </div>
        </div>
      </div>
    </header>
  );
}
