import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Users, 
  Crown, 
  Search, 
  Filter, 
  TrendingUp, 
  Mail, 
  Clock, 
  CheckCircle, 
  AlertCircle,
  Shield,
  Calendar,
  DollarSign,
  CalendarPlus
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  subscriptionStatus: string;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  isActive: boolean;
  emailNotifications: boolean;
  isAdmin: boolean;
  createdAt: string;
  subscriptionCount: number;
  trialDaysRemaining: number;
  isSubscriptionActive: boolean;
}

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  trialUsers: number;
  subscribedUsers: number;
  adminUsers: number;
  totalSubscriptions: number;
  recentUsers: number;
}

interface UserDetailData {
  id: string;
  email: string;
  name: string;
  subscriptionStatus: string;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  isActive: boolean;
  emailNotifications: boolean;
  isAdmin: boolean;
  createdAt: string;
  keywords: Array<{ keyword: string; minRelevanceScore: number }>;
  notificationSubscriptions?: Array<{ 
    id: number;
    name: string; 
    keywords: string[]; 
    email: string;
    minRelevanceScore: number;
    notificationFrequency: string;
    isActive: boolean;
  }>;
  agent?: { name: string; isActive: boolean };
  trialDaysRemaining: number;
  isSubscriptionActive: boolean;
}

