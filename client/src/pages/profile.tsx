import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { 
  User, 
  Crown, 
  Calendar, 
  Mail, 
  CreditCard, 
  Settings, 
  LogOut, 
  ExternalLink,
  ArrowLeft,
  CheckCircle,
  Clock
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export default function ProfilePage() {
  const [, setLocation] = useLocation();
  const { user, isLoading, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [billingLoading, setBillingLoading] = useState(false);

  // Get subscription details
  const { data: subscriptionData, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['/api/payments/subscription'],
    enabled: !!user,
  });

  // Redirect to auth if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      setLocation('/auth');
    }
  }, [isLoading, user, setLocation]);

  const updateEmailNotificationsMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const response = await fetch('/api/auth/update-email-notifications', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ emailNotifications: enabled })
      });
      if (!response.ok) {
        throw new Error('Failed to update email notifications');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      toast({
        title: "Settings Updated",
        description: "Email notification preferences have been saved."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update email preferences. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleBillingPortal = async () => {
    setBillingLoading(true);
    try {
      const response = await fetch('/api/payments/create-portal-session', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const { url } = await response.json();
        window.location.href = url;
      } else {
        const error = await response.json();
        toast({
          title: "Billing Portal Error",
          description: error.message || "Failed to access billing portal. Please try again.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Billing portal error:', error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to billing portal. Please try again.",
        variant: "destructive"
      });
    } finally {
      setBillingLoading(false);
    }
  };

  const getSubscriptionStatusBadge = () => {
    if (!user) return null;
    
    switch (user.subscriptionStatus) {
      case 'trial':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800"><Clock className="w-3 h-3 mr-1" />Free Trial</Badge>;
      case 'active':
        return <Badge variant="default" className="bg-green-100 text-green-800"><CheckCircle className="w-3 h-3 mr-1" />Active</Badge>;
      case 'past_due':
        return <Badge variant="destructive">Payment Due</Badge>;
      case 'canceled':
        return <Badge variant="outline">Canceled</Badge>;
      default:
        return <Badge variant="outline">No Subscription</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!user && !isLoading) {
    return null;
  }

  const subscription = (subscriptionData as any)?.subscription;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setLocation('/')}
              className="mr-4"
              data-testid="button-back-dashboard"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Profile & Subscription</h1>
          </div>
          <Button 
            variant="outline" 
            onClick={() => logout()}
            disabled={isLoggingOut}
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4 mr-2" />
            {isLoggingOut ? 'Logging out...' : 'Logout'}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Profile Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <User className="w-5 h-5 mr-2" />
                Profile Information
              </CardTitle>
              <CardDescription>
                Your account details and preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* User Avatar and Basic Info */}
              <div className="flex items-center space-x-4">
                <Avatar className="w-16 h-16">
                  <AvatarImage src={user?.avatarUrl} alt={user?.name || user?.email || 'User'} />
                  <AvatarFallback className="bg-blue-100 text-blue-600 text-lg font-semibold">
                    {user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-lg font-semibold" data-testid="text-user-name">{user?.name || '—'}</h3>
                  <p className="text-gray-600 dark:text-gray-400" data-testid="text-user-email">{user?.email || '—'}</p>
                </div>
              </div>

              <Separator />

              {/* Email Notifications */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="email-notifications" className="text-base">Email Notifications</Label>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Receive email alerts for matching grants
                  </p>
                </div>
                <Switch
                  id="email-notifications"
                  checked={!!user?.emailNotifications}
                  onCheckedChange={(checked) => updateEmailNotificationsMutation.mutate(checked)}
                  disabled={updateEmailNotificationsMutation.isPending}
                  data-testid="switch-email-notifications"
                />
              </div>

              <Separator />

              {/* Account Created */}
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Member since</span>
                <span className="font-medium" data-testid="text-member-since">
                  {user?.createdAt ? formatDate(user.createdAt) : 'N/A'}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Subscription Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Crown className="w-5 h-5 mr-2" />
                Subscription
              </CardTitle>
              <CardDescription>
                Manage your subscription and billing
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Current Status */}
              <div className="flex items-center justify-between">
                <span className="font-medium">Status</span>
                <div data-testid="badge-subscription-status">
                  {getSubscriptionStatusBadge()}
                </div>
              </div>

              {/* Trial Information */}
              {user?.subscriptionStatus === 'trial' && (
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                  <div className="flex items-center mb-2">
                    <Clock className="w-4 h-4 mr-2 text-blue-600" />
                    <span className="font-medium text-blue-800 dark:text-blue-200">Free Trial Active</span>
                  </div>
                  <p className="text-sm text-blue-600 dark:text-blue-300">
                    <span className="font-semibold" data-testid="text-trial-days">{user?.trialDaysRemaining || 0}</span> days remaining
                  </p>
                  <p className="text-xs text-blue-500 mt-1">
                    Trial ends on {user?.trialEndsAt ? formatDate(user.trialEndsAt) : 'N/A'}
                  </p>
                </div>
              )}

              {/* Active Subscription Information */}
              {user?.subscriptionStatus === 'active' && subscription && (
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <div className="flex items-center mb-2">
                    <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
                    <span className="font-medium text-green-800 dark:text-green-200">Active Subscription</span>
                  </div>
                  <div className="text-sm space-y-1">
                    <p className="text-green-600 dark:text-green-300">
                      Status: <span className="capitalize">{subscription.status}</span>
                    </p>
                    {subscription.current_period_end && (
                      <p className="text-green-600 dark:text-green-300">
                        Next billing: {formatDate(new Date(subscription.current_period_end * 1000).toISOString())}
                      </p>
                    )}
                    {subscription.cancel_at_period_end && (
                      <p className="text-yellow-600">
                        Will cancel at period end
                      </p>
                    )}
                  </div>
                </div>
              )}

              <Separator />

              {/* Subscription Actions */}
              <div className="space-y-4">
                {user?.subscriptionStatus === 'trial' && (
                  <Button 
                    onClick={() => setLocation('/pricing')}
                    className="w-full"
                    data-testid="button-upgrade-subscription"
                  >
                    <Crown className="w-4 h-4 mr-2" />
                    Upgrade to Premium
                  </Button>
                )}

                {user?.stripeCustomerId && (
                  <Button 
                    variant="outline" 
                    onClick={handleBillingPortal}
                    disabled={billingLoading}
                    className="w-full"
                    data-testid="button-manage-billing"
                  >
                    {billingLoading ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                    ) : (
                      <CreditCard className="w-4 h-4 mr-2" />
                    )}
                    {billingLoading ? 'Opening...' : 'Manage Billing'}
                    <ExternalLink className="w-3 h-3 ml-2" />
                  </Button>
                )}

                <Button 
                  variant="outline" 
                  onClick={() => setLocation('/pricing')}
                  className="w-full"
                  data-testid="button-view-plans"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  View All Plans
                </Button>
              </div>

              {subscriptionLoading && (
                <div className="text-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                  <p className="text-sm text-gray-500 mt-2">Loading subscription details...</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Grant Alerts Link */}
        <Card className="mt-8">
          <CardContent className="flex items-center justify-between py-6">
            <div className="flex items-center">
              <Mail className="w-5 h-5 mr-3 text-primary" />
              <div>
                <h3 className="font-semibold">Grant Alerts</h3>
                <p className="text-sm text-muted-foreground">Manage your notification subscriptions</p>
              </div>
            </div>
            <Button variant="outline" onClick={() => setLocation('/grant-alerts')}>
              Manage Alerts
            </Button>
          </CardContent>
        </Card>

        {/* Additional Information */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Mail className="w-5 h-5 mr-2" />
              Account Features
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div className="p-4 border rounded-lg">
                <Calendar className="w-8 h-8 mx-auto mb-2 text-blue-600" />
                <h3 className="font-semibold">Grant Tracking</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Monitor NSF grants automatically</p>
              </div>
              <div className="p-4 border rounded-lg">
                <Crown className="w-8 h-8 mx-auto mb-2 text-purple-600" />
                <h3 className="font-semibold">AI Analysis</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">AI-powered grant relevance scoring</p>
              </div>
              <div className="p-4 border rounded-lg">
                <Mail className="w-8 h-8 mx-auto mb-2 text-green-600" />
                <h3 className="font-semibold">Email Alerts</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">Get notified of matching opportunities</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}