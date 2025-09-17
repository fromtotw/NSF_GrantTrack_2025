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
import { createSubscriptionRequestSchema, type CreateSubscriptionRequest, type SubscriptionRequest } from "@shared/schema";
import { z } from "zod";

export default function ProfilePage() {
  const [, setLocation] = useLocation();
  const { user, isLoading, logout, isLoggingOut } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [billingLoading, setBillingLoading] = useState(false);
  const [showRequestDialog, setShowRequestDialog] = useState(false);
  const [editingRequest, setEditingRequest] = useState<SubscriptionRequest | null>(null);

  // Get subscription details
  const { data: subscriptionData, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['/api/payments/subscription'],
    enabled: !!user,
  });

  // Get subscription requests
  const { data: subscriptionRequestsData, isLoading: requestsLoading } = useQuery({
    queryKey: ['/api/subscription-requests'],
    enabled: !!user,
  });

  const subscriptionRequests: SubscriptionRequest[] = (subscriptionRequestsData as any)?.requests || [];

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

  // Create subscription request mutation
  const createRequestMutation = useMutation({
    mutationFn: async (data: CreateSubscriptionRequest) => {
      return apiRequest('POST', '/api/subscription-requests', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/subscription-requests'] });
      setShowRequestDialog(false);
      form.reset();
      toast({
        title: "Request Created",
        description: "Your subscription request has been submitted successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Creation Failed",
        description: error.message || "Failed to create subscription request. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Update subscription request mutation
  const updateRequestMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<CreateSubscriptionRequest> }) => {
      return apiRequest('PUT', `/api/subscription-requests/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/subscription-requests'] });
      setEditingRequest(null);
      setShowRequestDialog(false);
      form.reset();
      toast({
        title: "Request Updated",
        description: "Your subscription request has been updated successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update subscription request. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Delete subscription request mutation
  const deleteRequestMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/subscription-requests/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/subscription-requests'] });
      toast({
        title: "Request Deleted",
        description: "Your subscription request has been deleted successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete subscription request. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Form handling for subscription requests
  const form = useForm<CreateSubscriptionRequest>({
    resolver: zodResolver(createSubscriptionRequestSchema),
    defaultValues: {
      title: "",
      description: "",
      duration: "monthly",
      features: [],
      priority: "normal"
    }
  });

  const handleCreateRequest = (data: CreateSubscriptionRequest) => {
    if (editingRequest) {
      updateRequestMutation.mutate({ id: editingRequest.id, data });
    } else {
      createRequestMutation.mutate(data);
    }
  };

  const handleEditRequest = (request: SubscriptionRequest) => {
    setEditingRequest(request);
    form.reset({
      title: request.title,
      description: request.description || "",
      requestedPrice: request.requestedPrice !== null && request.requestedPrice !== undefined ? request.requestedPrice / 100 : undefined, // Convert cents to dollars
      duration: request.duration as "monthly" | "yearly" | "custom" || "monthly",
      features: request.features || [],
      priority: request.priority as "low" | "normal" | "high" | "urgent" || "normal"
    });
    setShowRequestDialog(true);
  };

  const handleDeleteRequest = (id: number) => {
    if (confirm("Are you sure you want to delete this subscription request?")) {
      deleteRequestMutation.mutate(id);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'approved':
        return <Badge variant="default" className="bg-green-100 text-green-800">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      case 'in_review':
        return <Badge variant="outline" className="bg-blue-100 text-blue-800">In Review</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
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

        {/* Subscription Requests Management */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center">
                <FileText className="w-5 h-5 mr-2" />
                Subscription Requests
              </div>
              <Dialog open={showRequestDialog} onOpenChange={setShowRequestDialog}>
                <DialogTrigger asChild>
                  <Button 
                    onClick={() => {
                      setEditingRequest(null);
                      form.reset({
                        title: "",
                        description: "",
                        duration: "monthly",
                        features: [],
                        priority: "normal"
                      });
                    }}
                    data-testid="button-add-subscription-request"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Request
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[500px]">
                  <DialogHeader>
                    <DialogTitle>
                      {editingRequest ? 'Edit Subscription Request' : 'Create Subscription Request'}
                    </DialogTitle>
                    <DialogDescription>
                      {editingRequest 
                        ? 'Update your subscription request details below.'
                        : 'Submit a custom subscription request for manual review by our team.'
                      }
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleCreateRequest)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter request title" {...field} data-testid="input-request-title" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Describe your subscription requirements..." 
                                {...field} 
                                data-testid="textarea-request-description"
                              />
                            </FormControl>
                            <FormDescription>
                              Provide details about your specific needs and requirements.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="duration"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Duration</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger data-testid="select-request-duration">
                                    <SelectValue placeholder="Select duration" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="monthly">Monthly</SelectItem>
                                  <SelectItem value="yearly">Yearly</SelectItem>
                                  <SelectItem value="custom">Custom</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={form.control}
                          name="priority"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Priority</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger data-testid="select-request-priority">
                                    <SelectValue placeholder="Select priority" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="low">Low</SelectItem>
                                  <SelectItem value="normal">Normal</SelectItem>
                                  <SelectItem value="high">High</SelectItem>
                                  <SelectItem value="urgent">Urgent</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      
                      <FormField
                        control={form.control}
                        name="requestedPrice"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Requested Price (USD)</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                step="0.01" 
                                placeholder="0.00" 
                                {...field} 
                                onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                                data-testid="input-request-price"
                              />
                            </FormControl>
                            <FormDescription>
                              Optional: Your preferred price for this subscription.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <DialogFooter>
                        <Button 
                          type="button" 
                          variant="outline" 
                          onClick={() => setShowRequestDialog(false)}
                          data-testid="button-cancel-request"
                        >
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          disabled={createRequestMutation.isPending || updateRequestMutation.isPending}
                          data-testid="button-submit-request"
                        >
                          {createRequestMutation.isPending || updateRequestMutation.isPending ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                          ) : null}
                          {editingRequest ? 'Update Request' : 'Submit Request'}
                        </Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardTitle>
            <CardDescription>
              Create and manage custom subscription requests for manual review
            </CardDescription>
          </CardHeader>
          <CardContent>
            {requestsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-sm text-gray-500 mt-2">Loading subscription requests...</p>
              </div>
            ) : subscriptionRequests.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-600 dark:text-gray-400 mb-4">No subscription requests yet</p>
                <p className="text-sm text-gray-500">Create your first custom subscription request to get started.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {subscriptionRequests.map((request) => (
                  <div 
                    key={request.id} 
                    className="border rounded-lg p-4 space-y-3"
                    data-testid={`request-card-${request.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg" data-testid={`request-title-${request.id}`}>
                          {request.title}
                        </h3>
                        {request.description && (
                          <p className="text-gray-600 dark:text-gray-400 mt-1 text-sm" data-testid={`request-description-${request.id}`}>
                            {request.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center space-x-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditRequest(request)}
                          data-testid={`button-edit-request-${request.id}`}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteRequest(request.id)}
                          disabled={deleteRequestMutation.isPending}
                          data-testid={`button-delete-request-${request.id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      <div data-testid={`request-status-${request.id}`}>
                        {getStatusBadge(request.status || 'pending')}
                      </div>
                      <div data-testid={`request-priority-${request.id}`}>
                        {getPriorityBadge(request.priority || 'normal')}
                      </div>
                      <Badge variant="outline" data-testid={`request-duration-${request.id}`}>
                        {request.duration || 'monthly'}
                      </Badge>
                      {request.requestedPrice && (
                        <Badge variant="outline" data-testid={`request-price-${request.id}`}>
                          ${(request.requestedPrice / 100).toFixed(2)}
                        </Badge>
                      )}
                    </div>
                    
                    {request.adminNotes && (
                      <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded border-l-4 border-blue-500">
                        <p className="text-sm font-medium text-blue-800 dark:text-blue-200">Admin Notes:</p>
                        <p className="text-sm text-blue-600 dark:text-blue-300 mt-1" data-testid={`request-admin-notes-${request.id}`}>
                          {request.adminNotes}
                        </p>
                      </div>
                    )}
                    
                    <div className="text-xs text-gray-500">
                      Created: {request.createdAt ? new Date(request.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : 'Unknown'}
                      {request.updatedAt && request.updatedAt !== request.createdAt && (
                        <span className="ml-4">
                          Updated: {new Date(request.updatedAt).toLocaleDateString('en-US', {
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