import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  subscriptionStatus: string;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  emailNotifications: boolean;
  createdAt: string;
  stripeCustomerId?: string;
  isSubscriptionActive: boolean;
  trialDaysRemaining: number;
}

interface AuthResponse {
  user: User | null;
  error?: string;
}

export function useAuth() {
  const queryClient = useQueryClient();

  // Check current authentication status
  const { data: authData, isLoading } = useQuery<AuthResponse>({
    queryKey: ['/api/auth/me'],
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Logout failed');
      }
      return response.json();
    },
    onSuccess: () => {
      // Clear all query cache and redirect
      queryClient.clear();
      window.location.href = '/auth';
    },
  });

  const user = authData?.user || null;
  const isAuthenticated = !!user;
  const isTrialActive = user?.subscriptionStatus === 'trial';
  const isSubscriptionActive = user?.subscriptionStatus === 'active';

  // Calculate trial days remaining
  const trialDaysRemaining = user?.trialEndsAt 
    ? Math.max(0, Math.ceil((new Date(user.trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  return {
    user,
    isAuthenticated,
    isLoading,
    isTrialActive,
    isSubscriptionActive,
    trialDaysRemaining,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}