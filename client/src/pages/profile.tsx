import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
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
  Clock,
  Plus,
  Edit,
  Trash2,
  FileText
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createNotificationSubscriptionSchema, type CreateNotificationSubscription, type NotificationSubscription } from "@shared/schema";
import { z } from "zod";

export default function ProfilePage() {
  const [, setLocation] = useLocation();
  const { user, isLoading, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [billingLoading, setBillingLoading] = useState(false);
  const [showSubscriptionDialog, setShowSubscriptionDialog] = useState(false);
  const [editingSubscription, setEditingSubscription] = useState<NotificationSubscription | null>(null);
  const [keywordInput, setKeywordInput] = useState("");

  // Get subscription details
  const { data: subscriptionData, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['/api/payments/subscription'],
    enabled: !!user,
  });

  // Get notification subscriptions
  const { data: notificationSubscriptionsData, isLoading: subscriptionsLoading } = useQuery({
    queryKey: ['/api/notification-subscriptions'],
    enabled: !!user,
  });

  const notificationSubscriptions: NotificationSubscription[] = (notificationSubscriptionsData as any)?.subscriptions || [];

  // Redirect to auth if not authenticated
  useEffect(() => {
    if (!isLoading && !user) {
      setLocation('/auth');
    }
  }, [isLoading, user, setLocation]);

  // Update email notifications mutation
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

  // Create notification subscription mutation
  const createSubscriptionMutation = useMutation({
    mutationFn: async (data: CreateNotificationSubscription) => {
      return apiRequest('POST', '/api/notification-subscriptions', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notification-subscriptions'] });
      setShowSubscriptionDialog(false);
      form.reset();
      setKeywordInput("");
      toast({
        title: "Subscription Created",
        description: "Your notification subscription has been created successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Creation Failed",
        description: error.message || "Failed to create notification subscription. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Update notification subscription mutation
  const updateSubscriptionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<CreateNotificationSubscription> }) => {
      return apiRequest('PUT', `/api/notification-subscriptions/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notification-subscriptions'] });
      setEditingSubscription(null);
      setShowSubscriptionDialog(false);
      form.reset();
      setKeywordInput("");
      toast({
        title: "Subscription Updated",
        description: "Your notification subscription has been updated successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update notification subscription. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Delete notification subscription mutation
  const deleteSubscriptionMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/notification-subscriptions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notification-subscriptions'] });
      toast({
        title: "Subscription Deleted",
        description: "Your notification subscription has been deleted successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete notification subscription. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Form handling for notification subscriptions
  const form = useForm<CreateNotificationSubscription>({
    resolver: zodResolver(createNotificationSubscriptionSchema),
    defaultValues: {
      name: "",
      keywords: [],
      email: user?.email || "",
      minRelevanceScore: 70,
      notificationFrequency: "monthly",
      isActive: true
    }
  });

  const handleCreateSubscription = (data: CreateNotificationSubscription) => {
    if (editingSubscription) {
      updateSubscriptionMutation.mutate({ id: editingSubscription.id, data });
    } else {
      createSubscriptionMutation.mutate(data);
    }
  };

  const handleEditSubscription = (subscription: NotificationSubscription) => {
    setEditingSubscription(subscription);
    form.reset({
      name: subscription.name,
      keywords: subscription.keywords || [],
      email: subscription.email,
      minRelevanceScore: subscription.minRelevanceScore || 70,
      notificationFrequency: subscription.notificationFrequency as "5days" | "15days" | "monthly" || "monthly",
      isActive: subscription.isActive !== false
    });
    setShowSubscriptionDialog(true);
  };

  const addKeyword = () => {
    if (keywordInput.trim()) {
      const currentKeywords = form.getValues("keywords");
      if (!currentKeywords.includes(keywordInput.trim())) {
        form.setValue("keywords", [...currentKeywords, keywordInput.trim()]);
        setKeywordInput("");
      }
    }
  };

  const removeKeyword = (keyword: string) => {
    const currentKeywords = form.getValues("keywords");
    form.setValue("keywords", currentKeywords.filter(k => k !== keyword));
  };

  const handleKeywordKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addKeyword();
    }
  };

  const handleDeleteSubscription = (id: number) => {
    if (confirm("Are you sure you want to delete this notification subscription?")) {
      deleteSubscriptionMutation.mutate(id);
    }
  };

  const getFrequencyBadge = (frequency: string) => {
    switch (frequency) {
      case '5days':
        return <Badge variant="default" className="bg-blue-100 text-blue-800">Every 5 Days</Badge>;
      case '15days':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Every 15 Days</Badge>;
      case 'monthly':
        return <Badge variant="outline" className="bg-gray-100 text-gray-800">Monthly</Badge>;
      default:
        return <Badge variant="outline">{frequency}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return <Badge variant="destructive">Urgent</Badge>;
      case 'high':
        return <Badge variant="default" className="bg-orange-100 text-orange-800">High</Badge>;
      case 'normal':
        return <Badge variant="secondary">Normal</Badge>;
      case 'low':
        return <Badge variant="outline">Low</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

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

        {/* Notification Subscriptions Management */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center">
                <Mail className="w-5 h-5 mr-2" />
                Notification Subscriptions
              </div>
              <Dialog open={showSubscriptionDialog} onOpenChange={setShowSubscriptionDialog}>
                <DialogTrigger asChild>
                  <Button 
                    onClick={() => {
                      setEditingSubscription(null);
                      form.reset({
                        name: "",
                        keywords: [],
                        email: user?.email || "",
                        minRelevanceScore: 70,
                        notificationFrequency: "monthly",
                        isActive: true
                      });
                      setKeywordInput("");
                    }}
                    data-testid="button-add-notification-subscription"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Subscription
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[500px]">
                  <DialogHeader>
                    <DialogTitle>
                      {editingSubscription ? 'Edit Notification Subscription' : 'Create Notification Subscription'}
                    </DialogTitle>
                    <DialogDescription>
                      {editingSubscription 
                        ? 'Update your notification subscription details below.'
                        : 'Create a new notification subscription to receive automated grant alerts.'
                      }
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleCreateSubscription)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Name</FormLabel>
                            <FormControl>
                              <Input placeholder="My Research Subscription" {...field} data-testid="input-subscription-name" />
                            </FormControl>
                            <FormDescription>
                              Give your subscription a descriptive name for easy identification.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="keywords"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Research Keywords</FormLabel>
                            <div className="space-y-3">
                              <div className="flex gap-2">
                                <Input
                                  placeholder="artificial intelligence, machine learning, etc."
                                  value={keywordInput}
                                  onChange={(e) => setKeywordInput(e.target.value)}
                                  onKeyPress={handleKeywordKeyPress}
                                  data-testid="input-keyword"
                                />
                                <Button
                                  type="button"
                                  onClick={addKeyword}
                                  size="sm"
                                  data-testid="button-add-keyword"
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {field.value.map((keyword, index) => (
                                  <Badge key={index} variant="secondary" className="flex items-center gap-1">
                                    {keyword}
                                    <button
                                      type="button"
                                      onClick={() => removeKeyword(keyword)}
                                      className="ml-1 hover:text-destructive"
                                      data-testid={`button-remove-keyword-${index}`}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </Badge>
                                ))}
                              </div>
                            </div>
                            <FormDescription>
                              Add keywords related to your research interests. The system will match grants based on these terms.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email Address</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="your@email.com" {...field} data-testid="input-subscription-email" />
                            </FormControl>
                            <FormDescription>
                              Email address where notifications will be sent.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="minRelevanceScore"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Minimum Relevance Score: {field.value}%</FormLabel>
                            <FormControl>
                              <Slider
                                min={0}
                                max={100}
                                step={5}
                                value={[field.value]}
                                onValueChange={(value) => field.onChange(value[0])}
                                data-testid="slider-min-relevance"
                                className="w-full"
                              />
                            </FormControl>
                            <FormDescription>
                              Only grants with relevance scores above this threshold will trigger notifications.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="notificationFrequency"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Notification Frequency</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger data-testid="select-notification-frequency">
                                    <SelectValue placeholder="Select frequency" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="5days">Every 5 Days</SelectItem>
                                  <SelectItem value="15days">Every 15 Days</SelectItem>
                                  <SelectItem value="monthly">Monthly</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="isActive"
                          render={({ field }) => (
                            <FormItem className="flex flex-col justify-end">
                              <div className="flex items-center space-x-2">
                                <FormControl>
                                  <Switch
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    data-testid="switch-is-active"
                                  />
                                </FormControl>
                                <FormLabel className="text-sm font-normal">
                                  Active Subscription
                                </FormLabel>
                              </div>
                              <FormDescription className="mt-0">
                                Toggle to enable/disable this subscription.
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      
                      <DialogFooter>
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={() => setShowSubscriptionDialog(false)}
                          data-testid="button-cancel-subscription"
                        >
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          disabled={createSubscriptionMutation.isPending || updateSubscriptionMutation.isPending}
                          data-testid="button-submit-subscription"
                        >
                          {createSubscriptionMutation.isPending || updateSubscriptionMutation.isPending ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                          ) : null}
                          {editingSubscription ? 'Update Subscription' : 'Create Subscription'}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardTitle>
            <CardDescription>
              Create and manage notification subscriptions to receive automated grant alerts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {subscriptionsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-sm text-gray-500 mt-2">Loading notification subscriptions...</p>
              </div>
            ) : notificationSubscriptions.length === 0 ? (
              <div className="text-center py-8">
                <Mail className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-600 dark:text-gray-400 mb-4">No notification subscriptions yet</p>
                <p className="text-sm text-gray-500">Create your first notification subscription to get started.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {notificationSubscriptions.map((subscription) => (
                  <div 
                    key={subscription.id} 
                    className="border rounded-lg p-4 space-y-3"
                    data-testid={`subscription-card-${subscription.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold text-lg" data-testid={`subscription-name-${subscription.id}`}>
                            {subscription.name}
                          </h3>
                          <Badge variant={subscription.isActive ? "default" : "secondary"}>
                            {subscription.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-2" data-testid={`subscription-email-${subscription.id}`}>
                          {subscription.email}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditSubscription(subscription)}
                          data-testid={`button-edit-subscription-${subscription.id}`}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteSubscription(subscription.id)}
                          disabled={deleteSubscriptionMutation.isPending}
                          data-testid={`button-delete-subscription-${subscription.id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {subscription.keywords && subscription.keywords.map((keyword, index) => (
                          <Badge key={index} variant="outline" className="text-xs" data-testid={`subscription-keyword-${subscription.id}-${index}`}>
                            {keyword}
                          </Badge>
                        ))}
                      </div>
                      
                      <div className="flex flex-wrap gap-2">
                        <div data-testid={`subscription-frequency-${subscription.id}`}>
                          {getFrequencyBadge(subscription.notificationFrequency || 'monthly')}
                        </div>
                        <Badge variant="outline" data-testid={`subscription-relevance-${subscription.id}`}>
                          Min Score: {subscription.minRelevanceScore || 70}%
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="text-xs text-gray-500">
                      Created: {subscription.createdAt ? new Date(subscription.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : 'Unknown'}
                      {subscription.lastNotificationAt && (
                        <span className="ml-4">
                          Last notification: {new Date(subscription.lastNotificationAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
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