export default function AdminPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [showUserDetails, setShowUserDetails] = useState(false);
  const [showExtendDialog, setShowExtendDialog] = useState(false);
  const [extendUser, setExtendUser] = useState<AdminUser | null>(null);
  const [extendMonths, setExtendMonths] = useState<string>("1");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch admin statistics
  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ['/api/nmin_123/stats'],
    retry: (failureCount, error: any) => {
      // Don't retry on 403 (insufficient permissions)
      if (error?.status === 403) return false;
      return failureCount < 2;
    },
  });

  // Fetch all users
  const { data: usersData, isLoading: usersLoading, error: usersError } = useQuery<{users: AdminUser[], total: number}>({
    queryKey: ['/api/nmin_123/users'],
    retry: (failureCount, error: any) => {
      if (error?.status === 403) return false;
      return failureCount < 2;
    },
  });

  // Fetch detailed user information
  const { data: userDetails, isLoading: userDetailsLoading } = useQuery<UserDetailData>({
    queryKey: ['/api/nmin_123/users', selectedUser?.id],
    enabled: !!selectedUser?.id,
    retry: (failureCount, error: any) => {
      if (error?.status === 403) return false;
      return failureCount < 2;
    },
  });

  // Make user admin mutation
  const makeAdminMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`/api/nmin_123/users/${userId}/make-admin`, {
        method: 'POST',
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to make user admin');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "User has been granted admin privileges",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/nmin_123/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/nmin_123/stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to make user admin",
        variant: "destructive",
      });
    },
  });

  const extendSubscriptionMutation = useMutation({
    mutationFn: async ({ userId, months }: { userId: string; months: number }) => {
      const response = await fetch(`/api/nmin_123/users/${userId}/extend-subscription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ months }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to extend subscription');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Subscription Extended",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/nmin_123/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/nmin_123/stats'] });
      setShowExtendDialog(false);
      setExtendUser(null);
      setExtendMonths("1");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to extend subscription",
        variant: "destructive",
      });
    },
  });

  const handleExtendSubscription = () => {
    if (extendUser) {
      extendSubscriptionMutation.mutate({ userId: extendUser.id, months: parseInt(extendMonths) });
    }
  };

  const handleMakeAdmin = (user: AdminUser) => {
    if (window.confirm(`Are you sure you want to make ${user.name || user.email} an administrator?`)) {
      makeAdminMutation.mutate(user.id);
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusBadge = (user: AdminUser) => {
    if (user.isAdmin) {
      return <Badge variant="default" className="bg-purple-500"><Crown className="w-3 h-3 mr-1" />Admin</Badge>;
    }
    if (user.subscriptionStatus === 'active') {
      return <Badge variant="default" className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" />Active</Badge>;
    }
    if (user.subscriptionStatus === 'trial') {
      return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Trial ({user.trialDaysRemaining}d)</Badge>;
    }
    return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" />Expired</Badge>;
  };

  // Filter users based on search and status
  const filteredUsers = usersData?.users?.filter(user => {
    const matchesSearch = !searchTerm || 
      user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = !statusFilter || statusFilter === 'all' || user.subscriptionStatus === statusFilter;
    
    return matchesSearch && matchesStatus;
  }) || [];

  // Show permission error for non-admin users
  if (usersError && (usersError as any)?.status === 403) {
    return (
      <div className="container mx-auto p-6">
        <Alert>
          <Shield className="h-4 w-4" />
          <AlertDescription>
            You do not have administrator privileges to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="heading-admin">Admin Dashboard</h1>
          <p className="text-muted-foreground">Manage users, subscriptions, and grant alerts</p>
        </div>
        <Badge variant="outline" className="text-purple-600 border-purple-600">
          <Shield className="w-4 h-4 mr-2" />
          Administrator Access
        </Badge>
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card data-testid="card-total-users">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="stat-total-users">{stats.totalUsers}</div>
              <p className="text-xs text-muted-foreground">+{stats.recentUsers} this week</p>
            </CardContent>
          </Card>

          <Card data-testid="card-active-subscriptions">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Subscriptions</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600" data-testid="stat-active-subs">{stats.subscribedUsers}</div>
              <p className="text-xs text-muted-foreground">{stats.trialUsers} on trial</p>
            </CardContent>
          </Card>

          <Card data-testid="card-grant-alerts">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Grant Alerts</CardTitle>
              <Mail className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600" data-testid="stat-total-alerts">{stats.totalSubscriptions}</div>
              <p className="text-xs text-muted-foreground">Total subscriptions</p>
            </CardContent>
          </Card>

          <Card data-testid="card-admin-users">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Administrators</CardTitle>
              <Crown className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-purple-600" data-testid="stat-admin-count">{stats.adminUsers}</div>
              <p className="text-xs text-muted-foreground">Admin accounts</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters and Search */}
      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>View and manage all users, their subscriptions, and grant alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users by name or email..."
                  className="pl-8"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  data-testid="input-search-users"
                />
              </div>
            </div>
            <div className="w-48">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger data-testid="select-status-filter">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Users Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Grant Alerts</TableHead>
                  <TableHead>Trial/Subscription</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      Loading users...
                    </TableCell>
                  </TableRow>
                ) : filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => (
                    <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium" data-testid={`text-user-name-${user.id}`}>
                            {user.name || 'No name'}
                          </span>
                          <span className="text-sm text-muted-foreground" data-testid={`text-user-email-${user.id}`}>
                            {user.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell data-testid={`badge-user-status-${user.id}`}>
                        {getStatusBadge(user)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          <Mail className="w-4 h-4 mr-2 text-blue-600" />
                          <span data-testid={`text-alert-count-${user.id}`}>
                            {user.subscriptionCount} subscription{user.subscriptionCount !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span data-testid={`text-subscription-info-${user.id}`}>
                          {user.subscriptionStatus === 'trial' 
                            ? `${user.trialDaysRemaining} days left`
                            : user.subscriptionStatus === 'active'
                            ? 'Active subscription'
                            : 'Expired'
                          }
                        </span>
                      </TableCell>
                      <TableCell>
                        <span data-testid={`text-join-date-${user.id}`}>
                          {formatDate(user.createdAt)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedUser(user);
                              setShowUserDetails(true);
                            }}
                            data-testid={`button-view-user-${user.id}`}
                          >
                            View Details
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setExtendUser(user);
                              setExtendMonths("1");
                              setShowExtendDialog(true);
                            }}
                            data-testid={`button-extend-sub-${user.id}`}
                          >
                            <CalendarPlus className="w-4 h-4 mr-1" />
                            Extend
                          </Button>
                          {!user.isAdmin && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleMakeAdmin(user)}
                              disabled={makeAdminMutation.isPending}
                              data-testid={`button-make-admin-${user.id}`}
                            >
                              <Crown className="w-4 h-4 mr-1" />
                              Make Admin
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* User Details Dialog */}
      <Dialog open={showUserDetails} onOpenChange={setShowUserDetails}>
        <DialogContent className="max-w-2xl" data-testid="dialog-user-details">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
            <DialogDescription>
              Detailed information for {selectedUser?.name || selectedUser?.email}
            </DialogDescription>
          </DialogHeader>
          
          {userDetailsLoading ? (
            <div className="py-8 text-center">Loading user details...</div>
          ) : userDetails ? (
            <div className="space-y-4">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p data-testid="detail-user-name">{userDetails.name || 'No name provided'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                  <p data-testid="detail-user-email">{userDetails.email}</p>
                </div>
              </div>

              {/* Subscription Info */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Subscription Status</label>
                  <div data-testid="detail-subscription-status">
                    {getStatusBadge({ 
                      ...userDetails, 
                      subscriptionCount: 0,
                      isSubscriptionActive: userDetails.isSubscriptionActive 
                    } as AdminUser)}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Member Since</label>
                  <p data-testid="detail-join-date">{formatDate(userDetails.createdAt)}</p>
                </div>
              </div>

              {/* Trial/Subscription Details */}
              {userDetails.subscriptionStatus === 'trial' && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Trial Information</label>
                  <p data-testid="detail-trial-info">
                    {userDetails.trialDaysRemaining} days remaining
                    {userDetails.trialEndsAt && ` (ends ${formatDate(userDetails.trialEndsAt)})`}
                  </p>
                </div>
              )}

              {/* AI Agent Keywords */}
              {userDetails.keywords && userDetails.keywords.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">AI Agent Keywords</label>
                  <div className="flex flex-wrap gap-2 mt-1" data-testid="detail-keywords">
                    {userDetails.keywords.map((keyword, index) => (
                      <Badge key={index} variant="secondary">
                        {keyword.keyword} ({keyword.minRelevanceScore}%)
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Notification Subscriptions */}
              {userDetails.notificationSubscriptions && userDetails.notificationSubscriptions.length > 0 && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Grant Notification Subscriptions</label>
                  <div className="space-y-3 mt-2" data-testid="detail-subscriptions">
                    {userDetails.notificationSubscriptions.map((subscription) => (
                      <div key={subscription.id} className="border rounded-lg p-3 bg-gray-50 dark:bg-gray-800">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm" data-testid={`sub-name-${subscription.id}`}>
                            {subscription.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <Badge variant={subscription.isActive ? "default" : "secondary"} className="text-xs">
                              {subscription.isActive ? "Active" : "Inactive"}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {subscription.notificationFrequency}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1 mb-2" data-testid={`sub-keywords-${subscription.id}`}>
                          {subscription.keywords.map((keyword, kIndex) => (
                            <Badge key={kIndex} variant="outline" className="text-xs">
                              {keyword}
                            </Badge>
                          ))}
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center justify-between">
                          <span>📧 {subscription.email}</span>
                          <span>Min relevance: {subscription.minRelevanceScore}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Agent Configuration */}
              {userDetails.agent && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">AI Agent</label>
                  <p data-testid="detail-agent-info">
                    {userDetails.agent.name} - {userDetails.agent.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground">
              Failed to load user details
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setShowUserDetails(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Extend Subscription Dialog */}
      <Dialog open={showExtendDialog} onOpenChange={setShowExtendDialog}>
        <DialogContent data-testid="dialog-extend-subscription">
          <DialogHeader>
            <DialogTitle>Extend Subscription</DialogTitle>
            <DialogDescription>
              Extend the subscription for {extendUser?.name || extendUser?.email}. An email notification will be sent to the user.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">User</label>
              <p className="font-medium">{extendUser?.name || 'No name'}</p>
              <p className="text-sm text-muted-foreground">{extendUser?.email}</p>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">Current Status</label>
              <div className="mt-1">
                {extendUser && getStatusBadge(extendUser)}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Extension Duration</label>
              <Select value={extendMonths} onValueChange={setExtendMonths}>
                <SelectTrigger data-testid="select-extend-months">
                  <SelectValue placeholder="Select duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 Month</SelectItem>
                  <SelectItem value="3">3 Months</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExtendDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleExtendSubscription}
              disabled={extendSubscriptionMutation.isPending}
              data-testid="button-confirm-extend"
            >
              {extendSubscriptionMutation.isPending ? 'Extending...' : `Extend by ${extendMonths} Month${extendMonths !== '1' ? 's' : ''}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}