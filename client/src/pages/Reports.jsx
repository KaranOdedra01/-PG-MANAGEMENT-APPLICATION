import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';
import api from '../api/axios';
import { downloadCSV } from '../utils/csvExport';
import { BRAND_NAME, DEFAULT_TIMEZONE, formatCurrency, formatDate } from '../config/brand';
import { RevenueExpenseChart, CategoryBreakdownChart } from '../components/Charts';
import {
  Card,
  CardHeader,
  StatCard,
  PageHeader,
  Button,
  StatusBadge,
  DataTable,
  MonthPicker,
  CardGridSkeleton,
  ListSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
} from '../components/ui';
import {
  FileText,
  DollarSign,
  Download,
  Calendar,
  BedDouble,
  Wrench,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';

const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TIMEZONE }).format(new Date());

export const Reports = () => {
  const { settings } = useSettings();
  const hostelTitle = settings?.hostelName || BRAND_NAME;

  const [activeTab, setActiveTab] = useState('financial');
  const [summary, setSummary] = useState(null);
  const [financialData, setFinancialData] = useState(null);
  const [occupancyData, setOccupancyData] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromMonth, setFromMonth] = useState('');
  const [toMonth, setToMonth] = useState('');

  const reqSeq = useRef(0);
  const fetchReports = useCallback(async () => {
    const version = ++reqSeq.current;
    try {
      setLoading(true);
      setError('');
      const finParams = {};
      if (fromMonth) finParams.startDate = fromMonth;
      if (toMonth) finParams.endDate = toMonth;

      const [sumRes, finRes, occRes, cmpRes, visRes] = await Promise.all([
        api.get('/reports/summary'),
        loadFinancialReport(finParams),
        api.get('/reports/occupancy'),
        api.getAll('/complaints'),
        api.getAll('/visitors'),
      ]);

      if (reqSeq.current !== version) return;
      if (sumRes.data?.success) setSummary(sumRes.data.data);
      if (finRes.data?.success) setFinancialData(finRes.data.data);
      if (occRes.data?.success) setOccupancyData(occRes.data.data);
      if (cmpRes.data?.success) setComplaints(cmpRes.data.data || []);
      if (visRes.data?.success) setVisitors(visRes.data.data || []);
    } catch (err) {
      if (reqSeq.current === version) {
        setError(err.response?.data?.message || 'Failed to load reports.');
      }
    } finally {
      if (reqSeq.current === version) setLoading(false);
    }
  }, [fromMonth, toMonth]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const generatePDFReport = async () => {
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
    doc.text(hostelTitle.toUpperCase(), 14, 18);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(159, 228, 215);
    doc.text(`Official ${activeTab.toUpperCase()} Audit Statement${settings?.pgCode ? ` · PG Code: ${settings.pgCode}` : ''}`, 14, 26);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN', { timeZone: DEFAULT_TIMEZONE })}`, 14, 34);

    if (activeTab === 'financial') {
      const rows = (financialData?.invoices || []).map((inv, idx) => [
        String(idx + 1),
        inv.month || 'N/A',
        inv.tenantName || 'Resident',
        `Room #${inv.roomNumber || '—'}`,
        `Rs. ${(inv.totalAmount || 0).toLocaleString('en-IN')}`,
        `Rs. ${(inv.received || 0).toLocaleString('en-IN')}`,
        String(inv.status || 'pending').toUpperCase(),
        inv.paymentMode || 'N/A',
      ]);
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(
        `Revenue: Rs. ${(financialData?.totalRevenue || 0).toLocaleString('en-IN')} | Expenses: Rs. ${(financialData?.totalExpenses || 0).toLocaleString('en-IN')} | Net: Rs. ${(financialData?.netProfit || 0).toLocaleString('en-IN')}`,
        14,
        52
      );
      autoTable(doc, {
        startY: 58,
        head: [['#', 'Month', 'Resident', 'Room', 'Billed', 'Received', 'Status', 'Mode']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [15, 107, 93], textColor: 255, fontStyle: 'bold' },
        styles: { fontSize: 8.5, cellPadding: 3 },
      });
      if (financialData?.expenses?.length) {
        autoTable(doc, {
          startY: doc.lastAutoTable.finalY + 8,
          head: [['Expense date', 'Category', 'Description', 'Amount (Rs.)']],
          body: financialData.expenses.map(e => [
            new Date(e.date).toLocaleDateString('en-IN', { timeZone: DEFAULT_TIMEZONE }),
            e.category, e.description, Number(e.amount).toFixed(2),
          ]),
        });
      }
    } else if (activeTab === 'occupancy') {
      const rows = (occupancyData?.rooms || []).map((r, idx) => [
        String(idx + 1),
        `Room #${r.roomNumber}`,
        `Floor ${r.floor}`,
        r.type.toUpperCase(),
        String(r.capacity),
        String(r.occupiedBeds),
        String(r.availableBeds),
        `${r.occupancyRate}%`,
      ]);
      autoTable(doc, {
        startY: 52,
        head: [['#', 'Room', 'Floor', 'Type', 'Capacity', 'Occupied', 'Vacant', 'Rate']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [15, 107, 93], textColor: 255 },
        styles: { fontSize: 8.5, cellPadding: 3 },
      });
    } else if (activeTab === 'complaints') {
      const rows = complaints.map((c, idx) => [
        String(idx + 1),
        c.title || '—',
        c.category || 'other',
        `#${c.roomNumber || '—'}`,
        c.priority || 'medium',
        c.status || 'open',
        c.assignedStaffId?.name || 'Unassigned',
      ]);
      autoTable(doc, {
        startY: 52,
        head: [['#', 'Title', 'Category', 'Room', 'Priority', 'Status', 'Assignee']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [15, 107, 93], textColor: 255 },
        styles: { fontSize: 8.5, cellPadding: 3 },
      });
    } else {
      const rows = visitors.map((v, idx) => [
        String(idx + 1),
        v.name || '—',
        v.phone || '—',
        v.visitorType || 'Other',
        `#${v.roomNumber || '—'}`,
        v.tenantName || '—',
        v.status || '—',
      ]);
      autoTable(doc, {
        startY: 52,
        head: [['#', 'Visitor', 'Phone', 'Type', 'Room', 'Host', 'Status']],
        body: rows,
        theme: 'grid',
        headStyles: { fillColor: [15, 107, 93], textColor: 255 },
        styles: { fontSize: 8.5, cellPadding: 3 },
      });
    }

    const codePart = settings?.pgCode ? `${settings.pgCode}_` : '';
    doc.save(`StayDesk_${codePart}Audit_${activeTab}_${todayKey()}.pdf`);
  };

  const exportToCSV = () => {
    let headers = [];
    let rows = [];
    if (activeTab === 'financial') {
      headers = ['Month', 'Tenant Name', 'Room #', 'Base Rent', 'Electricity', 'Maintenance', 'Billed', 'Received', 'Status', 'Payment Mode'];
      rows = (financialData?.invoices || []).map((i) => [
        i.month,
        i.tenantName || 'Resident',
        i.roomNumber,
        i.baseRent,
        i.electricityCharge || 0,
        i.maintenanceFee || 0,
        i.totalAmount,
        i.received,
        i.status,
        i.paymentMode || 'N/A',
      ]);
    } else if (activeTab === 'occupancy') {
      headers = ['Room #', 'Floor', 'Type', 'Capacity', 'Occupied Beds', 'Available Beds', 'Occupancy Rate %', 'Rent'];
      rows = (occupancyData?.rooms || []).map((r) => [
        r.roomNumber,
        r.floor,
        r.type,
        r.capacity,
        r.occupiedBeds,
        r.availableBeds,
        r.occupancyRate,
        r.rent,
      ]);
    } else if (activeTab === 'complaints') {
      headers = ['Ticket Title', 'Category', 'Room #', 'Priority', 'Status', 'Assigned Staff', 'Created Date'];
      rows = complaints.map((c) => [
        c.title || '',
        c.category,
        c.roomNumber,
        c.priority,
        c.status,
        c.assignedStaffId?.name || 'Unassigned',
        formatDate(c.createdAt),
      ]);
    } else {
      headers = ['Visitor Name', 'Phone', 'Type', 'Room #', 'Host Tenant', 'Entry Time', 'Exit Time', 'Status'];
      rows = visitors.map((v) => [
        v.name || '',
        v.phone,
        v.visitorType,
        v.roomNumber,
        v.tenantName || '',
        new Date(v.entryTime).toLocaleString('en-IN', { timeZone: DEFAULT_TIMEZONE }),
        v.exitTime ? new Date(v.exitTime).toLocaleString('en-IN', { timeZone: DEFAULT_TIMEZONE }) : 'Inside Premises',
        v.status,
      ]);
    }
    const codePart = settings?.pgCode ? `${settings.pgCode}_` : '';
    downloadCSV(`StayDesk_${codePart}Report_${activeTab}_${todayKey()}.csv`, headers, rows);
  };

  const marginPct = financialData?.totalRevenue
    ? ((financialData.netProfit / financialData.totalRevenue) * 100).toFixed(1)
    : '0.0';

  const expenseChartData = (financialData?.expensesByCategory || []).map((row) => ({
    name: row._id,
    value: Number(row.totalAmount) || 0,
  }));

  const pendingByMonth = {};
  for (const inv of financialData?.invoices || []) {
    if (!inv?.period || inv.status === 'cancelled' || inv.status === 'paid') continue;
    const owed = Math.max(0, (Number(inv.totalAmount) || 0) - (Number(inv.received) || 0));
    if (owed > 0) pendingByMonth[inv.period] = (pendingByMonth[inv.period] || 0) + owed;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Analytics & Audit"
        title="Reports & Analytics"
        subtitle="Executive P&L statements, occupancy audits, maintenance SLAs, and PDF/CSV exports."
        actions={
          <>
            <Button variant="secondary" onClick={exportToCSV} disabled={loading || Boolean(error)}>
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
            {activeTab === 'financial' && (
              <Button variant="secondary" disabled={loading || Boolean(error)} onClick={() => downloadCSV(
                'StayDesk_Expenses_' + todayKey() + '.csv',
                ['Date', 'Category', 'Description', 'Amount'],
                (financialData?.expenses || []).map(e => [e.date, e.category, e.description, e.amount])
              )}>Expenses CSV</Button>
            )}
            <Button onClick={generatePDFReport} disabled={loading || Boolean(error)}>
              <Download className="w-4 h-4" />
              Download PDF Report
            </Button>
          </>
        }
      />

      {error && <ErrorState message={error} onRetry={fetchReports} />}

      {summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Collected Revenue"
            numericValue={financialData?.totalRevenue || 0}
            formatValue={(v) => formatCurrency(Math.round(v))}
            hint={`${formatCurrency(summary.financials?.pendingDues || 0)} outstanding`}
            icon={TrendingUp}
            tone="success"
          />
          <StatCard
            label="Net Profit"
            numericValue={financialData?.netProfit || 0}
            formatValue={(v) => formatCurrency(Math.round(v))}
            hint={`${marginPct}% margin`}
            icon={Wallet}
            tone={(financialData?.netProfit || 0) >= 0 ? 'brand' : 'danger'}
          />
          <StatCard
            label="Bed Occupancy"
            numericValue={summary.occupancy?.occupancyRate ?? 0}
            formatValue={(v) => `${Math.round(v)}%`}
            hint={`${summary.occupancy?.occupiedBeds ?? 0} of ${summary.occupancy?.totalBeds ?? 0} beds`}
            icon={BedDouble}
            tone="info"
          />
          <StatCard
            label="Maintenance SLA"
            numericValue={summary.operations?.resolutionRate ?? 0}
            formatValue={(v) => `${Math.round(v)}%`}
            hint={`${summary.operations?.resolvedComplaints ?? 0} of ${summary.operations?.totalComplaints ?? 0} fixed`}
            icon={Wrench}
            tone="warning"
          />
        </div>
      ) : loading ? (
        <CardGridSkeleton count={4} />
      ) : null}

      {/* Tabs with gliding underline */}
      <GlidingTabs
        variant="underline"
        layoutId="reports-tab-underline"
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'financial', label: 'Financial & Invoices Audit', icon: DollarSign },
          { id: 'occupancy', label: 'Occupancy & Bed Utilization', icon: BedDouble },
          { id: 'complaints', label: 'Maintenance & SLA Tickets', icon: Wrench },
          { id: 'visitors', label: 'Security & Gate Register', icon: ShieldCheck },
        ]}
      />

      {loading ? (
        <ListSkeleton rows={6} />
      ) : activeTab === 'financial' ? (
        <div className="space-y-5">
          {/* Date Filter Bar */}
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
              <Calendar className="w-4 h-4 text-brand" />
              <span>Filter Billing Period (Property Timezone):</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <MonthPicker
                ariaLabel="Start month"
                placeholder="Start month"
                value={fromMonth}
                onChange={setFromMonth}
              />
              <span className="text-xs text-ink-subtle">to</span>
              <MonthPicker
                ariaLabel="End month"
                placeholder="End month"
                value={toMonth}
                onChange={setToMonth}
                align="right"
              />
              {(fromMonth || toMonth) && (
                <Button variant="ghost" size="xs" onClick={() => { setFromMonth(''); setToMonth(''); }}>
                  Reset
                </Button>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2">
              <CardHeader title="Revenue vs Expenses Trend" subtitle="Monthly cashflow comparison" />
              <div className="p-5">
                <RevenueExpenseChart
                  data={financialData?.monthlyBreakdown || []}
                  pendingByMonth={pendingByMonth}
                  height={260}
                />
              </div>
            </Card>
            <Card>
              <CardHeader title="Expenses by Category" subtitle="Filtered period breakdown" />
              <div className="p-4">
                <CategoryBreakdownChart data={expenseChartData} height={260} />
              </div>
            </Card>
          </div>

          <DataTable
            columns={[
              { key: 'month', label: 'Month', render: (r) => <span className="font-semibold">{r.month}</span> },
              { key: 'tenantName', label: 'Resident' },
              { key: 'roomNumber', label: 'Room', render: (r) => <span className="tabular-nums">#{r.roomNumber}</span> },
              { key: 'totalAmount', label: 'Billed', align: 'right', render: (r) => <span className="tabular-nums font-medium">{formatCurrency(r.totalAmount)}</span> },
              { key: 'received', label: 'Received', align: 'right', render: (r) => <span className="tabular-nums font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(r.received)}</span> },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'paymentMode', label: 'Mode', render: (r) => <span className="text-xs text-ink-muted">{r.paymentMode || '—'}</span> },
            ]}
            rows={financialData?.invoices || []}
            emptyState={<EmptyState icon={FileText} title="No invoices in this period" />}
          />
        </div>
      ) : activeTab === 'occupancy' ? (
        <DataTable
          columns={[
            { key: 'roomNumber', label: 'Room', render: (r) => <span className="font-bold">#{r.roomNumber}</span> },
            { key: 'floor', label: 'Floor', render: (r) => <span className="tabular-nums">{r.floor === 0 ? 'Ground' : `Floor ${r.floor}`}</span> },
            { key: 'type', label: 'Type', render: (r) => <span className="capitalize">{r.type}</span> },
            { key: 'capacity', label: 'Capacity', align: 'right', render: (r) => <span className="tabular-nums">{r.capacity}</span> },
            { key: 'occupiedBeds', label: 'Occupied', align: 'right', render: (r) => <span className="tabular-nums font-semibold">{r.occupiedBeds}</span> },
            { key: 'availableBeds', label: 'Vacant', align: 'right', render: (r) => <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{r.availableBeds}</span> },
            { key: 'occupancyRate', label: 'Rate', align: 'right', render: (r) => <span className="tabular-nums font-bold">{r.occupancyRate}%</span> },
            { key: 'rent', label: 'Rent / Bed', align: 'right', render: (r) => <span className="tabular-nums">{formatCurrency(r.rent)}</span> },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          rows={occupancyData?.rooms || []}
          rowKey="roomNumber"
          emptyState={<EmptyState icon={BedDouble} title="No rooms configured" />}
        />
      ) : activeTab === 'complaints' ? (
        <DataTable
          columns={[
            { key: 'title', label: 'Ticket', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'category', label: 'Category', render: (r) => <span className="capitalize text-xs text-ink-muted">{r.category}</span> },
            { key: 'roomNumber', label: 'Room', render: (r) => <span className="tabular-nums">#{r.roomNumber}</span> },
            { key: 'priority', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'assignee', label: 'Assigned To', render: (r) => <span className="text-xs text-ink-muted">{r.assignedStaffId?.name || 'Unassigned'}</span> },
            { key: 'createdAt', label: 'Logged', render: (r) => <span className="text-xs text-ink-subtle tabular-nums">{formatDate(r.createdAt)}</span> },
          ]}
          rows={complaints}
          emptyState={<EmptyState icon={Wrench} title="No maintenance tickets logged" />}
        />
      ) : (
        <DataTable
          columns={[
            { key: 'name', label: 'Visitor', render: (r) => <span className="font-semibold">{r.name}</span> },
            { key: 'phone', label: 'Phone', render: (r) => <span className="tabular-nums text-xs text-ink-muted">{r.phone}</span> },
            { key: 'visitorType', label: 'Type' },
            { key: 'roomNumber', label: 'Room', render: (r) => <span className="tabular-nums">#{r.roomNumber}</span> },
            { key: 'tenantName', label: 'Host' },
            { key: 'entryTime', label: 'Entry', render: (r) => <span className="text-xs text-ink-subtle tabular-nums">{formatDate(r.entryTime)}</span> },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          rows={visitors}
          emptyState={<EmptyState icon={ShieldCheck} title="No visitor logs recorded" />}
        />
      )}
    </div>
  );
};

export default Reports;

async function loadFinancialReport(params) {
  const first = await api.get('/reports/financial', { params });
  const data = first.data.data;
  const { pages, invoiceCount, expenseCount } = data.pagination;
  for (let page = 2; page <= pages; page++) {
    const response = await api.get('/reports/financial', { params: { ...params, page } });
    const next = response.data.data;
    if (next.pagination.invoiceCount !== invoiceCount || next.pagination.expenseCount !== expenseCount ||
        next.totalRevenue !== data.totalRevenue || next.totalExpenses !== data.totalExpenses)
      throw new Error('Report changed during download');
    data.invoices.push(...next.invoices);
    data.expenses.push(...next.expenses);
  }
  for (const [rows, count] of [[data.invoices, invoiceCount], [data.expenses, expenseCount]]) {
    if (rows.length !== count || new Set(rows.map(row => row._id)).size !== count)
      throw new Error('Incomplete report');
  }
  return first;
}
