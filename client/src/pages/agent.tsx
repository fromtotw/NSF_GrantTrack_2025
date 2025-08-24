import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { agentConfigSchema, type AgentConfig } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import Navigation from "@/components/Navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Trash2, Plus, Brain, Mail, Settings, Activity, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AgentPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [keywordInput, setKeywordInput] = useState("");

  const form = useForm<AgentConfig>({
    resolver: zodResolver(agentConfigSchema),
    defaultValues: {
      name: "",
      keywords: [],
      email: "",
      isActive: true,
      minRelevanceScore: 70,
    },
  });

  // Fetch existing agent config
  const { data: agentConfig, isLoading } = useQuery({
    queryKey: ["/api/agent/config"],
    enabled: true
  });

  // Save agent configuration
  const saveConfigMutation = useMutation({
    mutationFn: async (data: AgentConfig) => {
      const response = await fetch("/api/agent/config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error("Failed to save configuration");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Agent configured successfully!",
        description: "Your AI agent will now analyze new grants every 3 days.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/agent/config"] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Configuration failed",
        description: error.message || "Failed to save agent configuration",
      });
    },
  });

  // Test agent manually
  const testAgentMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/agent/test", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) {
        throw new Error("Failed to test agent");
      }
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Test completed!",
        description: `Found ${data.matchCount} matching grants. Check your email for results.`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Test failed",
        description: error.message || "Failed to test agent",
      });
    },
  });

  // Populate form with existing config
  useState(() => {
    if (agentConfig) {
      form.reset(agentConfig);
    }
  });

  const onSubmit = (data: AgentConfig) => {
    saveConfigMutation.mutate(data);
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

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p>Loading agent configuration...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <Navigation />
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-2 mb-2">
          <Brain className="h-8 w-8 text-primary" />
          AI Grant Agent
        </h1>
        <p className="text-muted-foreground">
          Configure your AI agent to automatically analyze new NSF grants and email you relevant matches every 3 days.
          The system supports multiple email providers including Gmail, Outlook, Resend, Mailgun, and custom SMTP.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Configuration Form */}
        <div className="md:col-span-2">
          <Card data-testid="agent-config-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Agent Configuration
              </CardTitle>
              <CardDescription>
                Set up your AI agent to monitor NSF grants matching your research interests.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  {/* Agent Name */}
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Agent Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="My Research Grant Agent"
                            data-testid="input-agent-name"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Give your agent a descriptive name for easy identification.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Keywords */}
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
                          Add keywords related to your research interests. The AI will analyze grants for relevance to these terms.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Email */}
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="your.email@institution.edu"
                            data-testid="input-email"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Where to send your grant analysis reports.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Relevance Score Threshold */}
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
                            onValueChange={(values) => field.onChange(values[0])}
                            data-testid="slider-relevance-score"
                          />
                        </FormControl>
                        <FormDescription>
                          Only grants scoring above this threshold will be included in your reports.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Active Toggle */}
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Active Agent</FormLabel>
                          <FormDescription>
                            Enable automatic grant analysis every 3 days.
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-active"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={saveConfigMutation.isPending}
                    data-testid="button-save-config"
                  >
                    {saveConfigMutation.isPending ? "Saving..." : "Save Configuration"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        {/* Status & Actions */}
        <div className="space-y-6">
          {/* Status Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Agent Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm">Status:</span>
                <Badge variant={form.watch("isActive") ? "default" : "secondary"}>
                  {form.watch("isActive") ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Keywords:</span>
                <span className="text-sm font-medium">{form.watch("keywords").length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm">Min Score:</span>
                <span className="text-sm font-medium">{form.watch("minRelevanceScore")}%</span>
              </div>
              {agentConfig && typeof agentConfig === 'object' && 'lastRunAt' in agentConfig && agentConfig.lastRunAt ? (
                <div className="flex items-center justify-between">
                  <span className="text-sm">Last Run:</span>
                  <span className="text-sm font-medium">
                    {new Date(agentConfig.lastRunAt as string).toLocaleDateString()}
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Test Agent */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Test Agent
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => testAgentMutation.mutate()}
                disabled={testAgentMutation.isPending || !form.watch("email") || form.watch("keywords").length === 0}
                className="w-full"
                data-testid="button-test-agent"
              >
                {testAgentMutation.isPending ? "Testing..." : "Send Test Report"}
              </Button>
              <p className="text-xs text-muted-foreground mt-2">
                Run the agent manually to test your configuration.
              </p>
            </CardContent>
          </Card>

          {/* How it Works */}
          <Card>
            <CardHeader>
              <CardTitle>How it Works</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <div className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">1</div>
                <p>Every 3 days, the system fetches new NSF grants</p>
              </div>
              <div className="flex items-start gap-2">
                <div className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">2</div>
                <p>AI analyzes each grant against your keywords</p>
              </div>
              <div className="flex items-start gap-2">
                <div className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">3</div>
                <p>Relevant grants are compiled into a report</p>
              </div>
              <div className="flex items-start gap-2">
                <div className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">4</div>
                <p>Report is automatically sent to your email</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Email Configuration Help */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            Email Service Configuration
          </CardTitle>
          <CardDescription>
            Multiple email providers supported. Contact your administrator to set up the preferred service.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Gmail SMTP */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Gmail SMTP</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Required environment variables:</p>
                <code className="block bg-gray-100 p-2 rounded text-xs">
                  GMAIL_USER=your@gmail.com<br/>
                  GMAIL_APP_PASSWORD=your_app_password
                </code>
                <p>Note: Use App Password, not regular password</p>
              </div>
            </div>

            {/* Resend */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Resend (Recommended)</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Modern email API with high delivery rates:</p>
                <code className="block bg-gray-100 p-2 rounded text-xs">
                  RESEND_API_KEY=re_your_api_key<br/>
                  RESEND_FROM=noreply@yourdomain.com
                </code>
                <p>Sign up at resend.com for API key</p>
              </div>
            </div>

            {/* Outlook */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Outlook/Hotmail</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Microsoft email service:</p>
                <code className="block bg-gray-100 p-2 rounded text-xs">
                  OUTLOOK_USER=your@outlook.com<br/>
                  OUTLOOK_PASSWORD=your_password
                </code>
                <p>Uses standard Outlook SMTP</p>
              </div>
            </div>

            {/* Mailgun */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Mailgun</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Enterprise email service:</p>
                <code className="block bg-gray-100 p-2 rounded text-xs">
                  MAILGUN_API_KEY=your_api_key<br/>
                  MAILGUN_DOMAIN=mg.yourdomain.com
                </code>
                <p>Requires domain verification</p>
              </div>
            </div>

            {/* Custom SMTP */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Custom SMTP</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Any SMTP provider:</p>
                <code className="block bg-gray-100 p-2 rounded text-xs">
                  SMTP_HOST=smtp.yourprovider.com<br/>
                  SMTP_PORT=587<br/>
                  SMTP_USER=your@email.com<br/>
                  SMTP_PASSWORD=your_password<br/>
                  SMTP_SECURE=true
                </code>
              </div>
            </div>

            {/* SendGrid Fallback */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">SendGrid (Fallback)</h4>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Used as backup when others fail:</p>
                <code className="block bg-gray-100 p-2 rounded text-xs">
                  SENDGRID_API_KEY=SG.your_api_key
                </code>
                <p>Always tried last as fallback option</p>
              </div>
            </div>

          </div>

          <Alert className="mt-4">
            <Info className="h-4 w-4" />
            <AlertTitle>Email Service Priority</AlertTitle>
            <AlertDescription>
              The system automatically tries email services in this order: Resend → Gmail → Outlook → Mailgun → Custom SMTP → SendGrid.
              Only services with proper environment variables configured will be used.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}