import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Flag,
  Plus,
  Trash2,
  Loader2,
  FileText,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateInvoiceRecord } from '../../lib/workspaceService';
import { INDIAN_STATES, formatInr } from '../../lib/plans';
import { InvoiceStatusText } from '../ui/StatusText';
import { EASE_APPLE } from '../ui/MotionPrimitives';
import type { Invoice, InvoiceLineItem, InvoiceStatus } from '../../lib/types';

interface InvoiceReviewViewProps {
  invoice: Invoice;
  onBack: () => void;
  onUpdated: (updated: Invoice) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function toInputStr(v: number | string | null | undefined): string {
  if (v === null || v === undefined) return '';
  return String(v);
}

function toNullableNum(v: string): number | null {
  const trimmed = v.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export const InvoiceReviewView: React.FC<InvoiceReviewViewProps> = ({
  invoice,
  onBack,
  onUpdated,
  notify,
}) => {
  const { organization, firebaseUser, clients, invoices, refreshWorkspace } = useAuth();
  const [zoom, setZoom] = useState(1);
  const [saving, setSaving] = useState<string | null>(null);
  const [lastActionBanner, setLastActionBanner] = useState<InvoiceStatus | null>(null);

  const [clientId, setClientId] = useState(invoice.clientId || '');
  const [invoiceNumber, setInvoiceNumber] = useState(toInputStr(invoice.invoiceNumber));
  const [invoiceDate, setInvoiceDate] = useState(toInputStr(invoice.invoiceDate));
  const [supplierName, setSupplierName] = useState(toInputStr(invoice.supplierName));
  const [supplierGstin, setSupplierGstin] = useState(toInputStr(invoice.supplierGstin));
  const [supplierAddress, setSupplierAddress] = useState(toInputStr(invoice.supplierAddress));
  const [buyerName, setBuyerName] = useState(toInputStr(invoice.buyerName));
  const [buyerGstin, setBuyerGstin] = useState(toInputStr(invoice.buyerGstin));
  const [buyerAddress, setBuyerAddress] = useState(toInputStr(invoice.buyerAddress));
  const [placeOfSupply, setPlaceOfSupply] = useState(toInputStr(invoice.placeOfSupply));
  const [hsnSac, setHsnSac] = useState(toInputStr(invoice.hsnSac));
  const [taxableAmount, setTaxableAmount] = useState(toInputStr(invoice.taxableAmount));
  const [cgst, setCgst] = useState(toInputStr(invoice.cgst));
  const [sgst, setSgst] = useState(toInputStr(invoice.sgst));
  const [igst, setIgst] = useState(toInputStr(invoice.igst));
  const [totalAmount, setTotalAmount] = useState(toInputStr(invoice.totalAmount));
  const [reviewNotes, setReviewNotes] = useState(toInputStr(invoice.reviewNotes));
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>(invoice.lineItems ?? []);

  const missingWarnings = useMemo(() => {
    const list: string[] = [];
    if (!invoiceNumber.trim()) list.push('Invoice number is missing.');
    if (!invoiceDate.trim()) list.push('Invoice date is missing.');
    if (!supplierGstin.trim()) list.push('Supplier GSTIN is missing.');
    if (taxableAmount.trim() === '') list.push('Taxable amount is missing.');
    if (totalAmount.trim() === '') list.push('Total amount is missing.');

    const t = toNullableNum(taxableAmount);
    const tot = toNullableNum(totalAmount);
    if (t !== null && tot !== null) {
      const gst = (toNullableNum(cgst) ?? 0) + (toNullableNum(sgst) ?? 0) + (toNullableNum(igst) ?? 0);
      if (Math.abs(t + gst - tot) > 2) {
        list.push(
          `Math mismatch: Taxable + GST (${formatInr(t + gst, 2)}) differs from Total (${formatInr(tot, 2)}).`,
        );
      }
    }
    return list;
  }, [invoiceNumber, invoiceDate, supplierGstin, taxableAmount, cgst, sgst, igst, totalAmount]);

  const duplicateDetected = useMemo(() => {
    const cleanNum = invoiceNumber.trim().toLowerCase();
    if (!cleanNum) return false;
    return invoices.some(
      (i) => i.id !== invoice.id && (i.invoiceNumber || '').trim().toLowerCase() === cleanNum,
    );
  }, [invoices, invoice.id, invoiceNumber]);

  const conf = invoice.fieldConfidence ?? {};

  const renderConfidence = (key: string) => {
    const val = conf[key];
    if (typeof val !== 'number') return null;
    const tone = val >= 90 ? 'text-emerald-700' : val >= 75 ? 'text-amber-700' : 'text-red-700';
    const bar = val >= 90 ? 'bg-emerald-500' : val >= 75 ? 'bg-amber-500' : 'bg-red-500';
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="w-10 h-1 bg-slate-100 rounded-full overflow-hidden hidden sm:inline-block">
          <motion.span
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, Math.max(0, val))}%` }}
            transition={{ duration: 0.65, ease: EASE_APPLE }}
            className={`block h-full rounded-full ${bar}`}
          />
        </span>
        <span className={`font-mono text-[11px] tabular-nums ${tone}`}>{Math.round(val)}%</span>
      </span>
    );
  };

  const attentionInputClass = (missing: boolean) =>
    missing
      ? 'border-amber-400 bg-amber-50/40 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15'
      : 'border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15';

  const persist = async (targetStatus?: InvoiceStatus) => {
    if (!organization || !firebaseUser) return;
    const nextStatus = targetStatus ?? invoice.status;
    const matchedClient = clients.find((c) => c.id === clientId);
    setSaving(nextStatus);
    try {
      const patch = {
        clientId: clientId || null,
        clientName: matchedClient?.name ?? null,
        status: nextStatus,
        invoiceNumber: invoiceNumber.trim() || null,
        invoiceDate: invoiceDate.trim() || null,
        supplierName: supplierName.trim() || null,
        supplierGstin: supplierGstin.trim().toUpperCase() || null,
        supplierAddress: supplierAddress.trim() || null,
        buyerName: buyerName.trim() || null,
        buyerGstin: buyerGstin.trim().toUpperCase() || null,
        buyerAddress: buyerAddress.trim() || null,
        placeOfSupply: placeOfSupply.trim() || null,
        hsnSac: hsnSac.trim() || null,
        taxableAmount: toNullableNum(taxableAmount),
        cgst: toNullableNum(cgst),
        sgst: toNullableNum(sgst),
        igst: toNullableNum(igst),
        totalAmount: toNullableNum(totalAmount),
        lineItems,
        warnings: [...(invoice.extractionSource === 'demo' ? ['Demo data: simulated sample record.'] : []), ...missingWarnings],
        isDuplicateWarning: duplicateDetected,
        reviewNotes: reviewNotes.trim() || null,
        reviewedBy: firebaseUser.uid,
      };
      await updateInvoiceRecord(organization.id, invoice.id, patch);
      await refreshWorkspace(organization.id);
      const updatedInv: Invoice = { ...invoice, ...patch };
      onUpdated(updatedInv);
      if (targetStatus) setLastActionBanner(targetStatus);
      notify(
        'success',
        targetStatus
          ? `Invoice marked as ${targetStatus.replace('_', ' ')}.`
          : 'Invoice changes saved.',
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save invoice.');
    } finally {
      setSaving(null);
    }
  };

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { description: null, hsnSac: null, quantity: null, rate: null, taxRate: null, amount: null },
    ]);
  };

  const updateLineItem = (idx: number, field: keyof InvoiceLineItem, value: string) => {
    setLineItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (field === 'description' || field === 'hsnSac') {
          return { ...row, [field]: value || null };
        }
        return { ...row, [field]: toNullableNum(value) };
      }),
    );
  };

  const isPdf = invoice.mimeType === 'application/pdf' || invoice.fileName.toLowerCase().endsWith('.pdf');

  return (
    <div className="space-y-4">
      {/* Review Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to invoices
          </button>
          <span className="text-slate-300">/</span>
          <InvoiceStatusText status={invoice.status} />
          {invoice.extractionSource === 'demo' && (
            <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
              Demo data
            </span>
          )}
          {typeof invoice.confidenceScore === 'number' && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Confidence</span>
              <span className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <motion.span
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, Math.max(0, invoice.confidenceScore))}%` }}
                  transition={{ duration: 0.7, ease: EASE_APPLE }}
                  className={`block h-full rounded-full ${
                    invoice.confidenceScore >= 90
                      ? 'bg-emerald-500'
                      : invoice.confidenceScore >= 75
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                  }`}
                />
              </span>
              <span className="font-mono tabular-nums text-slate-800 font-medium">
                {Math.round(invoice.confidenceScore)}%
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => persist()}
            className="btn-press px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer disabled:opacity-60"
          >
            {saving === invoice.status ? 'Saving…' : 'Save draft'}
          </button>
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => persist('flagged')}
            className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-xl cursor-pointer disabled:opacity-60"
          >
            <Flag className="w-3.5 h-3.5" />
            Flag issue
          </button>
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => persist('rejected')}
            className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-xl cursor-pointer disabled:opacity-60"
          >
            <XCircle className="w-3.5 h-3.5" />
            Reject
          </button>
          <button
            type="button"
            disabled={saving !== null}
            onClick={() => persist('approved')}
            className="btn-press inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs cursor-pointer disabled:opacity-60"
          >
            {saving === 'approved' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            Approve invoice
          </button>
        </div>
      </div>

      {/* Smooth Status Action Feedback */}
      <AnimatePresence>
        {lastActionBanner && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2 ${
              lastActionBanner === 'approved'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : lastActionBanner === 'rejected'
                  ? 'bg-slate-100 border-slate-300 text-slate-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Invoice status updated to <strong>{lastActionBanner.replace('_', ' ')}</strong> and saved to your organization.
          </motion.div>
        )}
      </AnimatePresence>

      {/* Warnings Banner */}
      <AnimatePresence>
        {(duplicateDetected || missingWarnings.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="p-4 rounded-2xl border border-amber-200 bg-amber-50/75 space-y-1.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              Fields requiring attention ({missingWarnings.length + (duplicateDetected ? 1 : 0)})
            </div>
            <ul className="pl-6 list-disc text-xs text-amber-800 space-y-0.5">
              {duplicateDetected && (
                <li className="font-medium">
                  Possible duplicate: another invoice in this organization uses invoice number “{invoiceNumber}”.
                </li>
              )}
              {missingWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Two-Column Split Interface */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Original Document Preview */}
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, ease: EASE_APPLE }}
          className="lg:col-span-5 card-elevated rounded-2xl overflow-hidden lg:sticky lg:top-20"
        >
          <div className="px-4 py-3 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="text-xs font-medium text-slate-700 truncate">{invoice.fileName}</span>
            </div>
            {invoice.previewUrl && !isPdf && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
                  aria-label="Zoom out"
                  className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
                  aria-label="Zoom in"
                  className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="min-h-[420px] max-h-[75vh] overflow-auto bg-slate-100/90 p-4 subtle-scroll">
            {invoice.previewUrl ? (
              isPdf ? (
                <iframe
                  src={invoice.previewUrl}
                  title="Invoice PDF preview"
                  className="w-full h-[640px] rounded-xl bg-white border border-slate-200"
                />
              ) : (
                <div className="flex justify-center">
                  <img
                    src={invoice.previewUrl}
                    alt={invoice.fileName}
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                    className="max-w-full rounded-xl border border-slate-200 bg-white transition-transform duration-200"
                  />
                </div>
              )
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-800 space-y-5 shadow-xs">
                <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                  <div>
                    <p className="font-semibold text-slate-950 text-sm">
                      {invoice.supplierName || 'Supplier not captured'}
                    </p>
                    <p className="text-slate-500 mt-0.5 max-w-[230px]">
                      {invoice.supplierAddress || 'Address not captured'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-700 mt-1">
                      GSTIN: {invoice.supplierGstin || '—'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-500">
                      {invoice.extractionSource === 'demo' ? 'DEMO INVOICE PREVIEW' : 'EXTRACTED SUMMARY SHEET'}
                    </p>
                    <p className="font-mono font-semibold text-slate-950 mt-1">
                      {invoice.invoiceNumber || '—'}
                    </p>
                    <p className="text-slate-500 font-mono mt-0.5">{invoice.invoiceDate || '—'}</p>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500 mb-0.5">Billed to</p>
                  <p className="font-medium text-slate-900">{invoice.buyerName || '—'}</p>
                  <p className="font-mono text-[11px] text-slate-600">GSTIN: {invoice.buyerGstin || '—'}</p>
                  <p className="text-slate-500 mt-0.5">{invoice.placeOfSupply || 'Place of supply not set'}</p>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-200">
                        <th className="py-1.5 pr-2">Item</th>
                        <th className="py-1.5 px-1 text-right">Qty</th>
                        <th className="py-1.5 pl-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(invoice.lineItems ?? []).length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-3 text-slate-400">
                            No line items extracted.
                          </td>
                        </tr>
                      ) : (
                        (invoice.lineItems ?? []).map((it, idx) => (
                          <tr key={idx}>
                            <td className="py-2 pr-2">
                              <p className="text-slate-900">{it.description || '—'}</p>
                              <p className="font-mono text-[10px] text-slate-400">HSN: {it.hsnSac || '—'}</p>
                            </td>
                            <td className="py-2 px-1 text-right font-mono tabular-nums">
                              {it.quantity ?? '—'}
                            </td>
                            <td className="py-2 pl-2 text-right font-mono tabular-nums">
                              {formatInr(it.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-200 pt-3 space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Taxable value</span>
                    <span className="font-mono tabular-nums">{formatInr(invoice.taxableAmount, 2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">CGST / SGST / IGST</span>
                    <span className="font-mono tabular-nums">
                      {formatInr(invoice.cgst)} / {formatInr(invoice.sgst)} / {formatInr(invoice.igst)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-950 pt-2 border-t border-slate-100 text-xs">
                    <span>Grand total</span>
                    <span className="font-mono tabular-nums">{formatInr(invoice.totalAmount, 2)}</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed pt-2 border-t border-dashed border-slate-200">
                  Original binary scans remain in the upload browser session only to keep Firestore documents lightweight. Re-upload the source PDF/image if you need pixel-level inspection.
                </p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Right: Editable Extracted Fields */}
        <motion.div
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: EASE_APPLE }}
          className="lg:col-span-7 card-elevated rounded-2xl p-6 space-y-6"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Assigned client</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
              >
                <option value="">Unassigned</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">Invoice number</label>
                {renderConfidence('invoiceNumber')}
              </div>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="Not extracted (null)"
                className={`w-full px-3 py-2 text-sm font-mono border rounded-xl focus:outline-none transition-colors ${attentionInputClass(!invoiceNumber.trim() || duplicateDetected)}`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">Invoice date</label>
                {renderConfidence('invoiceDate')}
              </div>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono border rounded-xl focus:outline-none transition-colors ${attentionInputClass(!invoiceDate.trim())}`}
              />
            </div>
          </div>

          {/* Supplier */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Supplier details</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">Supplier name</label>
                  {renderConfidence('supplierName')}
                </div>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Not extracted"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">Supplier GSTIN</label>
                  {renderConfidence('supplierGstin')}
                </div>
                <input
                  type="text"
                  maxLength={15}
                  value={supplierGstin}
                  onChange={(e) => setSupplierGstin(e.target.value.toUpperCase())}
                  placeholder="Missing GSTIN"
                  className={`w-full px-3 py-2 text-sm font-mono border rounded-xl focus:outline-none transition-colors ${attentionInputClass(!supplierGstin.trim())}`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Supplier address</label>
                <input
                  type="text"
                  value={supplierAddress}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                  placeholder="Not extracted"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Buyer */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Buyer details</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Buyer name</label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Not extracted"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">Buyer GSTIN</label>
                  {renderConfidence('buyerGstin')}
                </div>
                <input
                  type="text"
                  maxLength={15}
                  value={buyerGstin}
                  onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                  placeholder="Not extracted"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Place of supply</label>
                <input
                  list="india-states-list"
                  value={placeOfSupply}
                  onChange={(e) => setPlaceOfSupply(e.target.value)}
                  placeholder="State (code)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
                <datalist id="india-states-list">
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">Primary HSN / SAC</label>
                  {renderConfidence('hsnSac')}
                </div>
                <input
                  type="text"
                  value={hsnSac}
                  onChange={(e) => setHsnSac(e.target.value)}
                  placeholder="Not extracted"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Buyer address</label>
                <input
                  type="text"
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  placeholder="Not extracted"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Tax & Amounts */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Tax summary (INR)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-slate-600">Taxable</label>
                  {renderConfidence('taxableAmount')}
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={taxableAmount}
                  onChange={(e) => setTaxableAmount(e.target.value)}
                  placeholder="null"
                  className={`w-full px-2.5 py-2 text-sm font-mono tabular-nums border rounded-xl focus:outline-none ${attentionInputClass(taxableAmount.trim() === '')}`}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">CGST</label>
                <input
                  type="number"
                  step="0.01"
                  value={cgst}
                  onChange={(e) => setCgst(e.target.value)}
                  placeholder="null"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">SGST</label>
                <input
                  type="number"
                  step="0.01"
                  value={sgst}
                  onChange={(e) => setSgst(e.target.value)}
                  placeholder="null"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">IGST</label>
                <input
                  type="number"
                  step="0.01"
                  value={igst}
                  onChange={(e) => setIgst(e.target.value)}
                  placeholder="null"
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-xl"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-900">Total</label>
                  {renderConfidence('totalAmount')}
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder="null"
                  className={`w-full px-2.5 py-2 text-sm font-mono font-semibold tabular-nums border rounded-xl bg-slate-50 focus:outline-none ${attentionInputClass(totalAmount.trim() === '')}`}
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">Line items ({lineItems.length})</h3>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add row
              </button>
            </div>
            {lineItems.length === 0 ? (
              <p className="text-xs text-slate-500">No line items recorded yet.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-2.5">Description</th>
                      <th className="py-2 px-2 w-24">HSN/SAC</th>
                      <th className="py-2 px-2 w-16">Qty</th>
                      <th className="py-2 px-2 w-24">Rate</th>
                      <th className="py-2 px-2 w-24">Amount</th>
                      <th className="py-2 px-2 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lineItems.map((row, idx) => (
                      <tr key={idx}>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.description ?? ''}
                            onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="text"
                            value={row.hsnSac ?? ''}
                            onChange={(e) => updateLineItem(idx, 'hsnSac', e.target.value)}
                            className="w-full px-2 py-1 font-mono border border-slate-200 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            value={row.quantity ?? ''}
                            onChange={(e) => updateLineItem(idx, 'quantity', e.target.value)}
                            className="w-full px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            value={row.rate ?? ''}
                            onChange={(e) => updateLineItem(idx, 'rate', e.target.value)}
                            className="w-full px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5">
                          <input
                            type="number"
                            value={row.amount ?? ''}
                            onChange={(e) => updateLineItem(idx, 'amount', e.target.value)}
                            className="w-full px-2 py-1 font-mono tabular-nums border border-slate-200 rounded-lg text-xs"
                          />
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove line item"
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Review Notes */}
          <div className="pt-4 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Reviewer notes</label>
            <textarea
              rows={2}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Document remarks, GSTR-2B reconciliation notes, or discrepancy explanations…"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl resize-none"
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
};
