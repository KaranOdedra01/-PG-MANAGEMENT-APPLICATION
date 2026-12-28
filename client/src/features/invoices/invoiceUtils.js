import { BRAND_NAME, DEFAULT_TIMEZONE, formatCurrency, formatDate } from '../../config/brand';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const due = (inv) => {
  if (!inv || ['paid', 'cancelled'].includes(inv.status)) return 0;
  const billed = Math.round((Number(inv.totalAmount) || 0) * 100);
  const paid = inv.paidPaise || Math.round((Number(inv.amountPaid) || 0) * 100);
  return Math.max(0, billed - paid) / 100;
};

export const createRequestId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export const formatMonthInputToLabel = (yyyyMm) => {
  if (!yyyyMm || yyyyMm === 'all') return '';
  const match = /^(\d{4})-(\d{2})$/.exec(yyyyMm);
  if (!match) return yyyyMm;
  const idx = Number(match[2]) - 1;
  return idx >= 0 && idx < 12 ? `${MONTH_NAMES[idx]} ${match[1]}` : yyyyMm;
};

export const formatLabelToMonthInput = (label) => {
  if (!label) return '';
  const trimmed = String(label).trim();
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed)) return trimmed;
  const match = /^([a-z]+)\s+(\d{4})$/i.exec(trimmed);
  if (!match) return '';
  const idx = MONTH_NAMES.findIndex((m) => [m.toLowerCase(), m.slice(0, 3).toLowerCase()].includes(match[1].toLowerCase()));
  return idx >= 0 ? `${match[2]}-${String(idx + 1).padStart(2, '0')}` : '';
};

export const getDefaultDueDate = (daysAhead = 10) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TIMEZONE }).format(d);
};

export const getCurrentMonthLabel = () => {
  const key = new Intl.DateTimeFormat('sv-SE', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  return formatMonthInputToLabel(key);
};

export const getTenantUserId = (t) => {
  if (!t) return '';
  if (typeof t.userId === 'object' && t.userId?._id) return t.userId._id;
  return t.userId || t._id;
};

export const getWhatsAppReminderUrl = (inv, settings) => {
  const hostel = settings?.hostelName || BRAND_NAME;
  const upiNote = settings?.upiId ? `\nUPI ID: ${settings.upiId}` : '';
  const msg =
    `Hi ${inv.tenantName || 'Resident'},\n` +
    `Reminder from *${hostel}*${settings?.pgCode ? ` (${settings.pgCode})` : ''}:\n` +
    `Your rent invoice for *${inv.month}* (Room #${inv.roomNumber}) of *${formatCurrency(due(inv))}* is ${inv.status === 'overdue' ? 'OVERDUE' : 'pending'}.${upiNote}\n` +
    `Please pay and upload your screenshot in the ${BRAND_NAME} portal.`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
};

export const getUpiPayUrl = (inv, settings) => {
  if (!settings?.upiId) return null;
  const pa = encodeURIComponent(settings.upiId);
  const pn = encodeURIComponent(settings.upiName || settings.hostelName || BRAND_NAME);
  const am = due(inv).toFixed(2);
  const tn = encodeURIComponent(`Rent ${inv.month} Room ${inv.roomNumber}`);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
};

const safeFilePart = (val) => String(val || 'item').replace(/[^a-zA-Z0-9_-]+/g, '_');

export const generatePDFReceipt = async (inv, settings) => {
  const hostelTitle = (settings?.hostelName || BRAND_NAME).toUpperCase();
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF();
  doc.setFillColor(20, 33, 30);
  doc.rect(0, 0, 210, 42, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(hostelTitle, 14, 19);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(159, 228, 215);
  doc.text(`Official Rent Payment Receipt${settings?.pgCode ? ` · PG Code: ${settings.pgCode}` : ''}`, 14, 27);
  doc.text(`Receipt #: ${inv.invoiceNumber || inv._id || 'REC'}`, 125, 19);
  doc.text(`Issued: ${formatDate(inv.paidDate || inv.createdAt)}`, 125, 27);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Resident & Payment Details', 14, 52);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Resident: ${inv.tenantName || 'Resident'}`, 14, 60);
  doc.text(`Room: #${inv.roomNumber || '—'}`, 14, 67);
  doc.text(`Billing Month: ${inv.month}`, 14, 74);

  doc.text('Status: PAID & VERIFIED', 120, 60);
  doc.text(`Mode: ${inv.paymentMode || 'UPI'}`, 120, 67);
  doc.text(`Reference: ${inv.transactionId || 'N/A'}`, 120, 74);
  doc.text(`Paid Date: ${formatDate(inv.paidDate || inv.createdAt)}`, 120, 81);

  const chargeRows = [
    ['1', 'Monthly Room Rent', `Rs. ${(inv.baseRent || 0).toLocaleString('en-IN')}`],
    ['2', 'Electricity & Power Utilities', `Rs. ${(inv.electricityCharge || 0).toLocaleString('en-IN')}`],
    ['3', 'Facility Maintenance Fee', `Rs. ${(inv.maintenanceFee || 0).toLocaleString('en-IN')}`],
  ];
  let idx = 4;
  if (inv.messFee) chargeRows.push([String(idx++), 'Mess / Food Plan', `Rs. ${inv.messFee.toLocaleString('en-IN')}`]);
  if (inv.lateFee) chargeRows.push([String(idx++), 'Late Payment Fee', `Rs. ${inv.lateFee.toLocaleString('en-IN')}`]);
  if (inv.discount) chargeRows.push([String(idx++), 'Discount / Adjustment', `- Rs. ${inv.discount.toLocaleString('en-IN')}`]);
  chargeRows.push(['', 'TOTAL INVOICE AMOUNT', `Rs. ${(inv.totalAmount || 0).toLocaleString('en-IN')}`]);

  autoTable(doc, {
    startY: 90,
    head: [['#', 'Charge Description', 'Amount (INR)']],
    body: chargeRows,
    theme: 'grid',
    headStyles: { fillColor: [15, 107, 93], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 3.5 },
    columnStyles: {
      0: { cellWidth: 14 },
      1: { cellWidth: 120 },
      2: { cellWidth: 46, halign: 'right' },
    },
  });

  let nextY = (doc.lastAutoTable?.finalY || 140) + 10;

  if (Array.isArray(inv.payments) && inv.payments.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Payment History', 14, nextY);
    autoTable(doc, {
      startY: nextY + 4,
      head: [['Date', 'Mode', 'Reference', 'Amount (INR)']],
      body: inv.payments.map((p) => [
        formatDate(p.date),
        p.mode || 'Payment',
        p.reference || '—',
        `Rs. ${((p.paise || 0) / 100).toLocaleString('en-IN')}`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 8.5, cellPadding: 3 },
      columnStyles: { 3: { halign: 'right' } },
    });
    nextY = (doc.lastAutoTable?.finalY || nextY) + 16;
  } else {
    nextY += 12;
  }

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('This is a system-generated official rent receipt.', 14, nextY);
  doc.text(`Verified by ${BRAND_NAME} Administration.`, 14, nextY + 5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Authorized Signatory', 140, nextY);
  doc.setLineWidth(0.4);
  doc.line(140, nextY + 10, 196, nextY + 10);

  doc.save(`StayDesk_Receipt_${safeFilePart(inv.roomNumber)}_${safeFilePart(inv.month)}.pdf`);
};
