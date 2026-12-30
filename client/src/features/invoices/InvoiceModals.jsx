import { useDialogFocus } from '../../components/ui/useDialogFocus';
import React from 'react';
import {
  Zap,
  Plus,
  CreditCard,
  ShieldCheck,
  AlertCircle,
  Upload,
  Check,
  Trash2,
  X,
  Image,
  CheckCircle2,
} from 'lucide-react';
import { formatCurrency, formatDate } from '../../config/brand';
import { Modal, Drawer, FormField, Input, Select, Textarea, Button, Badge, MonthPicker } from '../../components/ui';
import { due, formatLabelToMonthInput, formatMonthInputToLabel, getTenantUserId } from './invoiceUtils';

const ErrorAlert = ({ message }) =>
  message ? (
    <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  ) : null;

export const BatchInvoiceModal = ({ isOpen, onClose, batchData, setBatchData, onSubmit, submitting, error }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    busy={submitting}
    icon={Zap}
    title="Batch Generate Monthly Invoices"
    subtitle="Creates rent bills for every active and notice-period resident."
    footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button type="submit" form="batch-invoice-form" loading={submitting}>Generate Invoices</Button>
      </>
    }
  >
    <form id="batch-invoice-form" onSubmit={onSubmit} className="space-y-4">
      <ErrorAlert message={error} />
      <FormField label="Billing Month" required hint={`Will generate for: ${batchData.month}`}>
        <MonthPicker
          clearable={false}
          ariaLabel="Batch billing month"
          placeholder="Select month"
          value={formatLabelToMonthInput(batchData.month)}
          onChange={(ym) => { if (ym) setBatchData({ ...batchData, month: formatMonthInputToLabel(ym) }); }}
          className="w-full"
        />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Electricity (₹ / tenant)">
          <Input type="number" step="0.01" min={0} value={batchData.electricityCharge} onChange={(e) => setBatchData({ ...batchData, electricityCharge: e.target.value })} />
        </FormField>
        <FormField label="Maintenance (₹ / tenant)">
          <Input type="number" step="0.01" min={0} value={batchData.maintenanceFee} onChange={(e) => setBatchData({ ...batchData, maintenanceFee: e.target.value })} />
        </FormField>
      </div>
      <FormField label="Payment Due Date" required>
        <Input type="date" required value={batchData.dueDate} onChange={(e) => setBatchData({ ...batchData, dueDate: e.target.value })} />
      </FormField>
    </form>
  </Modal>
);

export const SingleInvoiceModal = ({ isOpen, onClose, tenants, singleData, setSingleData, onSubmit, submitting, error }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    busy={submitting}
    icon={Plus}
    title="Create Single Invoice"
    subtitle="Issue a custom rent invoice for an individual resident."
    footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button type="submit" form="single-invoice-form" loading={submitting} disabled={!singleData.tenantId}>
          Create Invoice
        </Button>
      </>
    }
  >
    <form id="single-invoice-form" onSubmit={onSubmit} className="space-y-4">
      <ErrorAlert message={error} />
      <FormField label="Resident" required>
        <Select
          required
          value={singleData.tenantId}
          onChange={(e) => {
            const target = tenants.find((t) => getTenantUserId(t) === e.target.value);
            setSingleData({ ...singleData, tenantId: e.target.value, baseRent: target?.monthlyRent ?? 7500 });
          }}
        >
          {tenants.length === 0 && <option value="">No active residents</option>}
          {tenants.map((t) => (
            <option key={t._id} value={getTenantUserId(t)}>
              {t.name} (Room #{t.roomNumber})
            </option>
          ))}
        </Select>
      </FormField>

      <div className="grid grid-cols-2 gap-4">
        <FormField label="Billing Month" required>
          <MonthPicker
            clearable={false}
            ariaLabel="Invoice billing month"
            placeholder="Select month"
            value={formatLabelToMonthInput(singleData.month)}
            onChange={(ym) => { if (ym) setSingleData({ ...singleData, month: formatMonthInputToLabel(ym) }); }}
            className="w-full"
          />
        </FormField>
        <FormField label="Base Rent (₹)" required>
          <Input type="number" step="0.01" required min={0} value={singleData.baseRent} onChange={(e) => setSingleData({ ...singleData, baseRent: e.target.value })} />
        </FormField>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <FormField label="Electricity (₹)">
          <Input type="number" step="0.01" min={0} value={singleData.electricityCharge} onChange={(e) => setSingleData({ ...singleData, electricityCharge: e.target.value })} />
        </FormField>
        <FormField label="Maintenance (₹)">
          <Input type="number" step="0.01" min={0} value={singleData.maintenanceFee} onChange={(e) => setSingleData({ ...singleData, maintenanceFee: e.target.value })} />
        </FormField>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <FormField label="Mess (₹)">
          <Input type="number" step="0.01" min={0} value={singleData.messFee} onChange={(e) => setSingleData({ ...singleData, messFee: e.target.value })} />
        </FormField>
        <FormField label="Late Fee (₹)">
          <Input type="number" step="0.01" min={0} value={singleData.lateFee} onChange={(e) => setSingleData({ ...singleData, lateFee: e.target.value })} />
        </FormField>
        <FormField label="Discount (₹)">
          <Input type="number" step="0.01" min={0} value={singleData.discount} onChange={(e) => setSingleData({ ...singleData, discount: e.target.value })} />
        </FormField>
      </div>

      <FormField label="Due Date" required>
        <Input type="date" required value={singleData.dueDate} onChange={(e) => setSingleData({ ...singleData, dueDate: e.target.value })} />
      </FormField>
    </form>
  </Modal>
);

