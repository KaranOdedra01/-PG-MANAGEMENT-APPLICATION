import { applyPayment, balance, period, receivedPaise } from '../utils/billing.js';
import { persistPaymentProof } from '../utils/storage.js';
import Invoice from '../models/Invoice.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import { saveAndNotify } from '../utils/outbox.js';
import { logActivity } from '../utils/activityLogger.js';

import { escapeRegex, isValidObjectId, handleControllerError } from '../utils/sanitize.js';

// @desc    Get Invoices with Pagination, Search & Role Protection
// @route   GET /api/invoices
// @access  Private
export const getInvoices = async (req, res) => {
  try {
    const role = req.user.role;
    const { status, month, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { pgId: req.pgId };

    // IDOR Protection: Tenants can ONLY see their own invoices
    if (role === 'tenant') {
      query.tenantId = req.user._id;
    }

    if (status && status !== 'all') {
      const allowed = ['pending', 'paid', 'partially_paid', 'overdue', 'cancelled', 'payment_under_review'];
      if (typeof status !== 'string' || !allowed.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid invoice status filter' });
      }
      if (status === 'overdue') {
        query.status = { $in: ['pending', 'overdue'] };
        query.dueDate = { $lt: new Date() };
      } else {
        query.status = status;
        if (status === 'pending') query.dueDate = { $gte: new Date() };
      }
    }

    if (month && month !== 'all' && typeof month === 'string') {
      query.month = { $regex: escapeRegex(month), $options: 'i' };
    }

    if (search && typeof search === 'string') {
      const q = escapeRegex(search);
      query.$or = [
        { tenantName: { $regex: q, $options: 'i' } },
        { roomNumber: { $regex: q, $options: 'i' } },
        { invoiceNumber: { $regex: q, $options: 'i' } }
      ];
    }

    const [total, invoices] = await Promise.all([
      Invoice.countDocuments(query),
      Invoice.find(query)
        .select('-paymentProof.screenshotUrl')
        .populate('paymentProof.reviewedBy', 'name email role')
        .sort({ dueDate: -1, createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
    ]);

    return res.json({
      success: true,
      data: invoices,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch invoices');
  }
};


// @desc    Get Single Invoice by ID
// @route   GET /api/invoices/:id
// @access  Private
export const getInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    const invoice = await Invoice.findOne({ _id: id, pgId: req.pgId }).populate('paymentProof.reviewedBy', 'name email role');

    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    // IDOR Protection: Tenants can only view their own invoice
    if (req.user.role === 'tenant' && invoice.tenantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only view your own invoices'
      });
    }

    return res.json({
      success: true,
      data: invoice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch invoice');
  }
};

// @desc    Create Single Invoice (Server-calculated totalAmount)
// @route   POST /api/invoices
// @access  Private (Admin Only)
export const createInvoice = async (req, res) => {
  try {
    const { 
      tenantId, 
      month, 
      baseRent, 
      electricityCharge = 0, 
      maintenanceFee = 0, 
      messFee = 0,
      lateFee = 0,
      discount = 0,
      dueDate 
    } = req.body;

    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'Tenant ID is required' });
    }

    // Find tenant details authoritatively without fake defaults
    let tenantUser = null;
    let tRecord = null;

    if (isValidObjectId(tenantId)) {
      tenantUser = await User.findOne({ _id: tenantId, pgId: req.pgId });
      if (!tenantUser) {
        tRecord = await Tenant.findOne({ _id: tenantId, pgId: req.pgId });
      }
      if (!tenantUser && !tRecord) {
        tRecord = await Tenant.findOne({ userId: tenantId, pgId: req.pgId });
      }
    }

    if (!tenantUser && !tRecord) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    let tenantName = '';
    let roomNumber = '';
    let targetUserId = null;

    if (tenantUser) {
      tenantName = tenantUser.name;
      roomNumber = tenantUser.roomNumber;
      targetUserId = tenantUser._id;
    } else if (tRecord) {
      tenantName = tRecord.name;
      roomNumber = tRecord.roomNumber;
      targetUserId = tRecord.userId;
    }

    if (!roomNumber && targetUserId) {
      const activeTenant = await Tenant.findOne({ pgId: req.pgId, userId: targetUserId, isActive: true, status: { $in: ['active', 'notice-period'] } });
      if (activeTenant) {
        roomNumber = activeTenant.roomNumber;
      }
    }

    if (!roomNumber) {
      return res.status(400).json({ success: false, message: 'Cannot create invoice: Tenant has no assigned room' });
    }

    const parsedDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(parsedDueDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid due date' });
    }

    const calculatedTotal = Math.round(Math.max(0,
      Number(baseRent) +
      Number(electricityCharge) +
      Number(maintenanceFee) +
      Number(messFee) +
      Number(lateFee) -
      Number(discount)
    ) * 100) / 100;

    if (!period(month)) return res.status(400).json({success:false,message:'Use a month and year.'});
    const billingPeriod = period(month);
    const legacy = await Invoice.find({ pgId: req.pgId, tenantId:targetUserId,period:{$exists:false},status:{$ne:'cancelled'}}).select('month');
    if (legacy.some(item => period(item.month) === billingPeriod))
      return res.status(409).json({success:false,message:'An invoice already exists for this period.'});
    const invoice = new Invoice({
      pgId: req.pgId,
      period: billingPeriod,
      year: Number(billingPeriod.slice(0, 4)),
      tenantId: targetUserId,
      tenantName,
      roomNumber,
      month: month === 'Current Month' ? billingPeriod : month.trim(),
      baseRent: Number(baseRent),
      electricityCharge: Number(electricityCharge),
      maintenanceFee: Number(maintenanceFee),
      messFee: Number(messFee),
      lateFee: Number(lateFee),
      discount: Number(discount),
      totalAmount: calculatedTotal,
      status: calculatedTotal === 0 ? 'paid' : 'pending',
      dueDate: parsedDueDate,
      paidDate: calculatedTotal === 0 ? new Date() : null,
      paymentMode: 'Pending'
    });

    await saveAndNotify(invoice, [{
      recipient: targetUserId,
      type: 'invoice',
      title: `New Rent Invoice: ${month}`,
      message: `Rent invoice #${invoice.invoiceNumber || invoice._id} for ${month} of ₹${calculatedTotal.toLocaleString('en-IN')} has been generated. Due date: ${parsedDueDate.toLocaleDateString('en-IN')}.`,
      link: '/invoices'
    }]);

    await logActivity({
      user: req.user,
      action: 'CREATE_INVOICE',
      entity: 'Invoice',
      entityId: invoice._id,
      description: `Created invoice ${invoice.invoiceNumber || invoice._id} for ${tenantName} (₹${calculatedTotal})`
    });

    return res.status(201).json({
      success: true,
      message: 'Invoice generated successfully',
      data: invoice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to create invoice');
  }
};

// @desc    Generate Invoices for All Active Tenants for a Month
// @route   POST /api/invoices/generate-monthly
// @access  Private (Admin Only)
export const generateMonthlyInvoices = async (req, res) => {
  try {
    const { 
      month = new Date().toLocaleString('default', { month: 'long', year: 'numeric' }), 
      electricityCharge = 500, 
      maintenanceFee = 200, 
      messFee = 0,
      dueDate 
    } = req.body;

    if (!period(month)) return res.status(400).json({success:false,message:'Use a month and year.'});
    const activeTenants = await Tenant.find({ pgId: req.pgId, status: { $in: ['active','notice-period'] }, isActive: true });
    if (activeTenants.length === 0) {
      return res.status(400).json({ success: false, message: 'No active tenants found to bill' });
    }

    const billingPeriod = period(month);
    const existing = await Invoice.find({
      pgId: req.pgId,
      status:{$ne:'cancelled'},
      $or:[{period:billingPeriod},{period:{$exists:false}}]
    }).select('tenantId month period').lean();
    const billed = new Set(existing.filter(row => (row.period || period(row.month)) === billingPeriod)
      .map(row => String(row.tenantId)));
    const generated = [];
    const defaultDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 10 * 86400000);
    for (const tenant of activeTenants) {
      if (!billed.has(String(tenant.userId))) {
        const baseRent = Number(tenant.monthlyRent ?? 7500);
        const totalAmount = Math.max(0, baseRent + Number(electricityCharge) + Number(maintenanceFee) + Number(messFee));

        const inv = new Invoice({
          pgId: req.pgId,
          period: period(month),
          tenantId: tenant.userId,
          tenantName: tenant.name,
          roomNumber: tenant.roomNumber,
          month: month === 'Current Month' ? period(month) : month.trim(),
          baseRent,
          electricityCharge: Number(electricityCharge),
          maintenanceFee: Number(maintenanceFee),
          messFee: Number(messFee),
          totalAmount,
          status: 'pending',
          dueDate: defaultDueDate,
          paidDate: null,
          paymentMode: 'Pending'
        });
        try {
          await saveAndNotify(inv, [{
          recipient: tenant.userId,
          type: 'invoice',
          title: `Monthly Invoice: ${month}`,
          message: `Rent invoice of ₹${totalAmount.toLocaleString()} generated for ${month}. Due on ${defaultDueDate.toLocaleDateString()}.`,
          link: '/invoices'
          }]);
        } catch (error) {
          if ((error.code === 11000 || error.code === 112) &&
              await Invoice.exists({tenantId:tenant.userId, period:period(month), status:{$ne:'cancelled'}})) continue;
          throw error;
        }

        generated.push(inv);
      }
    }

    await logActivity({
      user: req.user,
      action: 'GENERATE_MONTHLY_INVOICES',
      entity: 'Invoice',
      description: `Generated ${generated.length} monthly invoices for ${month}`
    });

    return res.status(201).json({
      success: true,
      message: `Generated ${generated.length} monthly invoices for ${month}`,
      data: generated
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to generate monthly invoices');
  }
};

// @desc    Record Invoice Payment (Offline, UPI, Cash, Bank Transfer)
// @route   PATCH /api/invoices/:id/pay
// @access  Private (Admin & Staff Only)
export const recordPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMode = 'UPI', transactionId = '', amountPaid } = req.body;

    // Strict Authorization: Only admin can record manual payments
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only admin can record invoice payments'
      });
    }

    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    const invoice = await Invoice.findOne({ _id: id, pgId: req.pgId });
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    if (invoice.status === 'cancelled') return res.status(400).json({success:false,message:'This invoice is void.'});
    if (invoice.status === 'paid') {
      return res.status(400).json({ success: false, message: 'This invoice has already been fully paid' });
    }

    if (invoice.status === 'payment_under_review')
      return res.status(409).json({ success: false, message: 'Review the pending proof first.' });
    const trimmedTxn = transactionId.trim();
    if (trimmedTxn && paymentMode !== 'Cash') {
      const reused = await Invoice.exists({
        pgId: req.pgId,
        _id: { $ne: invoice._id },
        status: { $ne: 'cancelled' },
        'payments.reference': trimmedTxn
      });
      if (reused) {
        return res.status(409).json({ success: false, message: 'This transaction reference has already been used on another invoice.' });
      }
    }
    const paidAmount = amountPaid ?? balance(invoice);
    const issue = applyPayment(invoice, paidAmount, req.user._id, trimmedTxn, paymentMode, req.body.requestId);
    if (issue) return res.status(400).json({ success: false, message: issue });
    invoice.paymentMode = paymentMode;
    invoice.transactionId = trimmedTxn || (`${paymentMode === 'Cash' ? 'CASH' : 'TXN'}-${Date.now()}`);
    await saveAndNotify(invoice, [{
      recipient: invoice.tenantId,
      type: 'payment',
      title: 'Payment Recorded!',
      message: `Your payment of ₹${paidAmount.toLocaleString('en-IN')} for ${invoice.month} was recorded via ${paymentMode}. Status: ${invoice.status.toUpperCase()}.`,
      link: '/invoices'
    }]);

    await logActivity({
      user: req.user,
      action: 'RECORD_PAYMENT',
      entity: 'Invoice',
      entityId: invoice._id,
      description: `Payment of ₹${paidAmount} recorded for ${invoice.tenantName} (${paymentMode})`
    });

    return res.json({
      success: true,
      message: `Payment of ₹${paidAmount.toLocaleString()} recorded successfully via ${paymentMode}`,
      data: invoice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to record payment');
  }
};

