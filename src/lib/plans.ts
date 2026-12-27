import type { BillingCycle, PlanId } from './types';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  audience: string;
  monthlyPriceInr: number;
  annualPriceInr: number; // Per month equivalent when billed annually (20% discount)
  invoiceLimit: number;
  invoiceLimitLabel: string;
  clientLimit: number;
  clientLimitLabel: string;
  teamSeats: string;
  features: string[];
  highlighted?: boolean;
}

export const PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'For evaluating extraction accuracy',
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    invoiceLimit: 10,
    invoiceLimitLabel: '10 lifetime credits',
    clientLimit: 2,
    clientLimitLabel: 'Up to 2 clients',
    teamSeats: '1 seat',
    features: [
      '10 lifetime AI invoice credits',
      'PDF, JPG, JPEG & PNG support',
      'Two-column GST review workspace',
      'CSV export for reviewed bills',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For independent bookkeepers & SMBs',
    monthlyPriceInr: 499,
    annualPriceInr: 399,
    invoiceLimit: 100,
    invoiceLimitLabel: '100 invoices / month',
    clientLimit: 3,
    clientLimitLabel: '3 active clients',
    teamSeats: '2 seats',
    features: [
      '100 monthly invoice credits',
      'Up to 3 business clients',
      'HSN/SAC & GSTIN validation flags',
      'Duplicate invoice detection',
      'Excel (.xlsx) & CSV exports',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    audience: 'For growing accounting practices',
    monthlyPriceInr: 1499,
    annualPriceInr: 1199,
    invoiceLimit: 500,
    invoiceLimitLabel: '500 invoices / month',
    clientLimit: 25,
    clientLimitLabel: '25 active clients',
    teamSeats: '8 seats',
    highlighted: true,
    features: [
      '500 monthly invoice credits',
      'Up to 25 business clients',
      'Client-wise GST summary reports',
      'Batch upload & bulk review actions',
      'Role-based team access controls',
      'Priority extraction queue',
    ],
  },
  {
    id: 'firm',
    name: 'Firm',
    audience: 'For multi-partner CA firms',
    monthlyPriceInr: 2999,
    annualPriceInr: 2399,
    invoiceLimit: 1500,
    invoiceLimitLabel: '1,500 invoices / month',
    clientLimit: 9999,
    clientLimitLabel: 'Unlimited clients',
    teamSeats: 'Unlimited seats',
    features: [
      '1,500 monthly invoice credits',
      'Unlimited client directories',
      'Multi-partner organization governance',
      'Full GST audit-ready export packs',
      'Dedicated onboarding support',
    ],
  },
];

export function getPlanById(planId: PlanId): PlanDefinition {
  return PLANS.find((p) => p.id === planId) ?? PLANS[0];
}

export function getPlanDisplayPrice(plan: PlanDefinition, cycle: BillingCycle): number {
  return cycle === 'annual' ? plan.annualPriceInr : plan.monthlyPriceInr;
}

export function getPlanAnnualTotal(plan: PlanDefinition): number {
  return plan.annualPriceInr * 12;
}

export function formatInr(amount: number | null | undefined, decimals = 0): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatCompactDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return value;
  }
  if (value instanceof Date) {
    return value.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return '—';
}

export const INDIAN_STATES = [
  'Andhra Pradesh (37)',
  'Assam (18)',
  'Bihar (10)',
  'Delhi (07)',
  'Goa (30)',
  'Gujarat (24)',
  'Haryana (06)',
  'Karnataka (29)',
  'Kerala (32)',
  'Madhya Pradesh (23)',
  'Maharashtra (27)',
  'Odisha (21)',
  'Punjab (03)',
  'Rajasthan (08)',
  'Tamil Nadu (33)',
  'Telangana (36)',
  'Uttar Pradesh (09)',
  'West Bengal (19)',
];

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