export const RecordPaymentModal = ({ isOpen, onClose, invoice, payData, setPayData, onSubmit, submitting, error }) => {
  if (!invoice) return null;
  const maxAmount = due(invoice);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      busy={submitting}
      icon={CreditCard}
      title="Record Offline Payment"
      subtitle={`${invoice.month} · Room #${invoice.roomNumber}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button variant="success" type="submit" form="record-pay-form" loading={submitting}>
            Confirm Payment
          </Button>
        </>
      }
    >
      <form id="record-pay-form" onSubmit={onSubmit} className="space-y-4">
        <ErrorAlert message={error} />
        <div className="p-4 rounded-xl bg-surface-muted/70 border border-line text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">Outstanding Balance</p>
          <p className="font-display text-3xl font-extrabold text-ink tabular-nums mt-1">{formatCurrency(maxAmount)}</p>
          <p className="text-xs text-ink-muted mt-1">{invoice.tenantName}</p>
        </div>

        <FormField label="Amount Received (₹)" required hint="Supports full or partial installments">
          <Input
            type="number"
            min="0.01"
            step="0.01"
            max={maxAmount}
            required
            value={payData.amountPaid}
            onChange={(e) => setPayData({ ...payData, amountPaid: e.target.value })}
          />
        </FormField>

        <FormField label="Payment Mode" required>
          <Select value={payData.paymentMode} onChange={(e) => setPayData({ ...payData, paymentMode: e.target.value })}>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Card">Card</option>
            <option value="Cheque">Cheque</option>
            <option value="Other">Other</option>
          </Select>
        </FormField>

        <FormField label="Receipt / UTR Reference" hint="Required for non-cash payments and partial installments">
          <Input
            required={payData.paymentMode !== 'Cash' || Number(payData.amountPaid) < maxAmount}
            value={payData.transactionId}
            onChange={(e) => setPayData({ ...payData, transactionId: e.target.value })}
            placeholder="e.g. Receipt # or UTR"
          />
        </FormField>
      </form>
    </Modal>
  );
};

export const ProofSubmitModal = ({
  isOpen,
  onClose,
  invoice,
  proofData,
  setProofData,
  onFileChange,
  onSubmit,
  onPreview,
  submitting,
  error,
}) => {
  if (!invoice) return null;
  const amountDue = due(invoice);
  const isCash = proofData.paymentMode === 'Cash';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      busy={submitting}
      icon={CreditCard}
      title={invoice.paymentProof?.status === 'rejected' ? 'Re-submit Payment Proof' : 'Submit Payment Proof'}
      subtitle="Upload your transaction screenshot for admin verification."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
          {!isCash && (
            <Button
              variant="success"
              type="submit"
              form="submit-proof-form"
              loading={submitting}
              disabled={!proofData.transactionId.trim() || !proofData.screenshotUrl}
            >
              Submit for Review
            </Button>
          )}
        </>
      }
    >
      <form id="submit-proof-form" onSubmit={onSubmit} className="space-y-4">
        <ErrorAlert message={error} />

        <div className="p-4 rounded-xl bg-surface-muted/70 border border-line flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-ink">{invoice.month} · Room #{invoice.roomNumber}</p>
            <p className="text-xs text-ink-muted">{invoice.tenantName}</p>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-ink-subtle block">Exact Amount Due</span>
            <span className="font-display text-2xl font-extrabold text-brand tabular-nums">{formatCurrency(amountDue)}</span>
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-ink-muted mb-2">Payment Mode</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {['UPI', 'Bank Transfer', 'Card', 'Cash'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setProofData({ ...proofData, paymentMode: mode })}
                aria-pressed={proofData.paymentMode === mode}
                className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all ${
                  proofData.paymentMode === mode
                    ? 'bg-brand-soft border-brand/40 text-brand'
                    : 'bg-surface border-line text-ink-muted hover:border-line-strong'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {isCash ? (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-bold">Pay cash in person</p>
            <p>Please hand {formatCurrency(amountDue)} directly to the PG Admin. They will record it and unlock your receipt immediately.</p>
          </div>
        ) : (
          <>
            <div className="p-3 rounded-xl bg-brand-soft/60 border border-brand/20 text-xs text-ink-muted flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
              <span>Pay via GPay, PhonePe, Paytm, or NetBanking, then upload a clear screenshot showing the UTR / Transaction ID.</span>
            </div>

            <FormField label="Transaction ID / UTR Reference" required>
              <Input
                required
                value={proofData.transactionId}
                onChange={(e) => setProofData({ ...proofData, transactionId: e.target.value })}
                placeholder="e.g. 423589123456"
                className="font-mono text-xs"
              />
            </FormField>

            <div>
              <p className="text-xs font-semibold text-ink-muted mb-1.5">
                Screenshot Proof <span className="text-rose-500">*</span>
              </p>
              {proofData.screenshotUrl ? (
                <div className="p-3 rounded-xl border border-line bg-surface-muted/40 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Screenshot attached
                    </span>
                    <button
                      type="button"
                      onClick={() => setProofData({ ...proofData, screenshotUrl: '' })}
                      className="text-rose-600 dark:text-rose-400 font-semibold inline-flex items-center gap-1 hover:underline"
                    >
                      <Trash2 className="w-3 h-3" /> Remove
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPreview(proofData.screenshotUrl)}
                    className="w-full max-h-48 overflow-hidden rounded-lg bg-[#0B1210] flex items-center justify-center"
                    aria-label="Enlarge payment screenshot"
                  >
                    <img src={proofData.screenshotUrl} alt="Uploaded payment proof preview" className="max-h-48 w-auto object-contain" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center focus-within:ring-2 focus-within:ring-brand p-6 border-2 border-dashed border-line-strong hover:border-brand rounded-xl bg-surface-muted/40 cursor-pointer transition-colors">
                  <Upload className="w-7 h-7 text-ink-subtle mb-2" />
                  <span className="text-xs font-semibold text-ink">Click to upload payment screenshot</span>
                  <span className="text-[11px] text-ink-subtle mt-1">PNG, JPG, or WEBP (up to 3.5 MB)</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Upload payment screenshot" onChange={onFileChange} />
                </label>
              )}
            </div>

            <FormField label="Note (optional)">
              <Input
                value={proofData.notes}
                onChange={(e) => setProofData({ ...proofData, notes: e.target.value })}
                placeholder="e.g. Paid from family account"
              />
            </FormField>
          </>
        )}
      </form>
    </Modal>
  );
};

export const ProofReviewDrawer = ({
  isOpen,
  onClose,
  invoice,
  isAdmin,
  isRejecting,
  setIsRejecting,
  rejectionReason,
  setRejectionReason,
  onReviewAction,
  onPreview,
  submitting,
  error,
}) => {
  if (!invoice) return null;
  const proof = invoice.paymentProof || {};
  const amountClaimed = proof.amountPaid || due(invoice);

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      busy={submitting}
      title={isAdmin ? 'Review Payment Proof' : 'Submitted Payment Proof'}
      subtitle={`${invoice.tenantName} · ${invoice.month} · Room #${invoice.roomNumber}`}
      footer={
        isAdmin && proof.status === 'pending' ? (
          isRejecting ? (
            <>
              <Button variant="secondary" onClick={() => setIsRejecting(false)} disabled={submitting}>Back</Button>
              <Button variant="danger" onClick={() => onReviewAction('reject')} loading={submitting} disabled={!rejectionReason.trim()}>
                Confirm Rejection
              </Button>
            </>
          ) : (
            <>
              <Button variant="danger-soft" onClick={() => setIsRejecting(true)} disabled={submitting}>
                <X className="w-4 h-4" /> Reject
              </Button>
              <Button variant="success" onClick={() => onReviewAction('approve')} loading={submitting}>
                <CheckCircle2 className="w-4 h-4" /> Approve &amp; Issue Receipt
              </Button>
            </>
          )
        ) : (
          <Button variant="secondary" onClick={onClose}>Close</Button>
        )
      }
    >
      <div className="space-y-5">
        <ErrorAlert message={error} />

        <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-surface-muted/60 border border-line text-xs">
          <div>
            <span className="text-ink-subtle block">Amount Claimed</span>
            <span className="font-display text-lg font-extrabold text-ink tabular-nums">{formatCurrency(amountClaimed)}</span>
          </div>
          <div>
            <span className="text-ink-subtle block">Payment Mode</span>
            <Badge tone="brand" dot={false} className="mt-1">{proof.paymentMode || invoice.paymentMode}</Badge>
          </div>
          <div className="col-span-2 pt-2 border-t border-line">
            <span className="text-ink-subtle block mb-1">Transaction ID / UTR</span>
            <code className="block px-3 py-2 rounded-lg bg-surface border border-line font-mono text-xs font-bold text-ink select-all">
              {proof.transactionId || invoice.transactionId || 'N/A'}
            </code>
          </div>
          <div>
            <span className="text-ink-subtle block">Submitted</span>
            <span className="font-medium text-ink">{proof.submittedAt ? formatDate(proof.submittedAt) : '—'}</span>
          </div>
          <div>
            <span className="text-ink-subtle block">Invoice Balance</span>
            <span className="font-bold text-ink tabular-nums">{formatCurrency(due(invoice))}</span>
          </div>
          {(proof.notes || invoice.notes) && (
            <div className="col-span-2 pt-2 border-t border-line">
              <span className="text-ink-subtle block mb-0.5">Resident Note</span>
              <p className="text-ink italic">&ldquo;{proof.notes || invoice.notes}&rdquo;</p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink inline-flex items-center gap-1.5">
              <Image className="w-4 h-4 text-brand" /> Transaction Screenshot
            </span>
            {proof.screenshotUrl && (
              <button type="button" onClick={() => onPreview(proof.screenshotUrl)} className="text-xs font-semibold text-brand hover:underline">
                Open fullscreen
              </button>
            )}
          </div>
          {proof.screenshotUrl ? (
            <button
              type="button"
              onClick={() => onPreview(proof.screenshotUrl)}
              className="w-full rounded-2xl border border-line bg-[#0B1210] overflow-hidden flex items-center justify-center min-h-[220px]"
              aria-label="Inspect full-size payment screenshot"
            >
              <img src={proof.screenshotUrl} alt="Transaction screenshot proof" className="max-h-96 w-auto object-contain" />
            </button>
          ) : (
            <div className="p-8 rounded-2xl border border-dashed border-line text-center text-xs text-ink-subtle">
              Loading screenshot proof…
            </div>
          )}
        </div>

        {isRejecting && (
          <FormField label="Rejection Reason" required hint="Sent to the resident so they can resubmit valid proof.">
            <Textarea
              rows={3}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. UTR number does not match bank statement or screenshot is blurry."
            />
          </FormField>
        )}
      </div>
    </Drawer>
  );
};

export const ScreenshotLightbox = ({ src, onClose }) => {
  const panelRef = useDialogFocus(Boolean(src), onClose);
  return src ? (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label="Payment screenshot preview"
      className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sd-fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close fullscreen image"
        className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
      >
        <X className="w-5 h-5" />
      </button>
      <img
        src={src}
        alt="Full transaction screenshot"
        className="max-h-[90vh] max-w-[95vw] rounded-xl shadow-2xl object-contain"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  ) : null;
};
