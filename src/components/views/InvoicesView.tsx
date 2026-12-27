import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Download, CheckSquare, Trash2, FileText, UploadCloud } from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../../context/AuthContext';
import { InvoiceStatusText } from '../ui/StatusText';
import { EASE_APPLE } from '../ui/MotionPrimitives';
import { formatInr, formatCompactDate } from '../../lib/plans';
import { updateInvoiceRecord, deleteInvoiceRecord } from '../../lib/workspaceService';
import type { AppRoute, Invoice, InvoiceStatus } from '../../lib/types';

interface InvoicesViewProps {
  onOpenInvoice: (invoice: Invoice) => void;
  onNavigate: (route: AppRoute) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const STATUS_TABS: { id: 'all' | InvoiceStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending_review', label: 'Pending review' },
  { id: 'flagged', label: 'Needs attention' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  onOpenInvoice,
  onNavigate,
  notify,
}) => {
  const { organization, firebaseUser, invoices, clients, refreshWorkspace } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [clientFilter, setClientFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (clientFilter !== 'all' && inv.clientId !== clientFilter) return false;
      if (!q) return true;
      return (
        (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.supplierName || '').toLowerCase().includes(q) ||
        (inv.supplierGstin || '').toLowerCase().includes(q) ||
        (inv.clientName || '').toLowerCase().includes(q) ||
        inv.fileName.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter, clientFilter]);

  const allSelected = filtered.length > 0 && filtered.every((i) => selectedIds.includes(i.id));

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(filtered.map((i) => i.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const exportRows = (rows: Invoice[], format: 'csv' | 'xlsx') => {
    if (rows.length === 0) {
      notify('info', 'No invoices to export.');
      return;
    }
    const data = rows.map((inv) => ({
      'Invoice Number': inv.invoiceNumber ?? '',
      'Invoice Date': inv.invoiceDate ?? '',
      Status: inv.status,
      Source: inv.extractionSource,
      Client: inv.clientName ?? '',
      'Supplier Name': inv.supplierName ?? '',
      'Supplier GSTIN': inv.supplierGstin ?? '',
      'Buyer Name': inv.buyerName ?? '',
      'Buyer GSTIN': inv.buyerGstin ?? '',
      'Place of Supply': inv.placeOfSupply ?? '',
      'HSN/SAC': inv.hsnSac ?? '',
      'Taxable Amount (INR)': inv.taxableAmount ?? '',
      'CGST (INR)': inv.cgst ?? '',
      'SGST (INR)': inv.sgst ?? '',
      'IGST (INR)': inv.igst ?? '',
      'Total Amount (INR)': inv.totalAmount ?? '',
      'File Name': inv.fileName,
    }));
    const sheet = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Invoices');
    const filename = `billflow_invoices_${new Date().toISOString().slice(0, 10)}.${format}`;
    XLSX.writeFile(wb, filename, { bookType: format });
    notify('success', `Exported ${rows.length} invoice(s) to ${filename}.`);
  };

  const handleBulkStatus = async (status: InvoiceStatus) => {
    if (!organization || !firebaseUser || selectedIds.length === 0) return;
    setBusy(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          updateInvoiceRecord(organization.id, id, { status, reviewedBy: firebaseUser.uid }),
        ),
      );
      await refreshWorkspace(organization.id);
      notify('success', `Updated ${selectedIds.length} invoice(s) to ${status.replace('_', ' ')}.`);
      setSelectedIds([]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Bulk update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!organization || selectedIds.length === 0) return;
    setBusy(true);
    try {
      await Promise.all(selectedIds.map((id) => deleteInvoiceRecord(organization.id, id)));
      await refreshWorkspace(organization.id);
      notify('success', `Deleted ${selectedIds.length} invoice(s).`);
      setSelectedIds([]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Bulk delete failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Animated Status Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setSelectedIds([]);
                }}
                className={`relative z-10 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="invoice-status-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-lg shadow-xs -z-10"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportRows(filtered, 'csv')}
            className="btn-press inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportRows(filtered, 'xlsx')}
            className="btn-press inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, supplier, GSTIN…"
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-shadow"
          />
        </div>
        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          aria-label="Filter by client"
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
        >
          <option value="all">All clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Animated Bulk Action Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_APPLE }}
            className="px-4 py-3 bg-indigo-50 border border-indigo-200 rounded-xl flex flex-wrap items-center justify-between gap-3"
          >
            <span className="text-xs font-semibold text-indigo-900">
              {selectedIds.length} invoice(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleBulkStatus('approved')}
                className="btn-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                Approve selected
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  exportRows(
                    filtered.filter((i) => selectedIds.includes(i.id)),
                    'xlsx',
                  )
                }
                className="btn-press px-3 py-1.5 text-xs font-medium text-indigo-900 bg-white border border-indigo-200 hover:bg-indigo-100 rounded-lg cursor-pointer"
              >
                Export selected
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleBulkDelete}
                className="btn-press inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ledger Table */}
      {filtered.length === 0 ? (
        <div className="card-elevated rounded-2xl p-12 text-center">
          <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-900 mb-1">
            {invoices.length === 0 ? 'Your invoice register is empty' : 'No invoices match these filters'}
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {invoices.length === 0
              ? 'Upload PDF, JPG, or PNG bills to extract GST details automatically.'
              : 'Adjust your search term, client filter, or status tab.'}
          </p>
          {invoices.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="btn-press inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              Upload invoice
            </button>
          )}
        </div>
      ) : (
        <div className="card-elevated rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all invoices"
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Supplier / GSTIN</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">GST</th>
                  <th className="py-3 px-5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((inv) => {
                  const gstSum =
                    inv.cgst === null && inv.sgst === null && inv.igst === null
                      ? null
                      : (inv.cgst ?? 0) + (inv.sgst ?? 0) + (inv.igst ?? 0);
                  const checked = selectedIds.includes(inv.id);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onOpenInvoice(inv)}
                      className={`hover:bg-indigo-50/35 transition-colors cursor-pointer ${
                        checked ? 'bg-indigo-50/50' : ''
                      }`}
                    >
                      <td
                        className="py-3.5 pl-5 pr-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleOne(inv.id);
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          aria-label={`Select ${inv.invoiceNumber || inv.fileName}`}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-mono text-xs text-slate-900 font-medium">
                          {inv.invoiceNumber || 'Missing #'}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                          {inv.extractionSource === 'demo' ? 'Demo data · ' : inv.extractionSource === 'gemini' ? 'AI extracted · ' : ''}
                          {inv.fileName}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 max-w-[220px]">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {inv.supplierName || '—'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 truncate">
                          {inv.supplierGstin || 'GSTIN missing'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 truncate max-w-[170px]">
                        {inv.clientName || 'Unassigned'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatCompactDate(inv.invoiceDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <InvoiceStatusText status={inv.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 text-right tabular-nums whitespace-nowrap">
                        {formatInr(gstSum)}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs font-medium text-slate-950 text-right tabular-nums whitespace-nowrap">
                        {formatInr(inv.totalAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
