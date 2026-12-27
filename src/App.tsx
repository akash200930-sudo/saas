import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import { Loader2, AlertCircle } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './components/LandingPage';
import { AuthPage } from './components/AuthPage';
import { OnboardingPage } from './components/OnboardingPage';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/views/DashboardView';
import { ClientsView } from './components/views/ClientsView';
import { InvoicesView } from './components/views/InvoicesView';
import { UploadView } from './components/views/UploadView';
import { InvoiceReviewView } from './components/views/InvoiceReviewView';
import { ReportsView } from './components/views/ReportsView';
import { BillingView } from './components/views/BillingView';
import { SettingsView } from './components/views/SettingsView';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { BrandMark } from './components/ui/BrandMark';
import type { AppRoute, Invoice } from './lib/types';

const ROUTE_META: Record<AppRoute, { title: string; subtitle: string }> = {
  landing: { title: 'BillFlow AI', subtitle: '' },
  auth: { title: 'Sign in', subtitle: '' },
  onboarding: { title: 'Setup', subtitle: '' },
  dashboard: { title: 'Dashboard', subtitle: 'Overview of invoices, pending reviews, and client activity' },
  clients: { title: 'Clients', subtitle: 'Manage client GSTIN profiles and invoice history' },
  invoices: { title: 'Invoices', subtitle: 'Search, filter, approve, and export processed bills' },
  upload: { title: 'Upload documents', subtitle: 'Drag and drop PDF, JPG, JPEG, or PNG GST invoices' },
  review: { title: 'AI invoice review', subtitle: 'Verify extracted fields side-by-side before approval' },
  reports: { title: 'Reports', subtitle: 'Monthly, client-wise, status, and GST tax summaries' },
  billing: { title: 'Pricing & billing', subtitle: 'INR plans, checkout preview, and subscription history' },
  checkout: { title: 'Checkout', subtitle: 'Complete your billing request' },
  settings: { title: 'Settings', subtitle: 'Profile, organization GST details, team, and security' },
};

function AppRouter() {
  const { firebaseUser, profile, organization, authReady, workspaceError, isOffline } = useAuth();
  const [route, setRoute] = useState<AppRoute>('landing');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');
  const [activeInvoice, setActiveInvoice] = useState<Invoice | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Automatically route authenticated users past the Auth page
  useEffect(() => {
    if (!authReady) return;
    if (firebaseUser) {
      if (route === 'auth') {
        if (profile && !profile.onboardingCompleted) {
          setRoute('onboarding');
        } else if (profile?.onboardingCompleted && organization) {
          setRoute('dashboard');
        } else if (profile?.onboardingCompleted && !organization) {
          setRoute('onboarding');
        }
      }
    } else if (route !== 'landing' && route !== 'auth') {
      setRoute('landing');
    }
  }, [authReady, firebaseUser, profile, organization, route]);

  const handleOpenInvoice = useCallback((invoice: Invoice) => {
    setActiveInvoice(invoice);
    setRoute('review');
  }, []);

  const handleGetStarted = useCallback((mode: 'signin' | 'signup' = 'signup') => {
    setAuthMode(mode);
    setRoute('auth');
  }, []);

  const handleEnterApp = useCallback(() => {
    if (!firebaseUser) {
      setRoute('auth');
      return;
    }
    if (!profile?.onboardingCompleted || !organization) {
      setRoute('onboarding');
      return;
    }
    setRoute('dashboard');
  }, [firebaseUser, profile, organization]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f8f9fc] bg-grid-faint flex flex-col items-center justify-center gap-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
          className="flex items-center gap-2.5"
        >
          <BrandMark />
        </motion.div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
          <span>Loading workspace…</span>
        </div>
      </div>
    );
  }

  let screen: React.ReactNode;

  if (route === 'landing') {
    screen = (
      <LandingPage
        isAuthenticated={Boolean(firebaseUser)}
        onGetStarted={(mode) => handleGetStarted(mode)}
        onEnterApp={handleEnterApp}
      />
    );
  } else if (route === 'auth') {
    screen = (
      <AuthPage
        initialMode={authMode}
        onBackToLanding={() => setRoute('landing')}
      />
    );
  } else if (route === 'onboarding' || !organization) {
    screen = <OnboardingPage onComplete={() => setRoute('dashboard')} />;
  } else {
    const meta = ROUTE_META[route];
    screen = (
      <AppShell
        route={route}
        onNavigate={(next) => {
          setRoute(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onBackToLanding={() => setRoute('landing')}
        title={route === 'review' && activeInvoice ? activeInvoice.invoiceNumber || activeInvoice.fileName : meta.title}
        subtitle={meta.subtitle}
      >
        {isOffline && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Unable to reach Firestore right now. Check your network connection or Firebase settings.
          </div>
        )}
        {workspaceError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="break-words">{workspaceError}</span>
          </div>
        )}

        {route === 'dashboard' && (
          <DashboardView
            onNavigate={setRoute}
            onOpenInvoice={handleOpenInvoice}
            notify={notify}
          />
        )}
        {route === 'clients' && (
          <ClientsView onOpenInvoice={handleOpenInvoice} notify={notify} />
        )}
        {route === 'invoices' && (
          <InvoicesView
            onOpenInvoice={handleOpenInvoice}
            onNavigate={setRoute}
            notify={notify}
          />
        )}
        {route === 'upload' && (
          <UploadView onOpenInvoice={handleOpenInvoice} notify={notify} />
        )}
        {route === 'review' && activeInvoice && (
          <InvoiceReviewView
            invoice={activeInvoice}
            onBack={() => setRoute('invoices')}
            onUpdated={(updated) => setActiveInvoice(updated)}
            notify={notify}
          />
        )}
        {route === 'review' && !activeInvoice && (
          <InvoicesView
            onOpenInvoice={handleOpenInvoice}
            onNavigate={setRoute}
            notify={notify}
          />
        )}
        {route === 'reports' && <ReportsView notify={notify} />}
        {(route === 'billing' || route === 'checkout') && <BillingView notify={notify} />}
        {route === 'settings' && <SettingsView notify={notify} />}
      </AppShell>
    );
  }

  return (
    <>
      {screen}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