// @desc    Submit Payment Proof (UPI, Bank Transfer, Card, etc. with Transaction Screenshot)
// @route   POST /api/invoices/:id/submit-proof
// @access  Private (Tenants, Admin, Staff)
export const submitPaymentProof = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      paymentMode = 'UPI', 
      transactionId, 
      screenshotUrl, 
      amountPaid, 
      notes = '' 
    } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    const invoice = await Invoice.findOne({ _id: id, pgId: req.pgId });
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    // IDOR Protection: Tenants can ONLY submit proof for their own invoices
    if (req.user.role === 'tenant' && invoice.tenantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only submit payment proofs for your own invoices'
      });
    }

    if (invoice.status === 'cancelled') return res.status(400).json({success:false,message:'This invoice is void.'});
    if (invoice.status === 'paid') {
      return res.status(400).json({ success: false, message: 'This invoice has already been fully paid and settled' });
    }

    if (paymentMode === 'Cash') {
      return res.status(400).json({
        success: false,
        message: 'Cash payments must be paid in-person directly to the warden or admin'
      });
    }

    if (!screenshotUrl) {
      return res.status(400).json({
        success: false,
        message: 'Transaction screenshot or payment proof is required for non-cash payments'
      });
    }

    if (!transactionId || !transactionId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Transaction ID / UTR reference is required'
      });
    }

    const trimmedTxn = transactionId.trim();
    const reused = await Invoice.exists({
      pgId: req.pgId,
      _id: { $ne: invoice._id },
      status: { $ne: 'cancelled' },
      $or: [
        { 'payments.reference': trimmedTxn },
        { 'paymentProof.status': 'pending', 'paymentProof.transactionId': trimmedTxn }
      ]
    });
    if (reused) {
      return res.status(409).json({
        success: false,
        message: 'This transaction reference has already been submitted or recorded on another invoice.'
      });
    }

    const effectiveAmount = amountPaid ?? balance(invoice);
    if (invoice.status === 'payment_under_review' || (invoice.status === 'partially_paid' && !receivedPaise(invoice)) ||
        Math.round(effectiveAmount * 100) <= 0 || Math.round(effectiveAmount * 100) !== Math.round(balance(invoice) * 100))
      return res.status(400).json({ success: false, message: 'Submit one proof for the full outstanding balance.' });

    const safeScreenshotUrl = persistPaymentProof(screenshotUrl);

    invoice.paymentProof = {
      screenshotUrl: safeScreenshotUrl,
      transactionId: trimmedTxn,
      paymentMode,
      amountPaid: effectiveAmount,
      notes: notes ? notes.trim() : '',
      submittedBy: req.user._id,
      submittedAt: new Date(),
      status: 'pending',
      rejectionReason: '',
      reviewedBy: null,
      reviewedAt: null
    };

    invoice.status = 'payment_under_review';

    // Notify admins of THIS PG only of new proof needing review
    const admins = await User.find({ pgId: req.pgId, role: 'admin', isActive: true }).select('_id').lean();
    const notifs = admins.map((u) => ({
      recipient: u._id,
      type: 'invoice',
      title: `Payment Proof Submitted (${invoice.month})`,
      message: `${invoice.tenantName} submitted ${paymentMode} proof (Txn: ${trimmedTxn}) for ${invoice.month} (₹${effectiveAmount.toLocaleString('en-IN')}). Please review and approve.`,
      link: '/invoices'
    }));

    await saveAndNotify(invoice, notifs);

    await logActivity({
      user: req.user,
      action: 'SUBMIT_PAYMENT_PROOF',
      entity: 'Invoice',
      entityId: invoice._id,
      description: `Tenant ${invoice.tenantName} submitted ${paymentMode} payment proof for invoice ${invoice.invoiceNumber || invoice._id}`
    });

    return res.json({
      success: true,
      message: 'Payment proof submitted successfully! Your receipt will be generated once reviewed and approved by the admin.',
      data: invoice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to submit payment proof');
  }
};

