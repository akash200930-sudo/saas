import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  limit,
  serverTimestamp,
  orderBy,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  BillingCycle,
  Client,
  FirmType,
  Invoice,
  Organization,
  OrganizationMember,
  PlanId,
  SubscriptionRecord,
  UserProfile,
  UserRole,
} from './types';
import { SAMPLE_CLIENTS, SAMPLE_INVOICES } from './demoData';

function cleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(val: string | null | undefined, max: number): string | null {
  if (val === null || val === undefined) return null;
  const trimmed = String(val).trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function safeNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  try {
    const existing = await getDoc(doc(db, 'users', params.uid));
    if (existing.exists()) {
      return existing.data() as UserProfile;
    }
    const payload = {
      uid: params.uid,
      email: params.email.slice(0, 200),
      displayName: (params.displayName || params.email.split('@')[0] || 'User').slice(0, 120),
      phone: null,
      photoURL: clampStr(params.photoURL, 500),
      jobTitle: null,
      organizationId: null,
      role: 'owner' as UserRole,
      onboardingCompleted: false,
      emailAlerts: true,
      weeklyDigest: true,
      issueAlerts: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', params.uid), payload);
    const created = await getDoc(doc(db, 'users', params.uid));
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'displayName' | 'phone' | 'jobTitle' | 'emailAlerts' | 'weeklyDigest' | 'issueAlerts' | 'organizationId' | 'onboardingCompleted' | 'role'
    >
  >,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName !== undefined) sanitized.displayName = updates.displayName.trim().slice(0, 120) || 'User';
    if (updates.phone !== undefined) sanitized.phone = clampStr(updates.phone, 32);
    if (updates.jobTitle !== undefined) sanitized.jobTitle = clampStr(updates.jobTitle, 100);
    if (updates.organizationId !== undefined) sanitized.organizationId = updates.organizationId;
    if (updates.role !== undefined) sanitized.role = updates.role;
    if (updates.onboardingCompleted !== undefined) sanitized.onboardingCompleted = updates.onboardingCompleted;
    if (updates.emailAlerts !== undefined) sanitized.emailAlerts = updates.emailAlerts;
    if (updates.weeklyDigest !== undefined) sanitized.weeklyDigest = updates.weeklyDigest;
    if (updates.issueAlerts !== undefined) sanitized.issueAlerts = updates.issueAlerts;
    await updateDoc(doc(db, 'users', uid), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrganizationWithOwner(params: {
  uid: string;
  email: string;
  displayName: string;
  orgName: string;
  firmType: FirmType;
  gstin?: string;
  pan?: string;
  city?: string;
  state?: string;
  phone?: string;
  financialYear?: string;
}): Promise<Organization> {
  const orgId = cleanId('org');
  const orgRef = doc(db, 'organizations', orgId);
  try {
    // 1. Create organization doc first so subsequent member rule sees ownerId
    await setDoc(orgRef, {
      id: orgId,
      name: params.orgName.trim().slice(0, 150),
      ownerId: params.uid,
      firmType: params.firmType,
      gstin: clampStr(params.gstin?.toUpperCase(), 20),
      pan: clampStr(params.pan?.toUpperCase(), 15),
      email: clampStr(params.email, 200),
      phone: clampStr(params.phone, 32),
      address: null,
      city: clampStr(params.city, 100),
      state: clampStr(params.state, 100),
      pincode: null,
      financialYear: clampStr(params.financialYear || 'FY 2026-27', 20),
      planId: 'free' as PlanId,
      billingCycle: 'monthly' as BillingCycle,
      invoiceCreditsUsed: 0,
      invoiceCreditsLimit: 10,
      clientLimit: 2,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Create owner membership record
    await setDoc(doc(db, 'organizations', orgId, 'members', params.uid), {
      uid: params.uid,
      email: params.email.slice(0, 200),
      displayName: (params.displayName || params.email.split('@')[0]).slice(0, 120),
      role: 'owner',
      status: 'active',
      addedBy: params.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 3. Record initial Free plan entry in subscriptions
    const subId = cleanId('sub');
    await setDoc(doc(db, 'organizations', orgId, 'subscriptions', subId), {
      id: subId,
      orgId,
      planId: 'free',
      billingCycle: 'monthly',
      amountInr: 0,
      paymentMethod: 'none',
      status: 'active_free',
      billingName: params.orgName.trim().slice(0, 160),
      billingGstin: clampStr(params.gstin?.toUpperCase(), 25),
      billingEmail: clampStr(params.email, 200),
      note: 'Free tier initialized with 10 lifetime invoice credits.',
      createdBy: params.uid,
      createdAt: serverTimestamp(),
    });

    // 4. Link user profile to organization & mark onboarding complete
    await updateDoc(doc(db, 'users', params.uid), {
      organizationId: orgId,
      role: 'owner',
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    });

    const snap = await getDoc(orgRef);
    return snap.data() as Organization;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `organizations/${orgId}`);
  }
}

export async function fetchOrganization(orgId: string): Promise<Organization | null> {
  try {
    const snap = await getDoc(doc(db, 'organizations', orgId));
    return snap.exists() ? (snap.data() as Organization) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `organizations/${orgId}`);
  }
}

export async function updateOrganization(
  orgId: string,
  updates: Partial<
    Pick<
      Organization,
      'name' | 'firmType' | 'gstin' | 'pan' | 'email' | 'phone' | 'address' | 'city' | 'state' | 'pincode' | 'financialYear' | 'billingCycle'
    >
  >,
): Promise<void> {
  const path = `organizations/${orgId}`;
  try {
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) sanitized.name = updates.name.trim().slice(0, 150);
    if (updates.firmType !== undefined) sanitized.firmType = updates.firmType;
    if (updates.gstin !== undefined) sanitized.gstin = clampStr(updates.gstin?.toUpperCase(), 20);
    if (updates.pan !== undefined) sanitized.pan = clampStr(updates.pan?.toUpperCase(), 15);
    if (updates.email !== undefined) sanitized.email = clampStr(updates.email, 200);
    if (updates.phone !== undefined) sanitized.phone = clampStr(updates.phone, 32);
    if (updates.address !== undefined) sanitized.address = clampStr(updates.address, 300);
    if (updates.city !== undefined) sanitized.city = clampStr(updates.city, 100);
    if (updates.state !== undefined) sanitized.state = clampStr(updates.state, 100);
    if (updates.pincode !== undefined) sanitized.pincode = clampStr(updates.pincode, 12);
    if (updates.financialYear !== undefined) sanitized.financialYear = clampStr(updates.financialYear, 20);
    if (updates.billingCycle !== undefined) sanitized.billingCycle = updates.billingCycle;
    await updateDoc(doc(db, 'organizations', orgId), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOrgMembers(orgId: string): Promise<OrganizationMember[]> {
  const path = `organizations/${orgId}/members`;
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrganizationMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function inviteOrgMember(params: {
  orgId: string;
  addedBy: string;
  email: string;
  displayName: string;
  role: 'admin' | 'member';
}): Promise<OrganizationMember> {
  const memberId = cleanId('inv');
  const path = `organizations/${params.orgId}/members`;
  try {
    const data = {
      uid: memberId,
      email: params.email.trim().slice(0, 200),
      displayName: params.displayName.trim().slice(0, 120) || params.email.split('@')[0],
      role: params.role,
      status: 'invited' as const,
      addedBy: params.addedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, path, memberId), data);
    const snap = await getDoc(doc(db, path, memberId));
    return snap.data() as OrganizationMember;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${memberId}`);
  }
}

export async function removeOrgMember(orgId: string, memberId: string): Promise<void> {
  const path = `organizations/${orgId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------
export async function fetchClients(orgId: string): Promise<Client[]> {
  const path = `organizations/${orgId}/clients`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Client);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createClient(
  orgId: string,
  uid: string,
  input: Omit<Client, 'id' | 'orgId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
): Promise<Client> {
  const id = cleanId('cli');
  const path = `organizations/${orgId}/clients/${id}`;
  try {
    await setDoc(doc(db, path), {
      id,
      orgId,
      name: input.name.trim().slice(0, 160),
      gstin: clampStr(input.gstin?.toUpperCase(), 20),
      pan: clampStr(input.pan?.toUpperCase(), 15),
      businessType: clampStr(input.businessType, 80),
      contactName: clampStr(input.contactName, 120),
      email: clampStr(input.email, 200),
      phone: clampStr(input.phone, 32),
      address: clampStr(input.address, 300),
      state: clampStr(input.state, 80),
      notes: clampStr(input.notes, 600),
      status: input.status || 'active',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, path));
    return snap.data() as Client;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClientRecord(
  orgId: string,
  clientId: string,
  input: Partial<Omit<Client, 'id' | 'orgId' | 'createdBy' | 'createdAt' | 'updatedAt'>>,
): Promise<void> {
  const path = `organizations/${orgId}/clients/${clientId}`;
  try {
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (input.name !== undefined) sanitized.name = input.name.trim().slice(0, 160);
    if (input.gstin !== undefined) sanitized.gstin = clampStr(input.gstin?.toUpperCase(), 20);
    if (input.pan !== undefined) sanitized.pan = clampStr(input.pan?.toUpperCase(), 15);
    if (input.businessType !== undefined) sanitized.businessType = clampStr(input.businessType, 80);
    if (input.contactName !== undefined) sanitized.contactName = clampStr(input.contactName, 120);
    if (input.email !== undefined) sanitized.email = clampStr(input.email, 200);
    if (input.phone !== undefined) sanitized.phone = clampStr(input.phone, 32);
    if (input.address !== undefined) sanitized.address = clampStr(input.address, 300);
    if (input.state !== undefined) sanitized.state = clampStr(input.state, 80);
    if (input.notes !== undefined) sanitized.notes = clampStr(input.notes, 600);
    if (input.status !== undefined) sanitized.status = input.status;
    await updateDoc(doc(db, path), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClientRecord(orgId: string, clientId: string): Promise<void> {
  const path = `organizations/${orgId}/clients/${clientId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Invoices
// ---------------------------------------------------------------------------
export async function fetchInvoices(orgId: string): Promise<Invoice[]> {
  const path = `organizations/${orgId}/invoices`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Invoice);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createInvoiceRecord(
  orgId: string,
  uid: string,
  input: Omit<Invoice, 'id' | 'orgId' | 'uploadedBy' | 'createdAt' | 'updatedAt' | 'previewUrl'>,
  incrementCredit = false,
): Promise<Invoice> {
  const id = cleanId('inv');
  const path = `organizations/${orgId}/invoices/${id}`;
  try {
    const sanitizedItems = (input.lineItems ?? []).slice(0, 30).map((item) => ({
      description: clampStr(item.description, 240),
      hsnSac: clampStr(item.hsnSac, 32),
      quantity: safeNum(item.quantity),
      rate: safeNum(item.rate),
      taxRate: safeNum(item.taxRate),
      amount: safeNum(item.amount),
    }));

    const sanitizedWarnings = (input.warnings ?? [])
      .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
      .slice(0, 15)
      .map((w) => w.slice(0, 240));

    const docPayload = {
      id,
      orgId,
      clientId: clampStr(input.clientId, 128),
      clientName: clampStr(input.clientName, 160),
      fileName: (input.fileName || 'invoice.pdf').slice(0, 200),
      mimeType: clampStr(input.mimeType, 80),
      fileSize: safeNum(input.fileSize),
      extractionSource: input.extractionSource,
      status: input.status,
      invoiceNumber: clampStr(input.invoiceNumber, 100),
      invoiceDate: clampStr(input.invoiceDate, 40),
      supplierName: clampStr(input.supplierName, 200),
      supplierGstin: clampStr(input.supplierGstin?.toUpperCase(), 25),
      supplierAddress: clampStr(input.supplierAddress, 350),
      buyerName: clampStr(input.buyerName, 200),
      buyerGstin: clampStr(input.buyerGstin?.toUpperCase(), 25),
      buyerAddress: clampStr(input.buyerAddress, 350),
      placeOfSupply: clampStr(input.placeOfSupply, 100),
      taxableAmount: safeNum(input.taxableAmount),
      cgst: safeNum(input.cgst),
      sgst: safeNum(input.sgst),
      igst: safeNum(input.igst),
      totalAmount: safeNum(input.totalAmount),
      hsnSac: clampStr(input.hsnSac, 80),
      lineItems: sanitizedItems,
      confidenceScore: safeNum(input.confidenceScore),
      fieldConfidence: input.fieldConfidence ?? {},
      warnings: sanitizedWarnings,
      isDuplicateWarning: Boolean(input.isDuplicateWarning),
      reviewNotes: clampStr(input.reviewNotes, 800),
      uploadedBy: uid,
      reviewedBy: clampStr(input.reviewedBy, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, path), docPayload);
    if (incrementCredit) {
      await updateDoc(doc(db, 'organizations', orgId), {
        invoiceCreditsUsed: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    const snap = await getDoc(doc(db, path));
    return snap.data() as Invoice;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInvoiceRecord(
  orgId: string,
  invoiceId: string,
  updates: Partial<
    Omit<Invoice, 'id' | 'orgId' | 'fileName' | 'mimeType' | 'fileSize' | 'extractionSource' | 'uploadedBy' | 'createdAt' | 'updatedAt' | 'previewUrl'>
  >,
): Promise<void> {
  const path = `organizations/${orgId}/invoices/${invoiceId}`;
  try {
    const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.clientId !== undefined) sanitized.clientId = clampStr(updates.clientId, 128);
    if (updates.clientName !== undefined) sanitized.clientName = clampStr(updates.clientName, 160);
    if (updates.status !== undefined) sanitized.status = updates.status;
    if (updates.invoiceNumber !== undefined) sanitized.invoiceNumber = clampStr(updates.invoiceNumber, 100);
    if (updates.invoiceDate !== undefined) sanitized.invoiceDate = clampStr(updates.invoiceDate, 40);
    if (updates.supplierName !== undefined) sanitized.supplierName = clampStr(updates.supplierName, 200);
    if (updates.supplierGstin !== undefined) sanitized.supplierGstin = clampStr(updates.supplierGstin?.toUpperCase(), 25);
    if (updates.supplierAddress !== undefined) sanitized.supplierAddress = clampStr(updates.supplierAddress, 350);
    if (updates.buyerName !== undefined) sanitized.buyerName = clampStr(updates.buyerName, 200);
    if (updates.buyerGstin !== undefined) sanitized.buyerGstin = clampStr(updates.buyerGstin?.toUpperCase(), 25);
    if (updates.buyerAddress !== undefined) sanitized.buyerAddress = clampStr(updates.buyerAddress, 350);
    if (updates.placeOfSupply !== undefined) sanitized.placeOfSupply = clampStr(updates.placeOfSupply, 100);
    if (updates.taxableAmount !== undefined) sanitized.taxableAmount = safeNum(updates.taxableAmount);
    if (updates.cgst !== undefined) sanitized.cgst = safeNum(updates.cgst);
    if (updates.sgst !== undefined) sanitized.sgst = safeNum(updates.sgst);
    if (updates.igst !== undefined) sanitized.igst = safeNum(updates.igst);
    if (updates.totalAmount !== undefined) sanitized.totalAmount = safeNum(updates.totalAmount);
    if (updates.hsnSac !== undefined) sanitized.hsnSac = clampStr(updates.hsnSac, 80);
    if (updates.lineItems !== undefined) {
      sanitized.lineItems = updates.lineItems.slice(0, 30).map((item) => ({
        description: clampStr(item.description, 240),
        hsnSac: clampStr(item.hsnSac, 32),
        quantity: safeNum(item.quantity),
        rate: safeNum(item.rate),
        taxRate: safeNum(item.taxRate),
        amount: safeNum(item.amount),
      }));
    }
    if (updates.confidenceScore !== undefined) sanitized.confidenceScore = safeNum(updates.confidenceScore);
    if (updates.fieldConfidence !== undefined) sanitized.fieldConfidence = updates.fieldConfidence;
    if (updates.warnings !== undefined) {
      sanitized.warnings = updates.warnings
        .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
        .slice(0, 15)
        .map((w) => w.slice(0, 240));
    }
    if (updates.isDuplicateWarning !== undefined) sanitized.isDuplicateWarning = Boolean(updates.isDuplicateWarning);
    if (updates.reviewNotes !== undefined) sanitized.reviewNotes = clampStr(updates.reviewNotes, 800);
    if (updates.reviewedBy !== undefined) sanitized.reviewedBy = clampStr(updates.reviewedBy, 128);
    await updateDoc(doc(db, path), sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInvoiceRecord(orgId: string, invoiceId: string): Promise<void> {
  const path = `organizations/${orgId}/invoices/${invoiceId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Subscriptions (audit log — never fakes paid confirmation)
// ---------------------------------------------------------------------------
export async function fetchSubscriptions(orgId: string): Promise<SubscriptionRecord[]> {
  const path = `organizations/${orgId}/subscriptions`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SubscriptionRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordSubscriptionEvent(
  orgId: string,
  uid: string,
  input: Omit<SubscriptionRecord, 'id' | 'orgId' | 'createdBy' | 'createdAt'>,
): Promise<SubscriptionRecord> {
  const id = cleanId('sub');
  const path = `organizations/${orgId}/subscriptions/${id}`;
  try {
    await setDoc(doc(db, path), {
      id,
      orgId,
      planId: input.planId,
      billingCycle: input.billingCycle,
      amountInr: Number(input.amountInr) || 0,
      paymentMethod: clampStr(input.paymentMethod, 60),
      status: input.status,
      billingName: clampStr(input.billingName, 160),
      billingGstin: clampStr(input.billingGstin?.toUpperCase(), 25),
      billingEmail: clampStr(input.billingEmail, 200),
      note: clampStr(input.note, 400),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, path));
    return snap.data() as SubscriptionRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------------------------
// Explicit user-triggered sample data loader (clearly marked demo data)
// ---------------------------------------------------------------------------
export async function loadDemoSampleData(orgId: string, uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const c of SAMPLE_CLIENTS) {
      const ref = doc(db, 'organizations', orgId, 'clients', c.id);
      batch.set(ref, {
        ...c,
        orgId,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const inv of SAMPLE_INVOICES) {
      const ref = doc(db, 'organizations', orgId, 'invoices', inv.id);
      batch.set(ref, {
        ...inv,
        orgId,
        uploadedBy: uid,
        reviewedBy: inv.status === 'approved' ? uid : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `organizations/${orgId}/demo_seed`);
  }
}
