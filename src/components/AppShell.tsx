import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  FileText,
  UploadCloud,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import { BrandMark } from './ui/BrandMark';
import { EASE_APPLE } from './ui/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { getPlanById } from '../lib/plans';
import type { AppRoute } from '../lib/types';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onBackToLanding: () => void;
  title: string;
  subtitle?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AppRoute; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', Icon: Users },
  { id: 'invoices', label: 'Invoices', Icon: FileText },
  { id: 'upload', label: 'Upload', Icon: UploadCloud },
  { id: 'reports', label: 'Reports', Icon: BarChart3 },
  { id: 'billing', label: 'Billing', Icon: CreditCard },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  route,
  onNavigate,
  onBackToLanding,
  title,
  subtitle,
  headerAction,
  children,
}) => {
  const { profile, organization, invoices, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pendingCount = invoices.filter((i) => i.status === 'pending_review' || i.status === 'flagged').length;
  const activePlan = getPlanById(organization?.planId ?? 'free');
  const used = organization?.invoiceCreditsUsed ?? 0;
  const limit = organization?.invoiceCreditsLimit ?? 10;
  const usagePct = Math.min(100, Math.round((used / Math.max(limit, 1)) * 100));

  const renderSidebarContent = (layoutScope: string) => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/70 shrink-0">
        <BrandMark onClick={onBackToLanding} />
        <button
          type="button"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-4 border-b border-slate-100 shrink-0">
        <p className="text-xs font-semibold text-slate-900 truncate">
          {organization?.name || 'Organization'}
        </p>
        <p className="text-xs text-slate-500 truncate mt-0.5">
          {organization?.financialYear || 'FY 2026–27'} · {activePlan.name} plan
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 subtle-scroll" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive =
            route === id || (route === 'review' && id === 'invoices') || (route === 'checkout' && id === 'billing');
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                setSidebarOpen(false);
              }}
              className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                isActive ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/70'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={`sidebar-active-${layoutScope}`}
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 bg-indigo-50 border border-indigo-100 rounded-lg -z-10"
                />
              )}
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span className="truncate">{label}</span>
              </span>
              {id === 'invoices' && pendingCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Credit usage summary */}
      <div className="px-4 py-4 border-t border-slate-200/70 shrink-0 space-y-3">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-600 font-medium">Invoice credits</span>
            <span className="font-mono text-slate-900 tabular-nums">
              {used}/{limit}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${usagePct}%` }}
              transition={{ duration: 0.7, ease: EASE_APPLE }}
              className={`h-full rounded-full ${
                usagePct >= 90
                  ? 'bg-red-600'
                  : 'bg-gradient-to-r from-indigo-600 to-violet-500'
              }`}
            />
          </div>
          {usagePct >= 80 && (
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="mt-2 text-xs font-medium text-indigo-700 hover:text-indigo-800 cursor-pointer"
            >
              View upgrade plans
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">
              {profile?.displayName || 'Account'}
            </p>
            <p className="text-xs text-slate-500 truncate">{profile?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md shrink-0 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f7f8fb] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white/95 backdrop-blur border-r border-slate-200/80 flex-col sticky top-0 h-screen">
        {renderSidebarContent('desktop')}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: EASE_APPLE }}
              className="relative w-64 max-w-[82vw] bg-white h-full border-r border-slate-200 shadow-2xl z-10"
            >
              {renderSidebarContent('mobile')}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/82 backdrop-blur-xl border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-semibold text-slate-950 truncate leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerAction ?? (
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Upload invoice
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1440px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: EASE_APPLE }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
