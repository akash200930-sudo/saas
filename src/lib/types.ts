import type { Timestamp } from 'firebase/firestore';

export type PlanId = 'free' | 'starter' | 'professional' | 'firm';
export type BillingCycle = 'monthly' | 'annual';
export type UserRole = 'owner' | 'admin' | 'member';
export type FirmType = 'ca_firm' | 'bookkeeper' | 'small_business' | 'enterprise_finance';
export type InvoiceStatus = 'pending_review' | 'approved' | 'rejected' | 'flagged';
export type ExtractionSource = 'gemini' | 'demo' | 'manual';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string | null;
  photoURL?: string | null;
  jobTitle?: string | null;
  organizationId?: string | null;
  role: UserRole;
  onboardingCompleted: boolean;
  emailAlerts?: boolean;
  weeklyDigest?: boolean;
  issueAlerts?: boolean;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Organization {
  id: string;
  name: string;
  ownerId: string;
  firmType?: FirmType;
  gstin?: string | null;
  pan?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  financialYear?: string | null;
  planId: PlanId;
  billingCycle: BillingCycle;
  invoiceCreditsUsed: number;
  invoiceCreditsLimit: number;
  clientLimit: number;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface OrganizationMember {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: 'active' | 'invited';
  addedBy: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface Client {
  id: string;
  orgId: string;
  name: string;
  gstin?: string | null;
  pan?: string | null;
  businessType?: string | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  state?: string | null;
  notes?: string | null;
  status: 'active' | 'inactive';
  createdBy: string;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
}

export interface InvoiceLineItem {
  description: string | null;
  hsnSac: string | null;
  quantity: number | null;
  rate: number | null;
  taxRate: number | null;
  amount: number | null;
}

export interface Invoice {
  id: string;
  orgId: string;
  clientId?: string | null;
  clientName?: string | null;
  fileName: string;
  mimeType?: string | null;
  fileSize?: number | null;
  extractionSource: ExtractionSource;
  status: InvoiceStatus;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  supplierName?: string | null;
  supplierGstin?: string | null;
  supplierAddress?: string | null;
  buyerName?: string | null;
  buyerGstin?: string | null;
  buyerAddress?: string | null;
  placeOfSupply?: string | null;
  taxableAmount?: number | null;
  cgst?: number | null;
  sgst?: number | null;
  igst?: number | null;
  totalAmount?: number | null;
  hsnSac?: string | null;
  lineItems?: InvoiceLineItem[];
  confidenceScore?: number | null;
  fieldConfidence?: Record<string, number>;
  warnings?: string[];
  isDuplicateWarning?: boolean;
  reviewNotes?: string | null;
  uploadedBy: string;
  reviewedBy?: string | null;
  createdAt?: Timestamp | Date | string;
  updatedAt?: Timestamp | Date | string;
  /** Session-only preview URL (never persisted to Firestore) */
  previewUrl?: string;
}

export interface SubscriptionRecord {
  id: string;
  orgId: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  amountInr: number;
  paymentMethod?: string | null;
  status: 'active_free' | 'pending_gateway' | 'cancelled' | 'failed_demo';
  billingName?: string | null;
  billingGstin?: string | null;
  billingEmail?: string | null;
  note?: string | null;
  createdBy: string;
  createdAt?: Timestamp | Date | string;
}

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'onboarding'
  | 'dashboard'
  | 'clients'
  | 'invoices'
  | 'upload'
  | 'review'
  | 'reports'
  | 'billing'
  | 'checkout'
  | 'settings';
