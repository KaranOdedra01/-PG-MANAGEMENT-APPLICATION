import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { 
  Receipt, DollarSign, Download, CheckCircle2, Clock, AlertCircle, 
  Search, Plus, Layers, Calendar, CreditCard, User, DoorOpen, 
  Trash2, RefreshCw, X, Send, Zap, Upload, Image, Eye, Check,
  AlertTriangle, ShieldCheck, FileCheck, ExternalLink, HelpCircle 
} from 'lucide-react';

const formatMonthInputToLabel = (yyyyMm) => {
  if (!yyyyMm || yyyyMm === 'all') return '';
  const parts = yyyyMm.split('-');
  if (parts.length !== 2) return yyyyMm;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
  return date.toLocaleString('default', { month: 'long', year: 'numeric' });
};

const formatLabelToMonthInput = (label) => {
  if (!label) return '';
  const date = new Date(label);
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

const getTenantUserId = (t) => {
  if (!t) return '';
  if (typeof t.userId === 'object' && t.userId?._id) return t.userId._id;
  return t.userId || t._id;
};

export const Invoices = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';
  const isTenant = user?.role === 'tenant';

  const [invoices, setInvoices] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');

  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Tenant Payment Proof Submission State
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [proofData, setProofData] = useState({
    paymentMode: 'UPI',
    transactionId: '',
    screenshotUrl: '',
    amountPaid: 0,
    notes: ''
  });

  // Admin Payment Proof Review State
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewInvoice, setReviewInvoice] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Lightbox Modal for Fullscreen Screenshot
  const [lightboxImage, setLightboxImage] = useState(null);

  const [batchData, setBatchData] = useState({
    month: 'September 2026',
    electricityCharge: 500,
    maintenanceFee: 200,
    dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  });

  const [singleData, setSingleData] = useState({
    tenantId: '',
    month: 'September 2026',
    baseRent: 7500,
    electricityCharge: 400,
    maintenanceFee: 200,
    messFee: 0,
    lateFee: 0,
    discount: 0,
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  });

  const [payData, setPayData] = useState({
    paymentMode: 'Cash',
    transactionId: '',
    amountPaid: ''
  });

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const res = await api.get('/invoices');
      if (res.data?.success) setInvoices(res.data.data);

      if (isAdmin) {
        const tRes = await api.get('/tenants');
        if (tRes.data?.success) {
          const active = tRes.data.data.filter(t => t.status === 'active');
          setTenants(active);
          if (active.length > 0 && !singleData.tenantId) {
            setSingleData(prev => ({
              ...prev,
              tenantId: getTenantUserId(active[0]),
              baseRent: active[0].monthlyRent || 7500
            }));
          }
        }
      }
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [user]);

  const totalBilled = invoices.reduce((sum, i) => sum + (i.totalAmount || 0), 0);
  const totalCollected = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + (i.totalAmount || 0), 0);
  const totalPending = invoices.filter(i => i.status !== 'paid').reduce((sum, i) => sum + (i.totalAmount || 0), 0);
  const paidCount = invoices.filter(i => i.status === 'paid').length;
  const pendingCount = invoices.filter(i => i.status !== 'paid').length;
  const underReviewCount = invoices.filter(i => i.status === 'payment_under_review' || i.paymentProof?.status === 'pending').length;

  const filteredInvoices = invoices.filter((i) => {
    const q = search.toLowerCase();
    const matchesSearch = 
      (i.tenantName && i.tenantName.toLowerCase().includes(q)) || 
      (i.roomNumber && i.roomNumber.includes(q)) ||
      (i.month && i.month.toLowerCase().includes(q)) ||
      (i.transactionId && i.transactionId.toLowerCase().includes(q)) ||
      (i.paymentProof?.transactionId && i.paymentProof.transactionId.toLowerCase().includes(q));
    const matchesStatus = statusFilter === 'all' || 
      (statusFilter === 'payment_under_review' 
        ? (i.status === 'payment_under_review' || i.paymentProof?.status === 'pending')
        : i.status === statusFilter);
    const monthLabel = formatMonthInputToLabel(monthFilter).toLowerCase();
    const matchesMonth = monthFilter === 'all' || 
      (i.month && (
        i.month.toLowerCase().includes(monthFilter.toLowerCase()) ||
        (monthLabel && i.month.toLowerCase().includes(monthLabel))
      ));
    return matchesSearch && matchesStatus && matchesMonth;
  });

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await api.post('/invoices/generate-monthly', batchData);
      setIsBatchModalOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Batch generation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await api.post('/invoices', singleData);
      setIsSingleModalOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Invoice creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Admin/Staff Direct Payment Recording (Cash or direct offline)
  const handleOpenPayModal = (inv) => {
    setSelectedInvoice(inv);
    setPayData({
      paymentMode: 'Cash',
      transactionId: '',
      amountPaid: inv.totalAmount
    });
    setModalError('');
    setIsPayModalOpen(true);
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError('');
    try {
      await api.patch('/invoices/' + selectedInvoice._id + '/pay', payData);
      setIsPayModalOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Payment recording failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Tenant Submit Payment Proof Flow
  const handleOpenProofModal = (inv) => {
    setSelectedInvoice(inv);
    setProofData({
      paymentMode: 'UPI',
      transactionId: inv.transactionId || '',
      screenshotUrl: '',
      amountPaid: inv.totalAmount,
      notes: ''
    });
    setModalError('');
    setIsProofModalOpen(true);
  };

  const handleProofFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setModalError('Please upload an image file (PNG, JPG, JPEG, WEBP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setModalError('Screenshot file size must be under 8MB.');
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
    if (proofData.paymentMode === 'Cash') {
      setModalError('Cash payments must be made in-person directly to the warden or admin.');
      return;
    }
    if (!proofData.transactionId.trim()) {
      setModalError('Transaction ID / UTR reference number is required.');
      return;
    }
    if (!proofData.screenshotUrl) {
      setModalError('Please upload a screenshot of your successful transaction.');
      return;
    }

    setModalError('');
    setSubmitting(true);
    try {
      await api.post(`/invoices/${selectedInvoice._id}/submit-proof`, proofData);
      setIsProofModalOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Failed to submit payment proof');
    } finally {
      setSubmitting(false);
    }
  };

  // Admin Payment Proof Review Flow
  const handleOpenReviewModal = (inv) => {
    setReviewInvoice(inv);
    setIsRejecting(false);
    setRejectionReason('');
    setModalError('');
    setIsReviewModalOpen(true);
  };

  const handleReviewAction = async (action) => {
    if (action === 'reject' && !rejectionReason.trim()) {
      setModalError('Please enter a rejection reason to inform the resident.');
      return;
    }
    setSubmitting(true);
    setModalError('');
    try {
      await api.patch(`/invoices/${reviewInvoice._id}/review-proof`, {
        action,
        rejectionReason: rejectionReason.trim()
      });
      setIsReviewModalOpen(false);
      fetchInvoices();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Failed to update review status');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    try {
      await api.delete('/invoices/' + deleteTargetId);
      setDeleteTargetId(null);
      fetchInvoices();
    } catch (err) {
      alert('Failed to delete invoice');
    }
  };

  const generatePDFReceipt = (inv) => {
    if (inv.status !== 'paid') {
      alert('Official Tax Receipt can only be generated once the payment has been approved and marked as Paid by the admin.');
      return;
    }

    const doc = new jsPDF();
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, 210, 40, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('PG MANAGEMENT SYSTEM', 15, 20);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(199, 210, 254);
    doc.text('Official Rent Payment Receipt & Tax Invoice', 15, 28);
    doc.text('Receipt #: ' + (inv.invoiceNumber || (inv._id ? inv._id.toUpperCase() : 'REC_001')), 130, 20);
    doc.text('Date: ' + new Date().toLocaleDateString(), 130, 28);

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Tenant & Room Details:', 15, 52);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Resident Name: ' + (inv.tenantName || 'Resident'), 15, 60);
    doc.text('Allocated Room: Room #' + (inv.roomNumber || '101'), 15, 67);
    doc.text('Billing Month: ' + inv.month, 15, 74);

    doc.text('Payment Status: PAID & VERIFIED', 125, 60);
    doc.text('Payment Mode: ' + (inv.paymentMode || 'UPI / Online'), 125, 67);
    doc.text('Txn / Ref: ' + (inv.transactionId || 'N/A'), 125, 74);
    doc.text('Paid Date: ' + (inv.paidDate ? new Date(inv.paidDate).toLocaleDateString() : new Date().toLocaleDateString()), 125, 81);

    const tableData = [
      ['1', 'Monthly Room Accommodation Rent', 'Rs. ' + (inv.baseRent ? inv.baseRent.toLocaleString() : '7,500')],
      ['2', 'Electricity & Power Utilities Charge', 'Rs. ' + (inv.electricityCharge ? inv.electricityCharge.toLocaleString() : '0')],
      ['3', 'Hostel Facility Maintenance & Sanitation Fee', 'Rs. ' + (inv.maintenanceFee ? inv.maintenanceFee.toLocaleString() : '0')],
      ['', 'TOTAL AMOUNT PAID', 'Rs. ' + (inv.totalAmount ? inv.totalAmount.toLocaleString() : '0')]
    ];

    autoTable(doc, {
      startY: 90,
      head: [['#', 'Item Description', 'Amount (INR)']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 4 },
      columnStyles: {
        0: { cellWidth: 15 },
        1: { cellWidth: 120 },
        2: { cellWidth: 45, halign: 'right' }
      }
    });

    const finalY = (doc.lastAutoTable?.finalY || 140) + 25;
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('This is an authorized system-generated receipt.', 15, finalY);
    doc.text('Verified and approved by PG Administration.', 15, finalY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('Authorized PG Signatory', 140, finalY);
    doc.setLineWidth(0.5);
    doc.line(140, finalY + 12, 195, finalY + 12);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('PG Master Management Ltd.', 140, finalY + 17);

    doc.save('PG_Receipt_' + inv.month.replace(/\s+/g, '_') + '_Room' + inv.roomNumber + '.pdf');
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
              Module 5 • Rent & Invoicing
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-100 tracking-tight flex items-center gap-2.5">
            <Receipt className="w-7 h-7 text-amber-400" />
            {isTenant ? 'My Rent Invoices & Receipts' : 'Rent Invoicing & Inbound Dues'}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {isTenant 
              ? 'View your monthly dues, simulate online payments, and download official PDF rent receipts.'
              : 'Auto-generate monthly rent invoices, track collected revenue, and download receipts.'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setIsBatchModalOpen(true)}
              className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-amber-600/20 transition-all"
            >
              <Zap className="w-4 h-4" />
              Batch Generate Invoices
            </button>
            <button
              onClick={() => setIsSingleModalOpen(true)}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 border border-slate-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Single Invoice
            </button>
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Total Invoiced</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-100">₹{totalBilled.toLocaleString()}</span>
              <span className="text-xs text-slate-500">({invoices.length} Invoices)</span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider block mb-1">Collected Revenue</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-400">₹{totalCollected.toLocaleString()}</span>
              <span className="text-xs text-slate-400">({paidCount} Paid)</span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider block mb-1">Pending Receivables</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-amber-400">₹{totalPending.toLocaleString()}</span>
              <span className="text-xs text-slate-400">({pendingCount} Unpaid)</span>
            </div>
          </div>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col lg:flex-row gap-3 items-center justify-between">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
          <input
            type="text"
            placeholder="Search by Tenant Name, Room #, Month..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Month Filter Picker */}
          <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-800 text-xs">
            <span className="text-slate-500 text-[11px]">Month:</span>
            <input
              type="month"
              value={monthFilter === 'all' ? '' : monthFilter}
              onChange={(e) => setMonthFilter(e.target.value || 'all')}
              className="bg-transparent text-slate-200 text-xs focus:outline-none cursor-pointer"
            />
            {monthFilter !== 'all' && (
              <button
                onClick={() => setMonthFilter('all')}
                className="p-0.5 text-slate-400 hover:text-slate-200"
                title="Clear Month Filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 overflow-x-auto">
            {['all', 'pending', 'payment_under_review', 'paid', 'partially_paid', 'overdue'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  statusFilter === st
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{st === 'payment_under_review' ? 'Under Review' : st.replace('_', ' ')}</span>
                {st === 'payment_under_review' && underReviewCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    {underReviewCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            onClick={fetchInvoices}
            title="Reload Invoices"
            className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="min-h-[40vh] flex flex-col items-center justify-center gap-2">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-amber-500 border-t-transparent"></div>
          <p className="text-xs text-slate-400">Loading invoice statements...</p>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800">
          <Receipt className="w-10 h-10 text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-300">No invoice records found</p>
          <p className="text-xs text-slate-500 mt-1">Generate monthly invoices or create a single invoice.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredInvoices.map((inv) => {
            const isPaid = inv.status === 'paid';
            const isUnderReview = inv.status === 'payment_under_review' || inv.paymentProof?.status === 'pending';
            const isRejectedProof = inv.paymentProof?.status === 'rejected';

            return (
              <div
                key={inv._id}
                className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between gap-4 shadow-md"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-base shrink-0 ${
                      isPaid 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                        : isUnderReview
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : isRejectedProof
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                    }`}>
                      {isPaid ? <CheckCircle2 className="w-6 h-6" /> : isUnderReview ? <Clock className="w-6 h-6 text-amber-400 animate-pulse" /> : <Receipt className="w-6 h-6" />}
                    </div>

                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-base font-bold text-slate-100">{inv.month}</h3>
                        <span className="text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">
                          Room #{inv.roomNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                            isPaid
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : isUnderReview
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : isRejectedProof
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                              : inv.status === 'partially_paid'
                              ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                              : inv.status === 'overdue'
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {isUnderReview ? 'Payment Under Review' : isRejectedProof ? 'Proof Rejected' : inv.status === 'partially_paid' ? 'Partially Paid' : inv.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                        <span>Resident: <strong className="text-slate-200">{inv.tenantName}</strong></span>
                        <span>•</span>
                        <span>Due: {new Date(inv.dueDate).toLocaleDateString()}</span>
                        {inv.paidDate && <span>• Paid: {new Date(inv.paidDate).toLocaleDateString()}</span>}
                        {inv.paymentMode && inv.paymentMode !== 'Pending' && (
                          <span className="text-emerald-400 font-semibold">• Mode: {inv.paymentMode}</span>
                        )}
                        {inv.transactionId && (
                          <span className="text-slate-400 font-mono text-[11px]">• Ref: {inv.transactionId}</span>
                        )}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-slate-400">
                        <span>Rent: <span className="text-slate-200 font-medium">₹{inv.baseRent}</span></span>
                        <span>+ Electricity: <span className="text-slate-200 font-medium">₹{inv.electricityCharge || 0}</span></span>
                        <span>+ Maintenance: <span className="text-slate-200 font-medium">₹{inv.maintenanceFee || 0}</span></span>
                        {inv.messFee > 0 && <span>+ Mess: <span className="text-slate-200 font-medium">₹{inv.messFee}</span></span>}
                        {inv.lateFee > 0 && <span>+ Late Fee: <span className="text-rose-400 font-medium">₹{inv.lateFee}</span></span>}
                        {inv.discount > 0 && <span>- Discount: <span className="text-emerald-400 font-medium">₹{inv.discount}</span></span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-800">
                    <div className="text-left md:text-right">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold block">Total Payable</span>
                      <span className="text-xl font-black text-emerald-400">₹{inv.totalAmount.toLocaleString()}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Tenant Action: Pay & Submit Proof */}
                      {isTenant && !isPaid && (
                        <button
                          onClick={() => handleOpenProofModal(inv)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          {isUnderReview ? 'Update Proof' : isRejectedProof ? 'Re-submit Proof' : 'Pay & Submit Proof'}
                        </button>
                      )}

                      {/* Admin/Staff Action: Review Proof Button */}
                      {(isAdmin || isStaff) && isUnderReview && (
                        <button
                          onClick={() => handleOpenReviewModal(inv)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 animate-pulse"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Review Proof
                        </button>
                      )}

                      {/* Admin/Staff Action: Record Offline Payment (Cash or Direct) */}
                      {(isAdmin || isStaff) && !isPaid && !isUnderReview && (
                        <button
                          onClick={() => handleOpenPayModal(inv)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Record Payment
                        </button>
                      )}

                      {/* Tenant: View submitted proof if under review */}
                      {isTenant && isUnderReview && inv.paymentProof?.screenshotUrl && (
                        <button
                          onClick={() => handleOpenReviewModal(inv)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold transition-colors flex items-center gap-1.5 border border-amber-500/30"
                          title="View your submitted transaction proof"
                        >
                          <Eye className="w-3.5 h-3.5 text-amber-400" />
                          View Proof
                        </button>
                      )}

                      {/* PDF Receipt Button: Strictly available only when invoice is Paid */}
                      {isPaid ? (
                        <button
                          onClick={() => generatePDFReceipt(inv)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-semibold transition-colors flex items-center gap-1.5 border border-slate-700"
                          title="Download Official PDF Receipt"
                        >
                          <Download className="w-3.5 h-3.5 text-indigo-400" />
                          PDF Receipt
                        </button>
                      ) : (
                        <button
                          disabled
                          className="px-3 py-1.5 rounded-xl bg-slate-800/40 text-slate-500 text-xs font-medium cursor-not-allowed flex items-center gap-1.5 border border-slate-800"
                          title={isUnderReview ? 'Receipt will be generated after Admin verifies and approves payment' : 'Receipt available once payment is verified'}
                        >
                          <Download className="w-3.5 h-3.5 text-slate-600" />
                          {isUnderReview ? 'Receipt Pending Approval' : 'Receipt (Unpaid)'}
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          onClick={() => setDeleteTargetId(inv._id)}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-rose-600/20 text-slate-400 hover:text-rose-400 transition-colors"
                          title="Delete Invoice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Under Review Highlight Banner */}
                {isUnderReview && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2.5">
                    <Clock className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <div className="flex-1">
                      <div className="font-semibold text-amber-200">
                        {inv.paymentProof?.paymentMode || inv.paymentMode || 'UPI'} Payment Proof Submitted • Txn: <span className="font-mono">{inv.paymentProof?.transactionId || inv.transactionId || 'Pending'}</span>
                      </div>
                      <p className="text-[11px] text-amber-400/80 mt-0.5">
                        {isTenant 
                          ? 'Your payment proof has been submitted and is currently being verified by the warden/admin. Once approved, your official tax receipt will be automatically generated.'
                          : `Resident submitted transaction screenshot for review. Amount claimed: ₹${(inv.paymentProof?.amountPaid || inv.totalAmount).toLocaleString()}. Please review the screenshot and approve.`}
                      </p>
                    </div>
                    {inv.paymentProof?.screenshotUrl && (
                      <button
                        onClick={() => setLightboxImage(inv.paymentProof.screenshotUrl)}
                        className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-[11px] font-bold text-amber-200 flex items-center gap-1 border border-amber-500/30 shrink-0"
                      >
                        <Image className="w-3 h-3" />
                        View Screenshot
                      </button>
                    )}
                  </div>
                )}

                {/* Rejected Proof Notice Banner */}
                {isRejectedProof && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                    <div className="flex-1">
                      <div className="font-semibold text-rose-200">
                        Previous Payment Proof Rejected by Admin
                      </div>
                      <p className="text-[11px] text-rose-400/90 mt-0.5">
                        Reason: "{inv.paymentProof?.rejectionReason || 'Details could not be verified'}". Please verify your bank/UPI transaction and re-upload valid proof.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isBatchModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-400" />
                Batch Generate Invoices
              </h3>
              <button
                onClick={() => setIsBatchModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBatchSubmit} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Billing Month *</label>
                <div className="flex items-center gap-2">
                  <input
                    type="month"
                    required
                    value={formatLabelToMonthInput(batchData.month)}
                    onChange={(e) => setBatchData({ ...batchData, month: formatMonthInputToLabel(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500 cursor-pointer"
                  />
                  <span className="text-xs font-bold text-amber-400 whitespace-nowrap bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
                    {batchData.month}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Electricity (₹/tenant)</label>
                  <input
                    type="number"
                    value={batchData.electricityCharge}
                    onChange={(e) => setBatchData({ ...batchData, electricityCharge: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Maintenance (₹/tenant)</label>
                  <input
                    type="number"
                    value={batchData.maintenanceFee}
                    onChange={(e) => setBatchData({ ...batchData, maintenanceFee: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Payment Due Date *</label>
                <input
                  type="date"
                  required
                  value={batchData.dueDate}
                  onChange={(e) => setBatchData({ ...batchData, dueDate: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsBatchModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white transition-all disabled:opacity-50"
                >
                  {submitting ? 'Generating...' : 'Generate Invoices'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isSingleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" />
                Create Single Invoice
              </h3>
              <button
                onClick={() => setIsSingleModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSingleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Tenant Resident *</label>
                <select
                  required
                  value={singleData.tenantId}
                  onChange={(e) => {
                    const target = tenants.find(t => getTenantUserId(t) === e.target.value);
                    setSingleData({
                      ...singleData,
                      tenantId: e.target.value,
                      baseRent: target?.monthlyRent || 7500
                    });
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  {tenants.map((t) => (
                    <option key={t._id} value={getTenantUserId(t)}>
                      {t.name} (Room #{t.roomNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Billing Month *</label>
                  <input
                    type="month"
                    required
                    value={formatLabelToMonthInput(singleData.month)}
                    onChange={(e) => setSingleData({ ...singleData, month: formatMonthInputToLabel(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Base Rent (₹) *</label>
                  <input
                    type="number"
                    required
                    value={singleData.baseRent}
                    onChange={(e) => setSingleData({ ...singleData, baseRent: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Electricity (₹)</label>
                  <input
                    type="number"
                    value={singleData.electricityCharge}
                    onChange={(e) => setSingleData({ ...singleData, electricityCharge: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Maintenance Fee (₹)</label>
                  <input
                    type="number"
                    value={singleData.maintenanceFee}
                    onChange={(e) => setSingleData({ ...singleData, maintenanceFee: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Mess Fee (₹)</label>
                  <input
                    type="number"
                    value={singleData.messFee}
                    onChange={(e) => setSingleData({ ...singleData, messFee: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Late Fine (₹)</label>
                  <input
                    type="number"
                    value={singleData.lateFee}
                    onChange={(e) => setSingleData({ ...singleData, lateFee: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    value={singleData.discount}
                    onChange={(e) => setSingleData({ ...singleData, discount: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Payment Due Date *</label>
                <input
                  type="date"
                  required
                  value={singleData.dueDate}
                  onChange={(e) => setSingleData({ ...singleData, dueDate: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsSingleModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition-all"
                >
                  Create Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TENANT PAYMENT PROOF SUBMISSION MODAL */}
      {isProofModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden my-8">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">
                    {selectedInvoice.paymentProof?.status === 'rejected' ? 'Re-submit Payment Proof' : 'Pay Rent & Submit Proof'}
                  </h3>
                  <p className="text-xs text-slate-400">Upload transaction screenshot for admin verification</p>
                </div>
              </div>
              <button
                onClick={() => setIsProofModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleProofSubmit} className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Invoice Summary Box */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 block">{selectedInvoice.month} • Room #{selectedInvoice.roomNumber}</span>
                  <span className="text-xs text-slate-500 mt-0.5 block">Resident: {selectedInvoice.tenantName}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 uppercase font-semibold block">Total Amount</span>
                  <span className="text-2xl font-black text-emerald-400">
                    ₹{selectedInvoice.totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Payment Mode Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Select Payment Mode *</label>
                <div className="grid grid-cols-4 gap-2">
                  {['UPI', 'Bank Transfer', 'Card', 'Cash'].map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => {
                        setProofData({ ...proofData, paymentMode: mode });
                        setModalError('');
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all ${
                        proofData.paymentMode === mode
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 shadow-sm'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* CASH Notice */}
              {proofData.paymentMode === 'Cash' ? (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Cash Payments Must Be Paid In-Person
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-300/90">
                    Cash payments cannot be uploaded online. Please hand over the cash amount (₹{selectedInvoice.totalAmount.toLocaleString()}) directly to the PG Warden or Admin desk.
                  </p>
                  <p className="text-[11px] leading-relaxed text-amber-300/90 font-semibold">
                    The warden will immediately record the payment and issue your official tax receipt.
                  </p>
                </div>
              ) : (
                <>
                  {/* UPI / Bank instructions */}
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-[11px] text-indigo-300 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-indigo-400 mt-0.5" />
                    <div>
                      <span>Pay via <strong>GPay, PhonePe, Paytm, or NetBanking</strong>. Upload the screenshot showing the successful transaction with transaction ID / UTR number.</span>
                    </div>
                  </div>

                  {/* Transaction ID / UTR */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Transaction ID / UTR / Reference Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 12-digit UPI UTR (e.g. 423589123456) or IMPS Ref"
                      value={proofData.transactionId}
                      onChange={(e) => setProofData({ ...proofData, transactionId: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Screenshot Upload */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Payment Screenshot Proof *
                    </label>

                    {proofData.screenshotUrl ? (
                      <div className="relative rounded-xl border border-slate-700 bg-slate-950 p-2.5">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5" />
                            Screenshot Attached
                          </span>
                          <button
                            type="button"
                            onClick={() => setProofData({ ...proofData, screenshotUrl: '' })}
                            className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                        </div>
                        <div 
                          className="max-h-48 overflow-hidden rounded-lg bg-black flex items-center justify-center cursor-pointer"
                          onClick={() => setLightboxImage(proofData.screenshotUrl)}
                          title="Click to view full image"
                        >
                          <img
                            src={proofData.screenshotUrl}
                            alt="Transaction Screenshot Preview"
                            className="max-h-48 w-auto object-contain hover:scale-105 transition-transform"
                          />
                        </div>
                        <p className="text-[10px] text-slate-500 text-center mt-1.5">Click preview to enlarge</p>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-700 hover:border-emerald-500 rounded-xl bg-slate-950/60 cursor-pointer transition-colors group">
                        <Upload className="w-8 h-8 text-slate-500 group-hover:text-emerald-400 mb-2 transition-colors" />
                        <span className="text-xs font-semibold text-slate-200 group-hover:text-emerald-300">
                          Click to upload payment screenshot
                        </span>
                        <span className="text-[10px] text-slate-500 mt-1">
                          PNG, JPG, JPEG, WEBP up to 8MB
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleProofFileChange}
                        />
                      </label>
                    )}
                  </div>

                  {/* Optional Notes */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Additional Note (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Paid from father's bank account (Suresh Patel)"
                      value={proofData.notes}
                      onChange={(e) => setProofData({ ...proofData, notes: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsProofModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                {proofData.paymentMode === 'Cash' ? (
                  <button
                    type="button"
                    disabled
                    className="px-5 py-2 rounded-xl bg-slate-800 text-slate-500 text-xs font-bold cursor-not-allowed"
                  >
                    Pay Cash at Desk
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting || !proofData.screenshotUrl || !proofData.transactionId}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 text-xs font-bold text-white transition-all disabled:opacity-50 shadow-md shadow-emerald-600/20"
                  >
                    {submitting ? 'Submitting Proof...' : 'Submit for Admin Approval'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN PAYMENT PROOF REVIEW MODAL */}
      {isReviewModalOpen && reviewInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden my-8">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">Review Payment Proof</h3>
                  <p className="text-xs text-slate-400">Verify transaction details & screenshot before generating receipt</p>
                </div>
              </div>
              <button
                onClick={() => setIsReviewModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Resident & Transaction Metadata */}
              <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Resident Name</span>
                  <span className="font-bold text-slate-100 mt-0.5 block">{reviewInvoice.tenantName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Room Allocation</span>
                  <span className="font-bold text-indigo-400 mt-0.5 block">Room #{reviewInvoice.roomNumber}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Billing Month</span>
                  <span className="font-semibold text-slate-200 mt-0.5 block">{reviewInvoice.month}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Total Due</span>
                  <span className="font-bold text-emerald-400 text-sm mt-0.5 block">
                    ₹{reviewInvoice.totalAmount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Payment Mode</span>
                  <span className="font-semibold text-slate-200 mt-0.5 block">
                    {reviewInvoice.paymentProof?.paymentMode || reviewInvoice.paymentMode}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Submitted At</span>
                  <span className="font-medium text-slate-300 mt-0.5 block">
                    {reviewInvoice.paymentProof?.submittedAt
                      ? new Date(reviewInvoice.paymentProof.submittedAt).toLocaleString()
                      : 'Recently'}
                  </span>
                </div>
                <div className="col-span-2 pt-2 border-t border-slate-800">
                  <span className="text-slate-500 block text-[11px]">Claimed Transaction ID / UTR</span>
                  <span className="font-mono text-xs font-bold text-amber-300 mt-0.5 block bg-slate-900 p-2 rounded-lg border border-slate-800 select-all">
                    {reviewInvoice.paymentProof?.transactionId || reviewInvoice.transactionId || 'N/A'}
                  </span>
                </div>
                {reviewInvoice.notes && (
                  <div className="col-span-2">
                    <span className="text-slate-500 block text-[11px]">Resident Note</span>
                    <span className="text-slate-300 italic text-[11px] mt-0.5 block">"{reviewInvoice.notes}"</span>
                  </div>
                )}
              </div>

              {/* Transaction Screenshot Display */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Image className="w-4 h-4 text-indigo-400" />
                    Transaction Screenshot
                  </label>
                  {reviewInvoice.paymentProof?.screenshotUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxImage(reviewInvoice.paymentProof.screenshotUrl)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Fullscreen
                    </button>
                  )}
                </div>

                {reviewInvoice.paymentProof?.screenshotUrl ? (
                  <div
                    onClick={() => setLightboxImage(reviewInvoice.paymentProof.screenshotUrl)}
                    className="max-h-72 overflow-hidden rounded-xl border border-slate-700 bg-black flex items-center justify-center cursor-zoom-in p-2 group relative"
                  >
                    <img
                      src={reviewInvoice.paymentProof.screenshotUrl}
                      alt="Transaction Screenshot"
                      className="max-h-68 w-auto object-contain rounded group-hover:scale-102 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-bold text-white gap-2 pointer-events-none">
                      <Eye className="w-4 h-4" />
                      Click to Enlarge
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-500">
                    No screenshot image attached to this submission.
                  </div>
                )}
              </div>

              {/* Rejection Form Box if isRejecting */}
              {isRejecting && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5 animate-in fade-in">
                  <label className="block text-xs font-bold text-rose-300">
                    Reason for Rejection *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Transaction ID not found in bank account / Amount mismatch"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full bg-slate-950 border border-rose-500/30 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-500"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      'Payment not received in account',
                      'UTR number does not match',
                      'Incorrect amount transferred',
                      'Screenshot blurry or unreadable'
                    ].map((reason) => (
                      <button
                        type="button"
                        key={reason}
                        onClick={() => setRejectionReason(reason)}
                        className="px-2 py-0.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-[10px] text-rose-300 border border-rose-500/20"
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Close
                </button>

                {/* Only Admin/Staff can approve or reject */}
                {(isAdmin || isStaff) && (
                  <div className="flex items-center gap-2">
                    {isRejecting ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsRejecting(false)}
                          className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={submitting || !rejectionReason.trim()}
                          onClick={() => handleReviewAction('reject')}
                          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white transition-all disabled:opacity-50"
                        >
                          {submitting ? 'Rejecting...' : 'Confirm Rejection'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsRejecting(true)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject Proof
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleReviewAction('approve')}
                          className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 text-xs font-bold text-white transition-all shadow-md shadow-emerald-600/25 flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {submitting ? 'Approving...' : 'Approve & Issue Receipt'}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN DIRECT RECORD PAYMENT MODAL (CASH OR DIRECT RECORD) */}
      {isPayModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                Record Offline Payment
              </h3>
              <button
                onClick={() => setIsPayModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePaySubmit} className="p-6 space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <span className="text-xs text-slate-400 block">{selectedInvoice.month} • Room #{selectedInvoice.roomNumber}</span>
                <span className="text-3xl font-black text-emerald-400 mt-1 block">
                  ₹{selectedInvoice.totalAmount.toLocaleString()}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">Resident: {selectedInvoice.tenantName}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Select Payment Mode *</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Cash', 'UPI', 'Bank Transfer'].map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => setPayData({ ...payData, paymentMode: mode })}
                      className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all ${
                        payData.paymentMode === mode
                          ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {payData.paymentMode === 'Cash' ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Cash collected in-person. Official receipt will be generated immediately without verification.</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-300">
                  <span>Direct verification: Recording here confirms payment was received and immediately generates receipt.</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Transaction Ref / Note</label>
                <input
                  type="text"
                  placeholder={payData.paymentMode === 'Cash' ? 'e.g. Cash Receipt # / Handed to Warden' : 'e.g. UPI Ref / Bank Ref'}
                  value={payData.transactionId}
                  onChange={(e) => setPayData({ ...payData, transactionId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsPayModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-all disabled:opacity-50"
                >
                  {submitting ? 'Confirming...' : 'Confirm & Issue Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SCREENSHOT FULLSCREEN LIGHTBOX */}
      {lightboxImage && (
        <div 
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-60 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in cursor-zoom-out"
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute -top-12 right-0 p-2 rounded-full bg-slate-800 text-white hover:bg-slate-700 transition-colors"
              title="Close Fullscreen"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={lightboxImage}
              alt="Payment Transaction Screenshot Fullscreen"
              className="max-h-[85vh] w-auto max-w-full rounded-xl object-contain border border-slate-700 shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Reusable Confirm Delete Modal */}
      <ConfirmDeleteModal
        isOpen={!!deleteTargetId}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Rent Invoice"
        message="Are you sure you want to permanently delete this rent invoice? This will remove all associated billing and ledger records."
      />
    </div>
  );
};

export default Invoices;