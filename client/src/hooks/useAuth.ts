import { useMemo } from "react";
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
      // Use Replit Auth logout which properly destroys OAuth session
      window.location.href = '/api/logout';
      return Promise.resolve();
    },
  });

  const user = useMemo(() => authData ? { ...authData, name: [authData.firstName, authData.lastName].filter(Boolean).join(" ") || authData.email, avatarUrl: authData.profileImageUrl } : null, [authData]);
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