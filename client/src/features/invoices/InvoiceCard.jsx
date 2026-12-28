import React from 'react';
import {
  CheckCircle2,
  Clock,
  Receipt,
  Zap,
  CreditCard,
  MessageCircle,
  ShieldCheck,
  Eye,
  Download,
  Trash2,
  AlertTriangle,
  Image,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../config/brand';
import { Card, Badge, StatusBadge, Button } from '../../components/ui';
import { due, getUpiPayUrl, getWhatsAppReminderUrl } from './invoiceUtils';

export const InvoiceCard = ({
  inv,
  isAdmin,
  isStaff,
  isTenant,
  settings,
  onOpenProof,
  onOpenReview,
  onOpenPay,
  onDownloadReceipt,
  onDelete,
}) => {
  const isPaid = inv.status === 'paid';
  const isCancelled = inv.status === 'cancelled';
  const isUnderReview = !isPaid && !isCancelled && (inv.status === 'payment_under_review' || inv.paymentProof?.status === 'pending');
  const isRejectedProof = !isPaid && !isCancelled && !isUnderReview && inv.paymentProof?.status === 'rejected';
  const remaining = due(inv);
  const hasPartialPaid = !isPaid && (inv.paidPaise > 0 || inv.amountPaid > 0);
  const upiUrl = getUpiPayUrl(inv, settings);

  const iconTone = isPaid
    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
    : isUnderReview
    ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
    : isRejectedProof || inv.status === 'overdue'
    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
    : 'bg-surface-muted text-ink-muted';

  const totalColor = isPaid
    ? 'text-emerald-600 dark:text-emerald-400'
    : inv.status === 'overdue'
    ? 'text-rose-600 dark:text-rose-400'
    : isCancelled
    ? 'text-ink-subtle line-through'
    : 'text-ink';

  const accentRail = isPaid
    ? 'border-l-[3px] border-l-emerald-500'
    : isUnderReview
    ? 'border-l-[3px] border-l-amber-500'
    : isRejectedProof || inv.status === 'overdue'
    ? 'border-l-[3px] border-l-rose-500'
    : isCancelled
    ? 'border-l-[3px] border-l-line-strong'
    : 'border-l-[3px] border-l-brand';

  return (
    <Card hover className={`p-5 space-y-4 ${accentRail}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left Details */}
        <div className="flex items-start gap-3.5 min-w-0">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
            {isPaid ? <CheckCircle2 className="w-5 h-5" /> : isUnderReview ? <Clock className="w-5 h-5" /> : <Receipt className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-ink">{inv.month}</h3>
              <Badge tone="brand" dot={false}>Room #{inv.roomNumber}</Badge>
              <StatusBadge
                status={isUnderReview ? 'payment_under_review' : isRejectedProof ? 'overdue' : inv.status}
                label={isUnderReview ? 'Under Review' : isRejectedProof ? 'Proof Rejected' : undefined}
              />
            </div>

            <p className="text-xs text-ink-muted mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Resident: <strong className="text-ink">{inv.tenantName}</strong></span>
              <span>•</span>
              <span>Due {formatDate(inv.dueDate)}</span>
              {inv.paidDate && <span>• Paid {formatDate(inv.paidDate)}</span>}
              {inv.paymentMode && inv.paymentMode !== 'Pending' && (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">• {inv.paymentMode}</span>
              )}
              {inv.transactionId && <span className="font-mono text-[11px] text-ink-subtle">• {inv.transactionId}</span>}
            </p>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-ink-subtle tabular-nums">
              <span>Rent: <strong className="text-ink-muted">{formatCurrency(inv.baseRent)}</strong></span>
              <span>+ Elec: <strong className="text-ink-muted">{formatCurrency(inv.electricityCharge || 0)}</strong></span>
              <span>+ Maint: <strong className="text-ink-muted">{formatCurrency(inv.maintenanceFee || 0)}</strong></span>
              {inv.messFee > 0 && <span>+ Mess: <strong className="text-ink-muted">{formatCurrency(inv.messFee)}</strong></span>}
              {inv.lateFee > 0 && <span>+ Late: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(inv.lateFee)}</strong></span>}
              {inv.discount > 0 && <span>− Disc: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(inv.discount)}</strong></span>}
            </div>
          </div>
        </div>

        {/* Right Amount + Actions */}
        <div className="flex flex-col sm:flex-row lg:flex-row sm:items-center justify-between lg:justify-end gap-4 border-t lg:border-t-0 pt-3 lg:pt-0 border-line shrink-0">
          <div className="text-left sm:text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-subtle block">Total</span>
            <span className={`font-display text-xl font-bold tabular-nums ${totalColor}`}>
              {formatCurrency(inv.totalAmount)}
            </span>
            {hasPartialPaid && (
              <span className="block text-xs font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                Due {formatCurrency(remaining)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isTenant && !isPaid && !isCancelled && !isUnderReview && upiUrl && (
              <a href={upiUrl}>
                <Button variant="secondary" size="xs">
                  <Zap className="w-3.5 h-3.5 text-brand" />
                  Pay via UPI
                </Button>
              </a>
            )}
            {isTenant && !isPaid && !isCancelled && !isUnderReview && (
              <Button variant="success" size="xs" onClick={() => onOpenProof(inv)}>
                <CreditCard className="w-3.5 h-3.5" />
                {isRejectedProof ? 'Re-submit Proof' : 'Pay & Submit Proof'}
              </Button>
            )}
            {isTenant && isUnderReview && (
              <Button variant="secondary" size="xs" onClick={() => onOpenReview(inv)}>
                <Eye className="w-3.5 h-3.5" />
                View Proof
              </Button>
            )}

            {(isAdmin || isStaff) && !isPaid && !isCancelled && (
              <a href={getWhatsAppReminderUrl(inv, settings)} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" size="xs" title="Send WhatsApp Reminder">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  Remind
                </Button>
              </a>
            )}

            {isAdmin && isUnderReview && (
              <Button size="xs" onClick={() => onOpenReview(inv)}>
                <ShieldCheck className="w-3.5 h-3.5" />
                Review Proof
              </Button>
            )}

            {isAdmin && !isPaid && !isCancelled && !isUnderReview && (
              <Button variant="success" size="xs" onClick={() => onOpenPay(inv)}>
                <CreditCard className="w-3.5 h-3.5" />
                Record Payment
              </Button>
            )}

            {isPaid ? (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => onDownloadReceipt(inv)}
                title="Download Official PDF Receipt"
              >
                <Download className="w-3.5 h-3.5 text-brand" />
                PDF Receipt
              </Button>
            ) : !isCancelled ? (
              <Button variant="secondary" size="xs" disabled title={isUnderReview ? 'Receipt unlocks once Admin approves payment' : 'Available once paid'}>
                <Download className="w-3.5 h-3.5" />
                {isUnderReview ? 'Pending Approval' : 'Receipt Locked'}
              </Button>
            ) : null}

            {isAdmin && ['pending', 'overdue'].includes(inv.status) && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onDelete(inv._id)}
                title="Void Invoice"
                aria-label={`Void invoice ${inv.month} for ${inv.tenantName}`}
                className="hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Contextual Status Banners */}
      {isUnderReview && (
        <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-900 dark:text-amber-200">
                {inv.paymentProof?.paymentMode || 'UPI'} Proof Submitted · UTR:{' '}
                <span className="font-mono">{inv.paymentProof?.transactionId || 'Pending'}</span>
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-0.5">
                {isTenant
                  ? 'Awaiting admin verification. Your official PDF receipt will unlock once approved.'
                  : `Claimed amount: ${formatCurrency(inv.paymentProof?.amountPaid || remaining)}. Open review drawer to inspect screenshot.`}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="xs" onClick={() => onOpenReview(inv)} className="self-start sm:self-auto">
            <Image className="w-3.5 h-3.5" />
            View Proof
          </Button>
        </div>
      )}

      {isRejectedProof && (
        <div className="p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-rose-900 dark:text-rose-200">Previous Payment Proof Rejected</p>
            <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
              Reason: &ldquo;{inv.paymentProof?.rejectionReason || 'Details could not be verified'}&rdquo;
            </p>
          </div>
        </div>
      )}
    </Card>
  );
};
