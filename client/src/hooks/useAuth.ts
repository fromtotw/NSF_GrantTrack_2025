import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
  subscriptionStatus: string;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  emailNotifications: boolean;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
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
  const { data: authData, isLoading } = useQuery<User>({
    queryKey: ['/api/auth/user'],
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    queryFn: async () => {
      const response = await fetch('/api/auth/user', {
        credentials: 'include'
      });
      if (!response.ok) {
        if (response.status === 401) {
          return null; // User not authenticated
        }
        throw new Error('Failed to fetch user');
      }
      return response.json();
    }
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
      window.location.href = '/';
    },
  });

  const user = authData || null;
  const isAuthenticated = !!user;
  const isTrialActive = user?.subscriptionStatus === 'trial';
  const isSubscriptionActive = user?.subscriptionStatus === 'active';
  const isAdmin = user?.isAdmin || false;

  // Use server-provided trial days remaining instead of calculating client-side
  const trialDaysRemaining = user?.trialDaysRemaining || 0;

  return {
    user,
    isAuthenticated,
    isLoading,
    isTrialActive,
    isSubscriptionActive,
    isAdmin,
    trialDaysRemaining,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}