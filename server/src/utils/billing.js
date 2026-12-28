export const PG_TIMEZONE = () => process.env.PG_TIMEZONE || 'Asia/Kolkata';

export function getPropertyToday(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: PG_TIMEZONE() }).format(d);
}

export function getPropertyHour(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: PG_TIMEZONE(),
    hour: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(d);
  return Number(parts.find(p => p.type === 'hour')?.value ?? 0);
}

export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

// Convert property-local midnight to an instant, independent of the host timezone.
export function monthBoundary(year, monthIndex) {
  const target = Date.UTC(year, monthIndex, 1);
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: PG_TIMEZONE(),
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric'
  });
  let instant = target;
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(format.formatToParts(instant).map(p => [p.type, Number(p.value)]));
    instant += target - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  }
  return new Date(instant);
}

export function dayBoundary(dateStr, endOfDay = false) {
  if (!isValidCalendarDate(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d + (endOfDay ? 1 : 0));
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone: PG_TIMEZONE(),
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric'
  });
  let instant = target;
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(format.formatToParts(instant).map(p => [p.type, Number(p.value)]));
    instant += target - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  }
  return new Date(endOfDay ? instant - 1 : instant);
}

export function period(label) {
  if (typeof label !== 'string') return null;
  const value = label.trim();
  if (value === 'Current Month') return new Intl.DateTimeFormat('sv-SE', {
    timeZone: PG_TIMEZONE(), year: 'numeric', month: '2-digit'
  }).format(new Date());
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return value;
  const match = /^([a-z]+)\s+(\d{4})$/i.exec(value);
  if (!match) return null;
  const names = 'january february march april may june july august september october november december'.split(' ');
  const month = names.findIndex(name => [name, name.slice(0,3)].includes(match[1].toLowerCase()));
  return month < 0 ? null : match[2] + '-' + String(month + 1).padStart(2,'0');
}

export function receivedPaise(invoice) {
  return invoice.paidPaise || Math.round((invoice.amountPaid || 0) * 100);
}

export function balance(invoice) {
  if (['paid', 'cancelled'].includes(invoice.status)) return 0;
  return Math.max(0, Math.round(invoice.totalAmount * 100) - receivedPaise(invoice)) / 100;
}

export function applyPayment(invoice, amount, actor, reference, mode, requestId) {
  const paise = Math.round(amount * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0 || Math.abs(amount - paise / 100) > 1e-8 || amount > balance(invoice))
    return 'Enter a positive amount within the remaining balance, to two decimal places.';
  if (invoice.status === 'partially_paid' && !receivedPaise(invoice))
    return 'Reconcile legacy installments before accepting another payment.';
  const trimmedRef = typeof reference === 'string' ? reference.trim() : '';
  if (mode !== 'Cash' && !trimmedRef) return 'A transfer reference is required for non-cash payments.';
  invoice.payments ||= [];
  if (invoice.payments.some(p => (requestId && p.requestId === requestId) || (trimmedRef && p.reference?.trim().toUpperCase() === trimmedRef.toUpperCase())))
    return 'Payment already recorded.';
  if (paise < Math.round(balance(invoice) * 100) && !trimmedRef && !requestId)
    return 'A receipt reference is required for installments.';
  const date = new Date();
  if (!invoice.payments.length && invoice.amountPaid > 0) {
    invoice.payments.push({ paise:receivedPaise(invoice),date:invoice.paidDate || invoice.createdAt,
      mode:invoice.paymentMode || 'Opening balance',reference:invoice.transactionId || '' });
  }
  invoice.payments.push({ paise, date, actor, reference: trimmedRef, mode, requestId });
  invoice.paidPaise = receivedPaise(invoice) + paise;
  invoice.amountPaid = invoice.paidPaise / 100;
  invoice.status = balance(invoice) === 0 ? 'paid' : 'partially_paid';
  invoice.paidDate = date;
  return null;
}

export const collected = { $cond: [
  { $eq: ['$status','paid'] }, '$totalAmount',
  { $cond: [{ $gt:['$paidPaise',0] },{ $divide:['$paidPaise',100] },{ $ifNull:['$amountPaid',0] }] }
] };
export const summary = [
  { $match: { status: { $ne: 'cancelled' } } },
  { $group: { _id: null, revenue: { $sum: collected },
    dues: { $sum: { $subtract: ['$totalAmount', collected] } } } }
];
