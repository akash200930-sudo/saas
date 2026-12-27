import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import {
  fetchUserProfile,
  upsertUserProfile,
  fetchOrganization,
  fetchClients,
  fetchInvoices,
  fetchOrgMembers,
  fetchSubscriptions,
} from '../lib/workspaceService';
import type {
  Client,
  Invoice,
  Organization,
  OrganizationMember,
  SubscriptionRecord,
  UserProfile,
} from '../lib/types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  organization: Organization | null;
  members: OrganizationMember[];
  clients: Client[];
  invoices: Invoice[];
  subscriptions: SubscriptionRecord[];
  authReady: boolean;
  workspaceLoading: boolean;
  workspaceError: string | null;
  isOffline: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshWorkspace: (explicitOrgId?: string) => Promise<void>;
  setOrganizationLocal: (org: Organization) => void;
  setProfileLocal: (profile: UserProfile) => void;
  setClientsLocal: React.Dispatch<React.SetStateAction<Client[]>>;
  setInvoicesLocal: React.Dispatch<React.SetStateAction<Invoice[]>>;
  setMembersLocal: React.Dispatch<React.SetStateAction<OrganizationMember[]>>;
  setSubscriptionsLocal: React.Dispatch<React.SetStateAction<SubscriptionRecord[]>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const loadWorkspaceData = useCallback(async (orgId: string) => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const [orgData, clientList, invoiceList, memberList, subList] = await Promise.all([
        fetchOrganization(orgId),
        fetchClients(orgId),
        fetchInvoices(orgId),
        fetchOrgMembers(orgId),
        fetchSubscriptions(orgId),
      ]);
      setOrganization(orgData);
      setClients(clientList);
      setInvoices(invoiceList);
      setMembers(memberList);
      setSubscriptions(subList);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load workspace records.';
      setWorkspaceError(msg);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  const refreshWorkspace = useCallback(
    async (explicitOrgId?: string) => {
      if (!firebaseUser) return;
      const latestProfile = await fetchUserProfile(firebaseUser.uid);
      if (latestProfile) setProfile(latestProfile);
      const targetOrgId = explicitOrgId ?? latestProfile?.organizationId ?? organization?.id;
      if (targetOrgId) {
        await loadWorkspaceData(targetOrgId);
      }
    },
    [firebaseUser, organization?.id, loadWorkspaceData],
  );

  useEffect(() => {
    testFirestoreConnection().then((ok) => {
      if (!ok) setIsOffline(true);
    });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setOrganization(null);
        setMembers([]);
        setClients([]);
        setInvoices([]);
        setSubscriptions([]);
        setWorkspaceError(null);
        setAuthReady(true);
        return;
      }

      try {
        const userProf = await upsertUserProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          photoURL: user.photoURL,
        });
        setProfile(userProf);
        if (userProf.organizationId) {
          await loadWorkspaceData(userProf.organizationId);
        }
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : 'Failed to initialize account profile.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [loadWorkspaceData]);

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUpWithEmail = async (email: string, password: string, displayName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Non-fatal in preview environments
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        organization,
        members,
        clients,
        invoices,
        subscriptions,
        authReady,
        workspaceLoading,
        workspaceError,
        isOffline,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        signOut,
        refreshWorkspace,
        setOrganizationLocal: setOrganization,
        setProfileLocal: setProfile,
        setClientsLocal: setClients,
        setInvoicesLocal: setInvoices,
        setMembersLocal: setMembers,
        setSubscriptionsLocal: setSubscriptions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
