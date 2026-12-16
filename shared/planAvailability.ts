type PlanPricing = { id: string; isActive: boolean | null; priceMonthly: number };

export function planAvailability(plan: PlanPricing | null | undefined) {
  if (!plan || plan.isActive !== true) return 'inactive';
  // Only an explicitly named free tier can be free. Zero is not a paid price.
  if (plan.id === 'free' && plan.priceMonthly === 0) return 'free';
  if (typeof plan.id !== 'string' || !plan.id.trim() || plan.id === 'free' ||
      !Number.isSafeInteger(plan.priceMonthly) || plan.priceMonthly <= 0) {
    return 'unconfigured';
  }
  return 'paid';
}

export function isDisplayablePlan(plan: PlanPricing) {
  const status = planAvailability(plan);
  return status === 'paid' || status === 'free';
}
