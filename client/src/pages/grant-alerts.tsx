import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
  Mail,
  Plus,
  Edit,
  Trash2,
  Bell
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createNotificationSubscriptionSchema, type CreateNotificationSubscription, type NotificationSubscription } from "@shared/schema";
import Navigation from "@/components/Navigation";
import Header from "@/components/Header";

export default function GrantAlertsPage() {
  const [, setLocation] = useLocation();
  const { user, isLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showSubscriptionDialog, setShowSubscriptionDialog] = useState(false);
  const [editingSubscription, setEditingSubscription] = useState<NotificationSubscription | null>(null);
  const [keywordInput, setKeywordInput] = useState("");

  const { data: notificationSubscriptionsData, isLoading: subscriptionsLoading } = useQuery({
    queryKey: ['/api/notification-subscriptions'],
    enabled: !!user,
  });

  const notificationSubscriptions: NotificationSubscription[] = (notificationSubscriptionsData as any)?.subscriptions || [];

  useEffect(() => {
    if (!isLoading && !user) {
      setLocation('/auth');
    }
  }, [isLoading, user, setLocation]);

  useEffect(() => {
    if (user?.email) {
      form.setValue("email", user.email);
    }
  }, [user]);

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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user && !isLoading) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="container mx-auto p-6 max-w-4xl">
      <Navigation />

      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-2 mb-2">
          <Bell className="h-8 w-8 text-primary" />
          Grant Alerts
        </h1>
        <p className="text-muted-foreground">
          Create and manage notification subscriptions to receive automated grant alerts
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center">
              <Mail className="w-5 h-5 mr-2" />
              Your Subscriptions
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
            Manage your notification subscriptions to receive automated grant alerts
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
      </div>
    </div>
  );
}