import WorkbenchPage from "@/components/WorkbenchPage";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Zap, Crown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

interface Plan {
  id: string;
  name: string;
  description: string;
  priceMonthly: number;
  features: string[];
  isActive: boolean;
}

export default function PricingPage() {
  const [loading, setLoading] = useState<string | null>(null);
  
  const { data: plansData, isLoading } = useQuery({
    queryKey: ['/api/payments/plans'],
  });

  const handleSubscribe = async (planId: string) => {
    setLoading(planId);
    try {
      const response = await fetch('/api/payments/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ planId }),
        credentials: 'include'
      });

      if (response.ok) {
        const { url } = await response.json();
        window.location.href = url;
      } else {
        const error = await response.json();
        if (response.status === 401) {
          // Redirect to login
          window.location.href = '/auth';
        } else {
          alert(error.message || 'Failed to create checkout session');
        }
      }
    } catch (error) {
      console.error('Subscription error:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  const formatPrice = (priceInCents: number) => {
    return (priceInCents / 100).toFixed(2);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading pricing plans...</p>
        </div>
      </div>
    );
  }

  const plans: Plan[] = (plansData as any)?.plans || [];

  return (
    <WorkbenchPage
      section="Platform access"
      title="Plans & pricing"
      description="Track research keywords and receive AI-matched award alerts by email."
    >
      <div className={`mx-auto grid gap-6 ${plans.length === 1 ? 'max-w-lg' : 'max-w-4xl md:grid-cols-2'}`}>
        {!plans.length && <p className="rounded-xl border bg-white p-6 md:col-span-2">Plans are currently unavailable. Please try again later.</p>}
          {plans.map((plan) => {
            const isYearly = plan.id === 'yearly';
            const monthlyPrice = formatPrice(plan.priceMonthly);
            const yearlyDiscount = isYearly ? (plan.priceMonthly * 12) - (plan.priceMonthly * 10) : 0;
            
            return (
              <Card 
                key={plan.id} 
                className={`relative flex flex-col ${isYearly ? 'border-primary border-2' : ''}`}
                data-testid={`card-plan-${plan.id}`}
              >
                {isYearly && (
                  <Badge 
                    className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-primary"
                    data-testid="badge-popular"
                  >
                    <Crown className="w-3 h-3 mr-1" />
                    Most Popular
                  </Badge>
                )}
                
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl">
                    {isYearly ? <Crown className="w-6 h-6 mx-auto mb-2 text-primary" /> : <Zap className="w-6 h-6 mx-auto mb-2 text-primary" />}
                    {plan.name}
                  </CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4">
                    <span className="wb-mono text-3xl font-medium tracking-tight text-gray-900 dark:text-white">
                      ${monthlyPrice}
                    </span>
                    <span className="text-gray-600 dark:text-gray-300">
                      /{isYearly ? 'year' : 'month'}
                    </span>
                    {isYearly && (
                      <div className="text-sm text-teal-600 font-medium mt-1">
                        Save ${formatPrice(yearlyDiscount)} per year
                      </div>
                    )}
                  </div>
                </CardHeader>
                
                <CardContent className="flex flex-1 flex-col">
                  <div className="mb-6">
                    <div className="bg-secondary border border-[#d1e3e0] rounded-lg p-3 mb-4">
                      <p className="text-primary text-sm font-medium text-center">
                        30-day free trial included
                      </p>
                    </div>
                  </div>
                  
                  <ul className="space-y-3 mb-6 flex-1">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-center text-sm" data-testid={`feature-${plan.id}-${index}`}>
                        <Check className="w-4 h-4 text-teal-500 mr-3 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  
                  <Button
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={loading === plan.id}
                    className="w-full"
                    data-testid={`button-subscribe-${plan.id}`}
                  >
                    {loading === plan.id ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Processing...
                      </div>
                    ) : (
                      `Start Free Trial`
                    )}
                  </Button>
                  
                  <p className="text-xs text-center text-gray-500 mt-3">
                    Cancel anytime during trial • No commitment
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
        
      <Link href="/" data-testid="link-dashboard" className="wb-focus mx-auto mt-6 block w-fit text-sm text-primary hover:underline">← Back to dashboard</Link>
    </WorkbenchPage>
  );
}
