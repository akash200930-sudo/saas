import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../context/AuthContext';
import { formatInr } from '../../lib/plans';
import { AnimatedCounter, EASE_APPLE } from '../ui/MotionPrimitives';

type ReportTab = 'monthly' | 'clients' | 'gst' | 'status';

export const ReportsView: React.FC<{ notify: (type: 'success' | 'error' | 'info', text: string) => void }> = ({
  notify,
}) => {
  const { invoices } = useAuth();
  const [tab, setTab] = useState<ReportTab>('monthly');

  const monthlyData = useMemo(() => {
    const map: Record<string, { month: string; sortKey: string; count: number; taxable: number; gst: number; total: number }> = {};
    invoices.forEach((inv) => {
      const key = inv.invoiceDate && /^\d{4}-\d{2}/.test(inv.invoiceDate) ? inv.invoiceDate.slice(0, 7) : 'Undated';
      let label = key;
      if (key !== 'Undated') {
        const dt = new Date(`${key}-01T00:00:00`);
        if (!Number.isNaN(dt.getTime())) label = dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      }
      if (!map[key]) map[key] = { month: label, sortKey: key, count: 0, taxable: 0, gst: 0, total: 0 };
      map[key].count += 1;
      map[key].taxable += Number(inv.taxableAmount) || 0;
      map[key].gst += (Number(inv.cgst) || 0) + (Number(inv.sgst) || 0) + (Number(inv.igst) || 0);
      map[key].total += Number(inv.totalAmount) || 0;
    });
    return Object.values(map).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [invoices]);

  const clientData = useMemo(() => {
    const map: Record<string, { client: string; count: number; taxable: number; cgst: number; sgst: number; igst: number; total: number }> = {};
    invoices.forEach((inv) => {
      const name = inv.clientName || 'Unassigned';
      if (!map[name]) map[name] = { client: name, count: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
      map[name].count += 1;
      map[name].taxable += Number(inv.taxableAmount) || 0;
      map[name].cgst += Number(inv.cgst) || 0;
      map[name].sgst += Number(inv.sgst) || 0;
      map[name].igst += Number(inv.igst) || 0;
      map[name].total += Number(inv.totalAmount) || 0;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [invoices]);

  const gstTotals = useMemo(() => {
    return invoices.reduce(
      (acc, inv) => {
        acc.taxable += Number(inv.taxableAmount) || 0;
        acc.cgst += Number(inv.cgst) || 0;
        acc.sgst += Number(inv.sgst) || 0;
        acc.igst += Number(inv.igst) || 0;
        acc.total += Number(inv.totalAmount) || 0;
        return acc;
      },
      { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 },
    );
  }, [invoices]);

  const statusData = useMemo(() => {
    const groups: Record<string, { status: string; count: number; total: number }> = {
      approved: { status: 'Approved', count: 0, total: 0 },
      pending_review: { status: 'Pending review', count: 0, total: 0 },
      flagged: { status: 'Needs attention', count: 0, total: 0 },
      rejected: { status: 'Rejected', count: 0, total: 0 },
    };
    invoices.forEach((inv) => {
      const g = groups[inv.status];
      if (!g) return;
      g.count += 1;
      g.total += Number(inv.totalAmount) || 0;
    });
    return Object.values(groups);
  }, [invoices]);

  const exportCurrent = (format: 'csv' | 'xlsx') => {
    let rows: Record<string, unknown>[] = [];
    if (tab === 'monthly') rows = monthlyData.map(({ month, count, taxable, gst, total }) => ({ Month: month, Invoices: count, Taxable: taxable, GST: gst, Total: total }));
    if (tab === 'clients') rows = clientData.map(({ client, count, taxable, cgst, sgst, igst, total }) => ({ Client: client, Invoices: count, Taxable: taxable, CGST: cgst, SGST: sgst, IGST: igst, Total: total }));
    if (tab === 'gst') {
      rows = [
        { TaxComponent: 'Taxable Value', AmountINR: gstTotals.taxable },
        { TaxComponent: 'CGST', AmountINR: gstTotals.cgst },
        { TaxComponent: 'SGST', AmountINR: gstTotals.sgst },
        { TaxComponent: 'IGST', AmountINR: gstTotals.igst },
        { TaxComponent: 'Gross Total', AmountINR: gstTotals.total },
      ];
    }
    if (tab === 'status') rows = statusData.map(({ status, count, total }) => ({ Status: status, Invoices: count, TotalINR: total }));

    if (rows.length === 0) {
      notify('info', 'No report rows available to export.');
      return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, tab.toUpperCase());
    const filename = `billflow_report_${tab}_${new Date().toISOString().slice(0, 10)}.${format}`;
    XLSX.writeFile(wb, filename, { bookType: format });
    notify('success', `Downloaded ${filename}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
          {[
            { id: 'monthly' as ReportTab, label: 'Monthly report' },
            { id: 'clients' as ReportTab, label: 'Client-wise' },
            { id: 'gst' as ReportTab, label: 'GST summary' },
            { id: 'status' as ReportTab, label: 'Status report' },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative z-10 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="reports-tab-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-lg shadow-xs -z-10"
                  />
                )}
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportCurrent('csv')}
            className="btn-press inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => exportCurrent('xlsx')}
            className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Animated GST Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Taxable base', val: gstTotals.taxable },
          { label: 'Total CGST', val: gstTotals.cgst },
          { label: 'Total SGST', val: gstTotals.sgst },
          { label: 'Total IGST', val: gstTotals.igst },
          { label: 'Gross total', val: gstTotals.total },
        ].map((item) => (
          <div key={item.label} className="card-elevated rounded-2xl p-5">
            <p className="text-xs text-slate-500 mb-1.5">{item.label}</p>
            <p className="font-mono text-lg font-semibold text-slate-950">
              <AnimatedCounter value={item.val} format="inr" />
            </p>
          </div>
        ))}
      </div>

      {invoices.length === 0 ? (
        <div className="card-elevated rounded-2xl p-10 text-center text-sm text-slate-500">
          Add or upload invoices to populate monthly, client-wise, and GST reports.
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: EASE_APPLE }}
            className="card-elevated rounded-2xl overflow-hidden"
          >
            {tab === 'monthly' && (
              <div className="divide-y divide-slate-200/80">
                <div className="p-6 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={60} />
                      <Tooltip formatter={(val: unknown) => formatInr(Number(val))} />
                      <Bar dataKey="taxable" name="Taxable" fill="#0f172a" radius={[5, 5, 0, 0]} />
                      <Bar dataKey="gst" name="GST" fill="#4f46e5" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="py-3 px-5">Month</th>
                        <th className="py-3 px-4 text-right">Invoices</th>
                        <th className="py-3 px-4 text-right">Taxable</th>
                        <th className="py-3 px-4 text-right">Total GST</th>
                        <th className="py-3 px-5 text-right">Gross Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {monthlyData.map((r) => (
                        <tr key={r.sortKey} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5 font-medium text-slate-900">{r.month}</td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{r.count}</td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatInr(r.taxable)}</td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatInr(r.gst)}</td>
                          <td className="py-3 px-5 text-right font-mono text-xs font-semibold tabular-nums">{formatInr(r.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'clients' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="py-3 px-5">Client</th>
                      <th className="py-3 px-4 text-right">Invoices</th>
                      <th className="py-3 px-4 text-right">Taxable</th>
                      <th className="py-3 px-4 text-right">CGST</th>
                      <th className="py-3 px-4 text-right">SGST</th>
                      <th className="py-3 px-4 text-right">IGST</th>
                      <th className="py-3 px-5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clientData.map((r) => (
                      <tr key={r.client} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 font-medium text-slate-900">{r.client}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{r.count}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatInr(r.taxable)}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatInr(r.cgst)}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatInr(r.sgst)}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{formatInr(r.igst)}</td>
                        <td className="py-3 px-5 text-right font-mono text-xs font-semibold tabular-nums">{formatInr(r.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'gst' && (
              <div className="p-6 space-y-4">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { component: 'Taxable Base', amount: gstTotals.taxable },
                        { component: 'CGST', amount: gstTotals.cgst },
                        { component: 'SGST', amount: gstTotals.sgst },
                        { component: 'IGST', amount: gstTotals.igst },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="component" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={60} />
                      <Tooltip formatter={(val: unknown) => formatInr(Number(val))} />
                      <Bar dataKey="amount" name="Amount (INR)" fill="#4f46e5" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-xs text-slate-500">
                  Includes all saved records inside your organization. Verify flagged or demo records before filing GSTR-2B / GSTR-3B.
                </p>
              </div>
            )}

            {tab === 'status' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="py-3 px-5">Status</th>
                      <th className="py-3 px-4 text-right">Invoice count</th>
                      <th className="py-3 px-5 text-right">Total value (INR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statusData.map((r) => (
                      <tr key={r.status} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-5 font-medium text-slate-900">{r.status}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">{r.count}</td>
                        <td className="py-3.5 px-5 text-right font-mono text-xs font-semibold tabular-nums">{formatInr(r.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
};