// @desc    Review Payment Proof (Approve or Reject by Admin/Staff)
// @route   PATCH /api/invoices/:id/review-proof
// @access  Private (Admin & Staff Only)
export const reviewPaymentProof = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, rejectionReason = '' } = req.body;

    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only admin can review payment proofs'
      });
    }

    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    const invoice = await Invoice.findOne({ _id: id, pgId: req.pgId });
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    if (!invoice.paymentProof || invoice.paymentProof.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'No pending payment proof found awaiting review for this invoice'
      });
    }

    if (invoice.paymentProof.submittedBy && String(invoice.paymentProof.submittedBy) === String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You cannot approve or reject a payment proof you submitted yourself.'
      });
    }

    if (req.body.proofVersion !== undefined && req.body.proofVersion !== invoice.__v)
      return res.status(409).json({success:false,message:'The proof changed. Refresh before reviewing.'});
    if (action === 'approve') {
      const proof = invoice.paymentProof;
      if (invoice.status !== 'payment_under_review' || Math.round(proof.amountPaid * 100) !== Math.round(balance(invoice) * 100))
        return res.status(400).json({ success: false, message: 'Proof amount must match the outstanding balance.' });
      const reused = proof.transactionId && await Invoice.exists({
        pgId: req.pgId,
        _id: { $ne: invoice._id },
        status: { $ne: 'cancelled' },
        'payments.reference': proof.transactionId
      });
      if (reused) {
        return res.status(409).json({ success: false, message: 'This transaction reference has already been used on another invoice.' });
      }
      const issue = applyPayment(invoice, proof.amountPaid, req.user._id, proof.transactionId, proof.paymentMode);
      if (issue) return res.status(400).json({ success: false, message: issue });
      invoice.paymentMode = proof.paymentMode;
      invoice.transactionId = proof.transactionId;
      if (proof.notes) invoice.notes = proof.notes;
      invoice.paymentProof.status = 'approved';
      invoice.paymentProof.reviewedBy = req.user._id;
      invoice.paymentProof.reviewedAt = new Date();
      invoice.paymentProof.rejectionReason = '';
      await saveAndNotify(invoice, [{
        recipient: invoice.tenantId,
        type: 'payment',
        title: 'Payment Approved & Receipt Generated!',
        message: `Your ${proof.paymentMode} payment of ₹${proof.amountPaid.toLocaleString('en-IN')} for ${invoice.month} has been verified and approved by ${req.user.name}. Your official receipt is now available!`,
        link: '/invoices'
      }]);

      await logActivity({
        user: req.user,
        action: 'APPROVE_PAYMENT_PROOF',
        entity: 'Invoice',
        entityId: invoice._id,
        description: `Approved payment proof for ${invoice.tenantName} (${invoice.month}, ₹${proof.amountPaid})`
      });

      return res.json({
        success: true,
        message: 'Payment proof approved! Official receipt has been generated.',
        data: invoice
      });
    } else if (action === 'reject') {
      // Revert status back to overdue if due date has passed, or pending
      invoice.status = receivedPaise(invoice) ? 'partially_paid' : invoice.dueDate && new Date(invoice.dueDate) < new Date() ? 'overdue' : 'pending';
      invoice.paymentProof.status = 'rejected';
      invoice.paymentProof.rejectionReason = rejectionReason.trim() || 'Payment details or screenshot could not be verified.';
      invoice.paymentProof.reviewedBy = req.user._id;
      invoice.paymentProof.reviewedAt = new Date();
      await saveAndNotify(invoice, [{
        recipient: invoice.tenantId,
        type: 'payment',
        title: 'Payment Proof Rejected',
        message: `Your payment proof for ${invoice.month} was rejected by admin: "${invoice.paymentProof.rejectionReason}". Please review and re-submit valid proof.`,
        link: '/invoices'
      }]);

      await logActivity({
        user: req.user,
        action: 'REJECT_PAYMENT_PROOF',
        entity: 'Invoice',
        entityId: invoice._id,
        description: `Rejected payment proof for ${invoice.tenantName} (${invoice.month}): ${invoice.paymentProof.rejectionReason}`
      });

      return res.json({
        success: true,
        message: 'Payment proof rejected. Tenant has been notified to re-submit.',
        data: invoice
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid action. Must be either "approve" or "reject"'
      });
    }
  } catch (error) {
    return handleControllerError(res, error, 'Failed to review payment proof');
  }
};

// @desc    Delete Invoice
// @route   DELETE /api/invoices/:id
// @access  Private (Admin Only)
export const deleteInvoice = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    const invoice = await Invoice.findOne({ _id: id, pgId: req.pgId });

    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Invoice not found' });
    }

    if (!['pending','overdue'].includes(invoice.status) || receivedPaise(invoice) || invoice.payments?.length)
      return res.status(409).json({ success: false, message: 'Only unpaid invoices without pending proofs can be voided.' });
    invoice.status = 'cancelled';
    invoice.voidedAt = new Date();
    invoice.voidedBy = req.user._id;
    await invoice.save();

    await logActivity({
      user: req.user,
      action: 'VOID_INVOICE',
      entity: 'Invoice',
      entityId: id,
      description: `Voided invoice ${invoice.invoiceNumber || id} for ${invoice.tenantName}`
    });

    return res.json({
      success: true,
      message: 'Invoice voided successfully'
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to delete invoice');
  }
};
