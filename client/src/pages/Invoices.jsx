import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { formatCurrency } from '../config/brand';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import { InvoiceCard } from '../features/invoices/InvoiceCard';
import {
  BatchInvoiceModal,
  SingleInvoiceModal,
  RecordPaymentModal,
  ProofSubmitModal,
  ProofReviewDrawer,
  ScreenshotLightbox,
} from '../features/invoices/InvoiceModals';
import {
  due,
  createRequestId,
  formatMonthInputToLabel,
  getDefaultDueDate,
  getCurrentMonthLabel,
  getTenantUserId,
  generatePDFReceipt,
} from '../features/invoices/invoiceUtils';
import {
  Card,
  StatCard,
  PageHeader,
  Button,
  Input,
  MonthPicker,
  CardGridSkeleton,
  ListSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
  EASE_OUT,
} from '../components/ui';
import { Receipt, Search, Plus, Zap, RefreshCw, CheckCircle2, Clock, Wallet } from 'lucide-react';

const PAGE_SIZE = 10;

export const Invoices = () => {
  const { user } = useAuth();
  const { settings } = useSettings();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';
  const isTenant = user?.role === 'tenant';

  const [invoices, setInvoices] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [isSingleOpen, setIsSingleOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [isProofOpen, setIsProofOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [reviewInvoice, setReviewInvoice] = useState(null);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [lightboxImage, setLightboxImage] = useState(null);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const [batchData, setBatchData] = useState(() => ({
    month: getCurrentMonthLabel(),
    electricityCharge: 500,
    maintenanceFee: 200,
    dueDate: getDefaultDueDate(10),
  }));

  const [singleData, setSingleData] = useState(() => ({
    tenantId: '',
    month: getCurrentMonthLabel(),
    baseRent: 7500,
    electricityCharge: 400,
    maintenanceFee: 200,
    messFee: 0,
    lateFee: 0,
    discount: 0,
    dueDate: getDefaultDueDate(10),
  }));

  const [payData, setPayData] = useState({ requestId: '', paymentMode: 'Cash', transactionId: '', amountPaid: '' });
  const [proofData, setProofData] = useState({ paymentMode: 'UPI', transactionId: '', screenshotUrl: '', amountPaid: 0, notes: '' });

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [invRes, tenRes] = await Promise.all([
        api.getAll('/invoices'),
        isAdmin ? api.getAll('/tenants?status=active').catch(() => ({ data: { data: [] } })) : Promise.resolve(null),
      ]);
      if (invRes.data?.success) setInvoices(invRes.data.data || []);
      if (tenRes?.data?.success) {
        const list = tenRes.data.data || [];
        setTenants(list);
        if (list.length > 0) {
          setSingleData((prev) =>
            prev.tenantId ? prev : { ...prev, tenantId: getTenantUserId(list[0]), baseRent: list[0].monthlyRent ?? 7500 }
          );
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load invoices.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const nonCancelled = invoices.filter((i) => i.status !== 'cancelled');
  const totalBilled = nonCancelled.reduce((sum, i) => sum + (i.totalAmount || 0), 0);
  const totalPending = nonCancelled.reduce((sum, i) => sum + Math.round(due(i) * 100), 0) / 100;
  const totalCollected = Math.round((totalBilled - totalPending) * 100) / 100;
  const collectionPct = totalBilled > 0 ? Math.min(100, Math.round((totalCollected / totalBilled) * 100)) : 0;
  const underReviewCount = nonCancelled.filter((i) => i.status === 'payment_under_review' || i.paymentProof?.status === 'pending').length;

  const filteredInvoices = invoices.filter((i) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (i.tenantName || '').toLowerCase().includes(q) ||
      String(i.roomNumber || '').toLowerCase().includes(q) ||
      (i.month || '').toLowerCase().includes(q) ||
      (i.transactionId || '').toLowerCase().includes(q) ||
      (i.paymentProof?.transactionId || '').toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'payment_under_review'
        ? i.status === 'payment_under_review' || i.paymentProof?.status === 'pending'
        : i.status === statusFilter);
    const monthLabel = formatMonthInputToLabel(monthFilter).toLowerCase();
    const matchesMonth =
      monthFilter === 'all' ||
      (i.month || '').toLowerCase().includes(monthFilter.toLowerCase()) ||
      Boolean(monthLabel && (i.month || '').toLowerCase().includes(monthLabel));
    return matchesSearch && matchesStatus && matchesMonth;
  });

  const safePage = Math.min(currentPage, Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE)));
  const pageItems = filteredInvoices.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Keep editable numeric strings intact until form validation has passed.
  const invoicePayload = (data) => {
    const payload = { ...data };
    for (const key of ['baseRent', 'electricityCharge', 'maintenanceFee', 'messFee', 'lateFee', 'discount']) {
      if (key in data) payload[key] = Number(data[key]);
    }
    return payload;
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      const res = await api.post('/invoices/generate-monthly', invoicePayload(batchData));
      toast.success(res.data?.message || 'Monthly invoices generated');
      setIsBatchOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Batch generation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await api.post('/invoices', invoicePayload(singleData));
      toast.success('Invoice created');
      setIsSingleOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Invoice creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPay = (inv) => {
    setSelectedInvoice(inv);
    setPayData({ requestId: createRequestId(), paymentMode: 'Cash', transactionId: '', amountPaid: due(inv) });
    setModalError('');
    setIsPayOpen(true);
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await api.patch(`/invoices/${selectedInvoice._id}/pay`, payData);
      toast.success('Payment recorded');
      setIsPayOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Payment recording failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenProof = (inv) => {
    setSelectedInvoice(inv);
    setProofData({ paymentMode: 'UPI', transactionId: '', screenshotUrl: '', amountPaid: due(inv), notes: '' });
    setModalError('');
    setIsProofOpen(true);
  };

  const handleProofFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setModalError('Upload a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > 3.5 * 1024 * 1024) {
      setModalError('Please choose an image under 3.5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProofData((prev) => ({ ...prev, screenshotUrl: reader.result }));
      setModalError('');
    };
    reader.readAsDataURL(file);
  };

  const handleProofSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await api.post(`/invoices/${selectedInvoice._id}/submit-proof`, proofData);
      toast.success('Payment proof submitted for review');
      setIsProofOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to submit proof');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenReview = async (inv) => {
    setReviewInvoice(inv);
    setIsRejecting(false);
    setRejectionReason('');
    setModalError('');
    setIsReviewOpen(true);
    try {
      const res = await api.get(`/invoices/${inv._id}`);
      if (res.data?.data) setReviewInvoice(res.data.data);
    } catch {
      setModalError('Could not load full payment proof details.');
    }
  };

  const handleReviewAction = async (action) => {
    if (action === 'reject' && !rejectionReason.trim()) {
      setModalError('Please enter a rejection reason.');
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      await api.patch(`/invoices/${reviewInvoice._id}/review-proof`, {
        proofVersion: reviewInvoice.__v,
        action,
        rejectionReason: rejectionReason.trim(),
      });
      toast.success(action === 'approve' ? 'Proof approved & receipt unlocked' : 'Proof rejected');
      setIsReviewOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to review proof');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/invoices/${deleteTargetId}`);
      toast.success('Invoice voided');
      setDeleteTargetId(null);
      fetchInvoices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to void invoice');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDownloadReceipt = async (inv) => {
    try {
      const res = await api.get(`/invoices/${inv._id}`);
      await generatePDFReceipt(res.data?.data || inv, settings);
    } catch {
      await generatePDFReceipt(inv, settings);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Billing & Receipts"
        title={isTenant ? 'My Invoices & Dues' : 'Rent & Invoicing'}
        subtitle={
          isTenant
            ? 'Pay monthly dues via UPI, submit payment screenshots, and download verified PDF receipts.'
            : 'Batch-generate monthly invoices, verify payment proofs, and track rent collections.'
        }
        actions={
          isAdmin && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setModalError('');
                  setIsSingleOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Single Invoice
              </Button>
              <Button
                onClick={() => {
                  setBatchData((prev) => ({
                    ...prev,
                    electricityCharge: settings?.defaultElectricityFee ?? prev.electricityCharge,
                    maintenanceFee: settings?.defaultMaintenanceFee ?? prev.maintenanceFee,
                  }));
                  setModalError('');
                  setIsBatchOpen(true);
                }}
              >
                <Zap className="w-4 h-4" />
                Batch Generate
              </Button>
            </>
          )
        }
      />

      {loading ? (
        <CardGridSkeleton count={3} className="lg:grid-cols-3" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Total Invoiced"
            numericValue={totalBilled}
            formatValue={(v) => formatCurrency(Math.round(v))}
            hint={`${nonCancelled.length} active bills`}
            icon={Receipt}
            tone="brand"
          />
          <StatCard
            label="Collected"
            numericValue={totalCollected}
            formatValue={(v) => formatCurrency(Math.round(v))}
            hint={`${collectionPct}% collection rate`}
            icon={CheckCircle2}
            tone="success"
            footer={
              <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-700" style={{ width: `${collectionPct}%` }} />
              </div>
            }
          />
          <StatCard
            label="Pending Dues"
            numericValue={totalPending}
            formatValue={(v) => formatCurrency(Math.round(v))}
            hint={underReviewCount > 0 ? `${underReviewCount} proof(s) awaiting review` : 'Balance remaining'}
            icon={underReviewCount > 0 ? Clock : Wallet}
            tone={totalPending > 0 ? 'warning' : 'success'}
          />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={fetchInvoices} />}

      {/* Filter Bar */}
      <Card className="p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
          <Input
            type="text"
            aria-label="Search invoices"
            placeholder="Search resident, room, month, UTR..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className="pl-10 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MonthPicker
            ariaLabel="Filter by month"
            placeholder="All months"
            value={monthFilter === 'all' ? '' : monthFilter}
            onChange={(ym) => { setMonthFilter(ym || 'all'); setCurrentPage(1); }}
          />
          <GlidingTabs
            layoutId="invoices-status-tab"
            className="status-filters invoice-filters"
            value={statusFilter}
            onChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}
            items={[
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'payment_under_review', label: 'Review' },
              { id: 'partially_paid', label: 'Partial' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'paid', label: 'Paid' },
            ]}
          />
          <Button variant="secondary" size="icon" onClick={fetchInvoices} aria-label="Reload invoices">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {loading ? (
        <ListSkeleton rows={5} />
      ) : pageItems.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No invoices found"
          description={isAdmin ? 'Generate monthly rent invoices or adjust your filters.' : 'No rent invoices match this filter.'}
        />
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {pageItems.map((inv) => (
              <motion.div
                layout="position"
                key={inv._id}
                initial={{ opacity: 0, y: 8, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
              >
                <InvoiceCard
                  inv={inv}
                  isAdmin={isAdmin}
                  isStaff={isStaff}
                  isTenant={isTenant}
                  settings={settings}
                  onOpenProof={handleOpenProof}
                  onOpenReview={handleOpenReview}
                  onOpenPay={handleOpenPay}
                  onDownloadReceipt={handleDownloadReceipt}
                  onDelete={setDeleteTargetId}
                />
              </motion.div>
            ))}
          </AnimatePresence>
          <Pagination currentPage={safePage} totalItems={filteredInvoices.length} pageSize={PAGE_SIZE} onPageChange={setCurrentPage} />
        </div>
      )}

      <BatchInvoiceModal
        isOpen={isBatchOpen}
        onClose={() => setIsBatchOpen(false)}
        batchData={batchData}
        setBatchData={setBatchData}
        onSubmit={handleBatchSubmit}
        submitting={submitting}
        error={modalError}
      />

      <SingleInvoiceModal
        isOpen={isSingleOpen}
        onClose={() => setIsSingleOpen(false)}
        tenants={tenants}
        singleData={singleData}
        setSingleData={setSingleData}
        onSubmit={handleSingleSubmit}
        submitting={submitting}
        error={modalError}
      />

      <RecordPaymentModal
        isOpen={isPayOpen}
        onClose={() => setIsPayOpen(false)}
        invoice={selectedInvoice}
        payData={payData}
        setPayData={setPayData}
        onSubmit={handlePaySubmit}
        submitting={submitting}
        error={modalError}
      />

      <ProofSubmitModal
        isOpen={isProofOpen}
        onClose={() => setIsProofOpen(false)}
        invoice={selectedInvoice}
        proofData={proofData}
        setProofData={setProofData}
        onFileChange={handleProofFileChange}
        onSubmit={handleProofSubmit}
        onPreview={setLightboxImage}
        submitting={submitting}
        error={modalError}
      />

      <ProofReviewDrawer
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        invoice={reviewInvoice}
        isAdmin={isAdmin}
        isRejecting={isRejecting}
        setIsRejecting={setIsRejecting}
        rejectionReason={rejectionReason}
        setRejectionReason={setRejectionReason}
        onReviewAction={handleReviewAction}
        onPreview={setLightboxImage}
        submitting={submitting}
        error={modalError}
      />

      <ScreenshotLightbox src={lightboxImage} onClose={() => setLightboxImage(null)} />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetId)}
        title="Void Unpaid Invoice?"
        message="This marks the invoice as cancelled and frees its billing period for regeneration. Paid invoices cannot be voided."
        confirmLabel="Void Invoice"
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};

export default Invoices;
