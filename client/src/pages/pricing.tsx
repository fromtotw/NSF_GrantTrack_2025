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
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading pricing plans...</p>
        </div>
      </div>
    );
  }

  const plans: Plan[] = (plansData as any)?.plans || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Choose Your Plan
          </h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-6">
            Start with a 30-day free trial, then choose the plan that works for you
          </p>
          <Link href="/">
            <Button variant="outline" data-testid="link-dashboard">
              ← Back to Dashboard
            </Button>
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {plans.map((plan) => {
            const isYearly = plan.id === 'yearly';
            const monthlyPrice = formatPrice(plan.priceMonthly);
            const yearlyDiscount = isYearly ? (plan.priceMonthly * 12) - (plan.priceMonthly * 10) : 0;
            
            return (
              <Card 
                key={plan.id} 
                className={`relative ${isYearly ? 'border-blue-500 border-2' : ''}`}
                data-testid={`card-plan-${plan.id}`}
              >
                {isYearly && (
                  <Badge 
                    className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-blue-500"
                    data-testid="badge-popular"
                  >
                    <Crown className="w-3 h-3 mr-1" />
                    Most Popular
                  </Badge>
                )}
                
                <CardHeader className="text-center">
                  <CardTitle className="text-2xl">
                    {isYearly ? <Crown className="w-6 h-6 mx-auto mb-2 text-blue-500" /> : <Zap className="w-6 h-6 mx-auto mb-2 text-orange-500" />}
                    {plan.name}
                  </CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="mt-4">
                    <span className="text-4xl font-bold text-gray-900 dark:text-white">
                      ${monthlyPrice}
                    </span>
                    <span className="text-gray-600 dark:text-gray-300">
                      /{isYearly ? 'year' : 'month'}
                    </span>
                    {isYearly && (
                      <div className="text-sm text-green-600 font-medium mt-1">
                        Save ${formatPrice(yearlyDiscount)} per year
                      </div>
                    )}
                  </div>
                </CardHeader>
                
                <CardContent>
                  <div className="mb-6">
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-3 mb-4">
                      <p className="text-green-800 dark:text-green-300 font-medium text-center">
                        🎉 30-day free trial included
                      </p>
                    </div>
                  </div>
                  
                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-center text-sm" data-testid={`feature-${plan.id}-${index}`}>
                        <Check className="w-4 h-4 text-green-500 mr-3 flex-shrink-0" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  
                  <Button
                    onClick={() => handleSubscribe(plan.id)}
                    disabled={loading === plan.id}
                    className={`w-full ${isYearly ? 'bg-blue-600 hover:bg-blue-700' : ''}`}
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
        
        <div className="text-center mt-12">
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Questions about pricing? 
          </p>
          <p className="text-sm text-gray-500">
            All plans include unlimited keyword tracking, AI analysis, and email notifications
          </p>
        </div>
      </div>
    </div>
  );
}