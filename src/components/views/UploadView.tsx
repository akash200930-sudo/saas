import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ArrowRight,
  FlaskConical,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createInvoiceRecord } from '../../lib/workspaceService';
import { EASE_APPLE } from '../ui/MotionPrimitives';
import type { Invoice } from '../../lib/types';

interface UploadViewProps {
  onOpenInvoice: (invoice: Invoice) => void;
  notify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface QueueItem {
  localId: string;
  file: File;
  previewUrl: string;
  status: 'queued' | 'uploading' | 'extracting' | 'done' | 'error';
  progress: number;
  error?: string;
  createdInvoice?: Invoice;
}

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
const MAX_BYTES = 8 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export const UploadView: React.FC<UploadViewProps> = ({ onOpenInvoice, notify }) => {
  const { organization, firebaseUser, clients, invoices, refreshWorkspace } = useAuth();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const creditsRemaining = Math.max(
    0,
    (organization?.invoiceCreditsLimit ?? 10) - (organization?.invoiceCreditsUsed ?? 0),
  );

  const activeExtractingItem = queue.find((i) => i.status === 'extracting');
  const [scanStage, setScanStage] = useState(0);

  useEffect(() => {
    if (!activeExtractingItem) {
      setScanStage(0);
      return;
    }
    const id = window.setInterval(() => {
      setScanStage((s) => (s + 1) % 3);
    }, 1500);
    return () => window.clearInterval(id);
  }, [activeExtractingItem]);

  const SCAN_LABELS = [
    'Reading invoice header & dates…',
    'Detecting supplier & buyer GSTINs…',
    'Checking HSN/SAC & tax totals…',
  ];

  const addFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const additions: QueueItem[] = [];
    for (const file of Array.from(fileList)) {
      const validType =
        ALLOWED_TYPES.includes(file.type.toLowerCase()) ||
        /\.(pdf|jpe?g|png)$/i.test(file.name);
      if (!validType) {
        notify('error', `"${file.name}" skipped — only PDF, JPG, JPEG, and PNG files are allowed.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        notify('error', `"${file.name}" skipped — exceeds the 8 MB maximum file size.`);
        continue;
      }
      additions.push({
        localId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'queued',
        progress: 0,
      });
    }
    if (additions.length > 0) {
      setQueue((prev) => [...prev, ...additions]);
    }
  };

  const removeItem = (localId: string) => {
    setQueue((prev) => {
      const target = prev.find((i) => i.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.localId !== localId);
    });
  };

  const updateItem = (localId: string, patch: Partial<QueueItem>) => {
    setQueue((prev) => prev.map((it) => (it.localId === localId ? { ...it, ...patch } : it)));
  };

  const processQueue = async () => {
    if (!organization || !firebaseUser) return;
    const pendingItems = queue.filter((i) => i.status === 'queued' || i.status === 'error');
    if (pendingItems.length === 0) return;

    const selectedClient = clients.find((c) => c.id === selectedClientId) ?? null;
    setProcessing(true);

    for (const item of pendingItems) {
      try {
        updateItem(item.localId, { status: 'uploading', progress: 25, error: undefined });
        const base64Data = await readFileAsBase64(item.file);
        updateItem(item.localId, { status: 'extracting', progress: 60 });

        const mimeType =
          item.file.type || (item.file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

        const res = await fetch('/api/invoices/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: item.file.name,
            mimeType,
            base64Data,
          }),
        });

        const payload = await res.json();
        if (!res.ok) {
          updateItem(item.localId, {
            status: 'error',
            progress: 0,
            error: payload.error || 'Extraction failed on server.',
          });
          continue;
        }

        const ext = payload.extracted;
        const normalizedInvNum = (ext.invoiceNumber || '').trim().toLowerCase();
        const isDuplicate =
          Boolean(normalizedInvNum) &&
          invoices.some((existing) => (existing.invoiceNumber || '').trim().toLowerCase() === normalizedInvNum);

        const warnings: string[] = Array.isArray(ext.warnings) ? [...ext.warnings] : [];
        if (isDuplicate) {
          warnings.unshift(
            `Possible duplicate: invoice number "${ext.invoiceNumber}" already exists in your organization.`,
          );
        }

        const status =
          isDuplicate || !ext.supplierGstin || warnings.some((w) => w.toLowerCase().includes('mismatch'))
            ? 'flagged'
            : 'pending_review';

        updateItem(item.localId, { progress: 88 });

        const saved = await createInvoiceRecord(
          organization.id,
          firebaseUser.uid,
          {
            clientId: selectedClient?.id ?? null,
            clientName: selectedClient?.name ?? null,
            fileName: item.file.name,
            mimeType,
            fileSize: item.file.size,
            extractionSource: 'gemini',
            status,
            invoiceNumber: ext.invoiceNumber ?? null,
            invoiceDate: ext.invoiceDate ?? null,
            supplierName: ext.supplierName ?? null,
            supplierGstin: ext.supplierGstin ?? null,
            supplierAddress: ext.supplierAddress ?? null,
            buyerName: ext.buyerName ?? null,
            buyerGstin: ext.buyerGstin ?? null,
            buyerAddress: ext.buyerAddress ?? null,
            placeOfSupply: ext.placeOfSupply ?? null,
            taxableAmount: ext.taxableAmount ?? null,
            cgst: ext.cgst ?? null,
            sgst: ext.sgst ?? null,
            igst: ext.igst ?? null,
            totalAmount: ext.totalAmount ?? null,
            hsnSac: ext.hsnSac ?? null,
            lineItems: ext.lineItems ?? [],
            confidenceScore: ext.confidenceScore ?? null,
            fieldConfidence: ext.fieldConfidence ?? {},
            warnings,
            isDuplicateWarning: isDuplicate,
            reviewNotes: null,
            reviewedBy: null,
          },
          true,
        );

        const withPreview: Invoice = { ...saved, previewUrl: item.previewUrl };
        updateItem(item.localId, { status: 'done', progress: 100, createdInvoice: withPreview });
        notify('success', `Extracted "${item.file.name}" and saved for review.`);
      } catch (err) {
        updateItem(item.localId, {
          status: 'error',
          progress: 0,
          error: err instanceof Error ? err.message : 'Unexpected upload error.',
        });
      }
    }

    await refreshWorkspace(organization.id);
    setProcessing(false);
  };

  const handleRunDemoExtract = async () => {
    if (!organization || !firebaseUser) return;
    setDemoLoading(true);
    try {
      const selectedClient = clients.find((c) => c.id === selectedClientId) ?? null;
      const res = await fetch('/api/invoices/demo-extract', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Demo endpoint unavailable.');

      const ext = data.extracted;
      const saved = await createInvoiceRecord(
        organization.id,
        firebaseUser.uid,
        {
          clientId: selectedClient?.id ?? null,
          clientName: selectedClient?.name ?? 'Demo client (Unassigned)',
          fileName: 'sample_kaveri_cloud_demo.pdf',
          mimeType: 'application/pdf',
          fileSize: 184200,
          extractionSource: 'demo',
          status: 'pending_review',
          invoiceNumber: ext.invoiceNumber,
          invoiceDate: ext.invoiceDate,
          supplierName: ext.supplierName,
          supplierGstin: ext.supplierGstin,
          supplierAddress: ext.supplierAddress,
          buyerName: ext.buyerName,
          buyerGstin: ext.buyerGstin,
          buyerAddress: ext.buyerAddress,
          placeOfSupply: ext.placeOfSupply,
          taxableAmount: ext.taxableAmount,
          cgst: ext.cgst,
          sgst: ext.sgst,
          igst: ext.igst,
          totalAmount: ext.totalAmount,
          hsnSac: ext.hsnSac,
          lineItems: ext.lineItems,
          confidenceScore: ext.confidenceScore,
          fieldConfidence: ext.fieldConfidence,
          warnings: ext.warnings,
          isDuplicateWarning: false,
          reviewNotes: null,
          reviewedBy: null,
        },
        false,
      );
      await refreshWorkspace(organization.id);
      notify('info', 'Created clearly labeled demo invoice — opening review view.');
      onOpenInvoice(saved);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to create demo invoice.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="card-elevated rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-sm">
            <label htmlFor="upload-client" className="block text-xs font-medium text-slate-700 mb-1.5">
              Assign to client (optional)
            </label>
            <select
              id="upload-client"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-600"
            >
              <option value="">Unassigned / assign during review</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.gstin ? `(${c.gstin})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs text-slate-500">
            Credits remaining: <span className="font-mono font-semibold text-slate-900 tabular-nums">{creditsRemaining}</span>
          </div>
        </div>

        {/* Interactive Drag-and-Drop Zone */}
        <motion.div
          animate={dragActive ? { scale: 1.01 } : { scale: 1 }}
          transition={{ duration: 0.2, ease: EASE_APPLE }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className={`relative overflow-hidden border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer ${
            dragActive
              ? 'border-indigo-500 bg-indigo-50/70 shadow-[0_0_0_4px_rgba(79,70,229,0.12)]'
              : 'border-slate-300 hover:border-indigo-400 bg-gradient-to-b from-slate-50/80 to-white'
          }`}
        >
          {/* Full-height glowing scanning sweep shown ONLY when an actual extraction request is running */}
          {activeExtractingItem && (
            <div className="scan-beam-layer" aria-hidden="true">
              <div className="scan-beam-bar" />
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
          <motion.div
            animate={dragActive ? { y: -4 } : { y: 0 }}
            className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mx-auto mb-3 text-indigo-600"
          >
            {activeExtractingItem ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <UploadCloud className="w-6 h-6" />
            )}
          </motion.div>
          <p className="text-sm font-semibold text-slate-900 mb-1">
            {activeExtractingItem
              ? `Scanning "${activeExtractingItem.file.name}"…`
              : dragActive
                ? 'Release to queue invoices'
                : 'Drop invoices here, or click to browse'}
          </p>
          <p className="text-xs text-slate-500">
            {activeExtractingItem
              ? SCAN_LABELS[scanStage]
              : 'Supports PDF, JPG, JPEG, and PNG up to 8 MB each · Multiple files allowed'}
          </p>
        </motion.div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleRunDemoExtract}
            disabled={demoLoading}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {demoLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />}
            No bill handy? Create a sample invoice (Demo data)
          </button>

          {queue.some((i) => i.status === 'queued' || i.status === 'error') && (
            <button
              type="button"
              onClick={processQueue}
              disabled={processing}
              className="btn-press inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl shadow-[0_8px_18px_-8px_rgba(79,70,229,0.6)] cursor-pointer"
            >
              {processing && <Loader2 className="w-4 h-4 animate-spin" />}
              Extract {queue.filter((i) => i.status === 'queued' || i.status === 'error').length} file(s)
            </button>
          )}
        </div>
      </div>

      {/* Animated Upload Queue */}
      <AnimatePresence>
        {queue.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card-elevated rounded-2xl divide-y divide-slate-100 overflow-hidden"
          >
            {queue.map((item) => {
              const isPdf = item.file.type === 'application/pdf' || item.file.name.toLowerCase().endsWith('.pdf');
              return (
                <motion.div
                  key={item.localId}
                  layout
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.22, ease: EASE_APPLE }}
                  className="p-4 flex items-center gap-4"
                >
                  <div className="relative w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 overflow-hidden">
                    {item.status === 'extracting' && (
                      <div className="scan-beam-layer" aria-hidden="true">
                        <div className="scan-beam-bar" />
                      </div>
                    )}
                    {isPdf ? <FileText className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.file.name}</p>
                      <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
                        {(item.file.size / 1024).toFixed(0)} KB
                      </span>
                    </div>

                    {item.status === 'uploading' || item.status === 'extracting' ? (
                      <div className="mt-2">
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${item.progress}%` }}
                            transition={{ duration: 0.4, ease: EASE_APPLE }}
                            className="h-full bg-gradient-to-r from-indigo-600 to-violet-500 rounded-full"
                          />
                        </div>
                        <p className="text-[11px] text-indigo-700 mt-1">
                          {item.status === 'uploading' ? 'Preparing document…' : 'Extracting GST fields with server-side AI…'}
                        </p>
                      </div>
                    ) : item.status === 'done' ? (
                      <motion.p
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                        className="text-xs text-emerald-700 flex items-center gap-1 mt-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Extracted and saved to workspace
                      </motion.p>
                    ) : item.status === 'error' ? (
                      <p className="text-xs text-red-700 flex items-start gap-1 mt-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{item.error}</span>
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-0.5">Ready to extract</p>
                    )}
                  </div>

                  {item.status === 'done' && item.createdInvoice ? (
                    <button
                      type="button"
                      onClick={() => onOpenInvoice(item.createdInvoice!)}
                      className="btn-press inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Review
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => removeItem(item.localId)}
                      aria-label="Remove file"
                      disabled={item.status === 'uploading' || item.status === 'extracting'}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md disabled:opacity-40 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-xs text-slate-500 leading-relaxed">
        Files are sent to our server-side Gemini extraction route and are not permanently stored inside Firestore documents (only structured invoice metadata and line items are saved). The scanning animation plays strictly during live extraction.
      </p>
    </div>
  );
};
