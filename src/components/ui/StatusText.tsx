import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, XCircle } from 'lucide-react';
import type { InvoiceStatus } from '../../lib/types';

export const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  approved: {
    label: 'Approved',
    colorClass: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  pending_review: {
    label: 'Pending review',
    colorClass: 'text-amber-700',
    Icon: Clock,
  },
  flagged: {
    label: 'Needs attention',
    colorClass: 'text-red-700',
    Icon: AlertTriangle,
  },
  rejected: {
    label: 'Rejected',
    colorClass: 'text-slate-600',
    Icon: XCircle,
  },
};

export const InvoiceStatusText: React.FC<{ status: InvoiceStatus }> = ({ status }) => {
  const meta = INVOICE_STATUS_META[status] ?? INVOICE_STATUS_META.pending_review;
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {meta.label}
    </span>
  );
};
