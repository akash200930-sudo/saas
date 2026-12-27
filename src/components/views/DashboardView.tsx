import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { UploadCloud, ArrowRight, Database, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { InvoiceStatusText } from '../ui/StatusText';
import { AnimatedCounter, EASE_APPLE } from '../ui/MotionPrimitives';
import { formatInr, formatCompactDate } from '../../lib/plans';
import { loadDemoSampleData } from '../../lib/workspaceService';
import type { AppRoute, Invoice } from '../../lib/types';

interface DashboardViewProps {
  onNavigate: (route: AppRoute) => void;
  onOpenInvoice: (invoice: Invoice) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenInvoice,
  notify,
}) => {
  const { organization, firebaseUser, clients, invoices, workspaceLoading, refreshWorkspace } = useAuth();
  const [seeding, setSeeding] = useState(false);

  const stats = useMemo(() => {
    const total = invoices.length;
    const approved = invoices.filter((i) => i.status === 'approved').length;
    const pending = invoices.filter((i) => i.status === 'pending_review').length;
    const flagged = invoices.filter((i) => i.status === 'flagged').length;
    const totalValue = invoices.reduce((sum, i) => sum + (Number(i.totalAmount) || 0), 0);
    return { total, approved, pending, flagged, totalValue, clientCount: clients.length };
  }, [invoices, clients]);

  const monthlySeries = useMemo(() => {
    const buckets: Record<string, { month: string; sortKey: string; processed: number; issues: number }> = {};
    invoices.forEach((inv) => {
      const dateStr = inv.invoiceDate || '';
      let key = 'Undated';
      let label = 'Undated';
      if (dateStr && /^\d{4}-\d{2}/.test(dateStr)) {
        key = dateStr.slice(0, 7);
        const dt = new Date(`${key}-01T00:00:00`);
        if (!Number.isNaN(dt.getTime())) {
          label = dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
        }
      }
      if (!buckets[key]) buckets[key] = { month: label, sortKey: key, processed: 0, issues: 0 };
      if (inv.status === 'flagged') buckets[key].issues += 1;
      else buckets[key].processed += 1;
    });
    return Object.values(buckets).sort((a, b) => a.sortKey.localeCompare(b.sortKey)).slice(-8);
  }, [invoices]);

  const recentInvoices = useMemo(() => invoices.slice(0, 6), [invoices]);

  const handleLoadSampleData = async () => {
    if (!organization || !firebaseUser) return;
    setSeeding(true);
    try {
      await loadDemoSampleData(organization.id, firebaseUser.uid);
      await refreshWorkspace(organization.id);
      notify('success', 'Sample demo clients and invoices loaded (clearly marked as demo data).');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not load sample data.');
    } finally {
      setSeeding(false);
    }
  };

  if (workspaceLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl border border-slate-200 skeleton-shimmer" />
          ))}
        </div>
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-80 rounded-2xl border border-slate-200 skeleton-shimmer" />
          <div className="lg:col-span-7 h-80 rounded-2xl border border-slate-200 skeleton-shimmer" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Animated Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total invoices', value: stats.total, detail: `${formatInr(stats.totalValue)} gross`, accent: 'text-slate-950' },
          { label: 'Processed', value: stats.approved, detail: 'Approved bills', accent: 'text-emerald-700' },
          { label: 'Pending reviews', value: stats.pending, detail: 'Awaiting check', accent: 'text-amber-700' },
          { label: 'Potential issues', value: stats.flagged, detail: 'Warnings or dupes', accent: 'text-red-700' },
          { label: 'Total clients', value: stats.clientCount, detail: 'Active directory', accent: 'text-indigo-700' },
        ].map((item, idx) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: idx * 0.06, ease: EASE_APPLE }}
            className="card-elevated rounded-2xl p-5 hover:-translate-y-1"
          >
            <p className="text-xs font-medium text-slate-500 mb-2">{item.label}</p>
            <p className={`font-mono text-2xl lg:text-[28px] font-semibold leading-none ${item.accent}`}>
              <AnimatedCounter value={item.value} />
            </p>
            <p className="text-xs text-slate-500 mt-2 truncate">{item.detail}</p>
          </motion.div>
        ))}
      </div>

      {/* Empty state with clear actions */}
      {invoices.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_APPLE }}
          className="relative overflow-hidden bg-white border border-slate-200/90 rounded-2xl p-12 text-center shadow-[0_8px_28px_-16px_rgba(15,23,42,0.12)]"
        >
          <div className="absolute inset-0 bg-grid-faint [mask-image:radial-gradient(ellipse_50%_60%_at_50%_50%,#000_20%,transparent_100%)] pointer-events-none" />
          <div className="relative">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-950 mb-1.5">
              No invoices processed yet
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
              Upload a real PDF, JPG, or PNG GST invoice to run AI extraction, or load clearly labeled sample demo records to explore dashboards and reports right away.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('upload')}
                className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-[0_8px_18px_-8px_rgba(79,70,229,0.6)] cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                Upload first invoice
              </button>
              <button
                type="button"
                onClick={handleLoadSampleData}
                disabled={seeding}
                className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl disabled:opacity-60 cursor-pointer"
              >
                {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                Load demo sample data
              </button>
            </div>
          </div>
        </motion.div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Monthly Activity Chart */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: EASE_APPLE }}
            className="lg:col-span-5 card-elevated rounded-2xl p-6 flex flex-col"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-950">Monthly activity</h2>
                <p className="text-xs text-slate-500">Invoices processed vs. flagged issues</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-medium text-indigo-700 hover:text-indigo-800 cursor-pointer"
              >
                Full reports
              </button>
            </div>
            <div className="h-64 w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 8px 24px -8px rgba(15,23,42,0.12)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="processed"
                    name="Invoices"
                    fill="#4f46e5"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive
                    animationDuration={850}
                    animationEasing="ease-out"
                  />
                  <Bar
                    dataKey="issues"
                    name="Flagged"
                    fill="#dc2626"
                    radius={[5, 5, 0, 0]}
                    isAnimationActive
                    animationDuration={950}
                    animationEasing="ease-out"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Approval clearance</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0}%`,
                  }}
                  transition={{ duration: 0.9, delay: 0.15, ease: EASE_APPLE }}
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-500"
                />
              </div>
            </div>
          </motion.div>

          {/* Recent Invoices */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: EASE_APPLE }}
            className="lg:col-span-7 card-elevated rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-950">Recent invoices</h2>
                <p className="text-xs text-slate-500">Click any row to open the split review view</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('invoices')}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-800 cursor-pointer group"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Invoice</th>
                    <th className="py-2.5 px-4">Supplier / Client</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => onOpenInvoice(inv)}
                      className="hover:bg-indigo-50/35 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-mono text-xs text-slate-900 font-medium">
                          {inv.invoiceNumber || inv.fileName}
                        </div>
                        {inv.extractionSource === 'demo' && (
                          <span className="text-[11px] text-slate-400">Demo data</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <p className="text-xs font-medium text-slate-800 truncate">
                          {inv.supplierName || 'Unknown supplier'}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {inv.clientName || 'Unassigned client'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap font-mono tabular-nums">
                        {formatCompactDate(inv.invoiceDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <InvoiceStatusText status={inv.status} />
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs font-medium text-slate-950 text-right tabular-nums whitespace-nowrap">
                        {formatInr(inv.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
