import React, { useState, useEffect, useCallback } from 'react';
import { House } from '../components/House';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { formatCurrency } from '../config/brand';
import { DonutChart, CashflowAreaChart } from '../components/Charts';
import {
  Card,
  CardHeader,
  StatCard,
  PageHeader,
  Button,
  Badge,
  StatusBadge,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  StaggerGrid,
  StaggerItem,
} from '../components/ui';
import {
  BedDouble,
  Users,
  Receipt,
  AlertCircle,
  ArrowUpRight,
  DoorOpen,
  Megaphone,
  Wrench,
  Clock,
  Check,
  RefreshCw,
  Wallet,
  Building,
  Layers,
  PlusCircle,
  ClipboardList,
  TrendingUp,
  UserPlus,
  Settings,
  KeyRound,
  Copy,
} from 'lucide-react';

const getActivityIcon = (text = '') => {
  const lower = String(text).toLowerCase();
  if (lower.includes('paid') || lower.includes('payment') || lower.includes('invoice')) {
    return { icon: Receipt, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' };
  }
  if (lower.includes('onboard') || lower.includes('tenant') || lower.includes('register')) {
    return { icon: UserPlus, tone: 'bg-brand-soft text-brand-text' };
  }
  if (lower.includes('complaint') || lower.includes('ticket') || lower.includes('resolv')) {
    return { icon: Wrench, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400' };
  }
  return { icon: Settings, tone: 'bg-surface-muted text-ink-muted' };
};

const countLabel = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's');

export const DashboardOverview = () => {
  const { user } = useAuth();
  const toast = useToast();
  const role = user?.role || 'tenant';

  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [cashflow, setCashflow] = useState([]);
  const [pendingByMonth, setPendingByMonth] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboardData = useCallback(async () => {
    try {
      setError('');
      setRefreshing(true);
      const [statsRes, actRes, finRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/activities').catch(() => ({ data: { data: [] } })),
        role === 'admin'
          ? api.get('/reports/financial').catch(() => ({ data: { data: null } }))
          : Promise.resolve({ data: { data: null } }),
      ]);
      if (statsRes.data?.success) setStats(statsRes.data.data);
      if (actRes.data?.success) setActivities(actRes.data.data || []);
      if (finRes.data?.success && Array.isArray(finRes.data.data?.monthlyBreakdown)) {
        setCashflow(finRes.data.data.monthlyBreakdown);
        const pendingMap = {};
        for (const inv of finRes.data.data.invoices || []) {
          if (!inv?.period || inv.status === 'cancelled' || inv.status === 'paid') continue;
          const owed = Math.max(0, (Number(inv.totalAmount) || 0) - (Number(inv.received) || 0));
          if (owed > 0) pendingMap[inv.period] = (pendingMap[inv.period] || 0) + owed;
        }
        setPendingByMonth(pendingMap);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load dashboard data';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [toast, role]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-72 rounded-2xl sd-skeleton" />
        <CardGridSkeleton count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="h-72 rounded-2xl sd-skeleton lg:col-span-2" />
          <div className="h-72 rounded-2xl sd-skeleton" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="welcome">
        <House/>
        <PageHeader
          badge={`${role} workspace`}
          title={`${greeting}, ${user?.name?.split(' ')[0] || 'there'}`}
          subtitle={
            role === 'admin'
              ? 'Review occupancy, payments and open repairs.'
              : role === 'tenant'
              ? 'Your assigned room, outstanding rent balance, and recent notices.'
              : 'Maintenance queue, room readiness, and assigned property tasks.'
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {user?.pgCode && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="lg:hidden"
                  onClick={() => {
                    navigator.clipboard?.writeText(user.pgCode).then(() => toast.success(`Copied PG Code: ${user.pgCode}`)).catch(() => {});
                  }}
                  title="Copy PG invite code"
                >
                  <KeyRound className="w-3.5 h-3.5 text-accent" />
                  <span className="font-mono">{user.pgCode}</span>
                  <Copy className="w-3 h-3 text-ink-subtle" />
                </Button>
              )}
              <Button variant="secondary" onClick={fetchDashboardData} loading={refreshing}>
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </Button>
            </div>
          }
        />
      </div>

      {error && <ErrorState message={error} onRetry={fetchDashboardData} />}

      {/* ==================== ADMIN VIEW ==================== */}
      {role === 'admin' && stats && (
        <>
          <StaggerGrid className="overview grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StaggerItem>
              <StatCard
                label="Occupancy Rate"
                numericValue={stats.occupancy.occupancyRate}
                formatValue={(v) => `${Math.round(v)}%`}
                hint={`${stats.occupancy.occupiedBeds} of ${countLabel(stats.occupancy.totalBeds, 'bed')} filled`}
                icon={BedDouble}
                tone="brand"
                footer={
                  <>
                    <span>{stats.occupancy.availableBeds} vacant across {countLabel(stats.occupancy.totalRooms, 'room')}</span>
                    <Link to="/rooms" className="text-brand-text font-semibold inline-flex items-center gap-0.5 hover:underline">
                      View <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </>
                }
              />
            </StaggerItem>

            <StaggerItem>
              <StatCard
                label="Revenue Collected"
                numericValue={stats.financials.revenueCollected}
                formatValue={(v) => formatCurrency(Math.round(v))}
                hint="All-time verified receipts"
                icon={Wallet}
                tone="success"
                footer={
                  <>
                    <span>Expenses: {formatCurrency(stats.financials.totalExpenses)}</span>
                    <Link to="/reports" className="text-brand font-semibold inline-flex items-center gap-0.5 hover:underline">
                      P&amp;L <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </>
                }
              />
            </StaggerItem>

            <StaggerItem>
              <StatCard
                label="Pending Dues"
                numericValue={stats.financials.pendingDues}
                formatValue={(v) => formatCurrency(Math.round(v))}
                hint={stats.financials.pendingDues > 0 ? 'Awaiting settlement' : 'All dues settled'}
                icon={Receipt}
                tone="warning"
                footer={
                  <>
                    <span>{countLabel(stats.totalTenants, 'active resident')}</span>
                    <Link to="/invoices" className="text-brand font-semibold inline-flex items-center gap-0.5 hover:underline">
                      Invoices <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </>
                }
              />
            </StaggerItem>

            <StaggerItem>
              <StatCard
                label="Open Complaints"
                numericValue={stats.complaints.open}
                formatValue={(v) => String(Math.round(v))}
                hint={`${stats.complaints.highPriority} high / urgent priority`}
                icon={AlertCircle}
                tone="danger"
                footer={
                  <>
                    <span>{countLabel(stats.complaints.total, 'total ticket')}</span>
                    <Link to="/complaints" className="text-brand font-semibold inline-flex items-center gap-0.5 hover:underline">
                      Review <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </>
                }
              />
            </StaggerItem>
          </StaggerGrid>

          {/* Row 2: Cashflow Hero Chart + Inventory Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7 flex flex-col">
              <CardHeader
                title="Cashflow Overview"
                subtitle="Monthly verified receipts vs operating expenses"
                icon={TrendingUp}
                actions={
                  cashflow.length >= 2 ? (
                    <div className="flex items-center gap-3 text-[11px] font-medium text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#4465f6]" /> Revenue
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#ec6437]" /> Expenses
                      </span>
                      {cashflow.length >= 2 && cashflow[cashflow.length - 1]?.revenue === 0 && (cashflow[cashflow.length - 1]?.invoiceCount ?? 0) === 0 && (
                        <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                          <span className="w-2 h-2 rounded-full border-[1.5px] border-dashed border-amber-500" /> Open (*)
                        </span>
                      )}
                    </div>
                  ) : null
                }
              />
              <div className="p-5 flex-1 flex flex-col justify-center">
                <CashflowAreaChart data={cashflow} pendingByMonth={pendingByMonth} height={180} />
              </div>
            </Card>

            <Card className="lg:col-span-5 flex flex-col">
              <CardHeader title="Inventory by Type" subtitle={countLabel(stats.occupancy.totalBeds, 'registered bed')} icon={Layers} />
              <div className="inventory-detail p-5 flex-1 flex items-center gap-5">
                <DonutChart
                  percentage={stats.occupancy.occupancyRate}
                  label="Occupied"
                  sublabel={`${stats.occupancy.occupiedBeds}/${stats.occupancy.totalBeds}`}
                  size={128}
                  strokeWidth={10}
                  color="rgb(var(--color-brand))"
                />
                {(() => {
                  const items = [
                    { key: 'single', label: 'Single', count: stats.roomTypes?.single || 0, bar: 'bg-brand' },
                    { key: 'double', label: 'Double', count: stats.roomTypes?.double || 0, bar: 'bg-emerald-500' },
                    { key: 'triple', label: 'Triple', count: stats.roomTypes?.triple || 0, bar: 'bg-amber-500' },
                    { key: 'dormitory', label: 'Dormitory', count: stats.roomTypes?.dormitory || 0, bar: 'bg-sky-500' },
                  ];
                  const totalUnits = items.reduce((s, x) => s + x.count, 0) || 1;
                  return (
                    <div className="space-y-3 flex-1 min-w-0">
                      {items.map((item) => {
                        const pct = Math.round((item.count / totalUnits) * 100);
                        return (
                          <div key={item.key}>
                            <div className="flex justify-between text-xs font-medium text-ink-muted mb-1">
                              <span>{item.label}</span>
                              <span className="font-semibold text-ink tabular-nums">{item.count} ({pct}%)</span>
                            </div>
                            <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                              <div style={{ width: pct + '%' }}
                                className={`h-full rounded-full ${item.bar}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </Card>
          </div>

          {/* Row 3: Quick Actions + Activity Stream */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-5">
              <CardHeader title="Quick Actions" subtitle="Jump straight into daily workflows" icon={PlusCircle} />
              <div className="p-5 grid grid-cols-2 gap-3">
                {[
                  { to: '/rooms', label: 'Manage Rooms', icon: DoorOpen, tone: 'bg-brand-soft text-brand-text' },
                  { to: '/tenants', label: 'Onboard Tenant', icon: Users, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
                  { to: '/invoices', label: 'Rent Invoices', icon: Receipt, tone: 'bg-accent-soft text-accent' },
                  { to: '/notices', label: 'Post Notice', icon: Megaphone, tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
                ].map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.to}
                      to={act.to}
                      className="p-4 rounded-xl bg-surface-muted/50 hover:bg-surface-muted border border-line dark:border-white/[0.06] hover:border-line-strong transition-all duration-200 flex flex-col items-center text-center gap-2.5 group hover:-translate-y-0.5"
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${act.tone}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-semibold text-ink inline-flex items-center gap-1">
                        {act.label}
                        <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-brand" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader
                title="Activity Stream"
                subtitle="Latest property & ledger events"
                icon={Clock}
                actions={<Badge tone="success" dot>Live</Badge>}
              />
              <div className="p-4 max-h-[268px] overflow-y-auto space-y-2">
                {activities.length === 0 ? (
                  <p className="text-xs text-ink-subtle text-center py-8">No recent activity recorded yet.</p>
                ) : (
                  activities.slice(0, 12).map((act) => {
                    const meta = getActivityIcon(`${act.title || ''} ${act.description || ''}`);
                    const Icon = meta.icon;
                    return (
                      <div
                        key={act.id}
                        className="p-3 rounded-xl bg-surface-muted/40 hover:bg-surface-muted/80 border border-line/70 dark:border-white/[0.05] flex items-start gap-3 transition-colors"
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.tone}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-ink leading-snug">{act.title}</p>
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 mt-0.5">
                            <span className="text-[11px] text-ink-subtle">{act.description}</span>
                            <span className="text-[10px] text-ink-subtle/90 whitespace-nowrap tabular-nums">{act.timestamp}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* ==================== TENANT VIEW ==================== */}
      {role === 'tenant' && stats && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2 p-6">
            {stats.room ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-line">
                  <div>
                    <Badge tone="success" dot>Active Stay</Badge>
                    <h2 className="font-display text-2xl font-bold text-ink mt-2">
                      Room #{stats.room.roomNumber}
                    </h2>
                    <p className="text-xs text-ink-muted capitalize mt-0.5">
                      {stats.room.type} Sharing · Floor {stats.room.floor}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle block">Monthly Rent</span>
                    <span className="font-display text-2xl font-bold text-brand-text tabular-nums">
                      {formatCurrency(stats.room.rent)}
                    </span>
                  </div>
                </div>

                <div className="mt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle mb-2.5">Included Amenities</h3>
                  <div className="flex flex-wrap gap-2">
                    {(stats.room.amenities || []).length > 0 ? (
                      stats.room.amenities.map((amenity) => (
                        <span key={amenity} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted border border-line text-xs font-medium text-ink">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          {amenity}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-ink-subtle">Standard room amenities included</span>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <EmptyState
                icon={DoorOpen}
                title="No Room Assigned Yet"
                description="Contact your PG administrator to complete your room and bed allocation."
                className="border-0 py-8"
              />
            )}

            <div className="mt-6 pt-4 border-t border-line flex flex-wrap gap-2.5">
              <Link to="/invoices">
                <Button size="sm">
                  <Receipt className="w-3.5 h-3.5" />
                  View Invoices &amp; Pay
                </Button>
              </Link>
              <Link to="/complaints">
                <Button variant="secondary" size="sm">
                  <Wrench className="w-3.5 h-3.5" />
                  Raise Maintenance Ticket
                </Button>
              </Link>
            </div>
          </Card>

          <div className="space-y-5">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Rent Summary</h3>
                <Receipt className="w-4 h-4 text-brand-text" />
              </div>

              <div className="p-4 rounded-xl bg-surface-muted/70 border border-line space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-ink-muted">Total Outstanding</span>
                  <StatusBadge status={stats.invoiceSummary?.totalPending > 0 ? 'pending' : 'paid'} label={stats.invoiceSummary?.totalPending > 0 ? 'Due' : 'Settled'} />
                </div>
                <p className="font-display text-2xl font-bold text-ink tabular-nums">
                  {formatCurrency(stats.invoiceSummary?.totalPending || 0)}
                </p>
                {stats.invoiceSummary?.latestInvoice && (
                  <p className="text-[11px] text-ink-subtle pt-1 border-t border-line">
                    Latest: {stats.invoiceSummary.latestInvoice.month} ({formatCurrency(stats.invoiceSummary.latestInvoice.totalAmount)})
                  </p>
                )}
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">Announcements</h3>
                <Link to="/notices" className="text-xs font-semibold text-brand hover:underline">See all</Link>
              </div>
              <div className="space-y-2">
                {(stats.latestNotices || []).length === 0 ? (
                  <p className="text-xs text-ink-subtle py-4 text-center">No announcements right now.</p>
                ) : (
                  stats.latestNotices.map((notice) => (
                    <div key={notice._id} className="p-3 rounded-xl bg-surface-muted/50 border border-line">
                      <p className="text-xs font-semibold text-ink truncate">{notice.title}</p>
                      <p className="text-[11px] text-ink-muted mt-0.5 line-clamp-2">{notice.content}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ==================== STAFF VIEW ==================== */}
      {role === 'staff' && stats && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card className="lg:col-span-2">
            <CardHeader
              title={`Active Maintenance Queue (${stats.maintenance.assignedTasks} assigned to you)`}
              subtitle="Highest priority open & unassigned tasks"
              icon={Wrench}
              actions={
                <Link to="/my-tasks">
                  <Button variant="secondary" size="xs">
                    My Tasks <ArrowUpRight className="w-3 h-3" />
                  </Button>
                </Link>
              }
            />
            <div className="p-5 space-y-3">
              {(stats.maintenance.pendingTasks || []).length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="Queue is clear"
                  description="No open maintenance tasks right now."
                  className="border-0 py-8"
                />
              ) : (
                stats.maintenance.pendingTasks.map((task) => (
                  <div key={task._id} className="p-4 rounded-xl bg-surface-muted/50 border border-line flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge tone="brand" dot={false}>Room #{task.roomNumber}</Badge>
                        <StatusBadge status={task.priority} />
                      </div>
                      <p className="text-sm font-semibold text-ink mt-1.5">{task.title}</p>
                      <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{task.description}</p>
                    </div>
                    <StatusBadge status={task.status} className="self-start" />
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Facility Snapshot" icon={Building} />
            <div className="p-5 space-y-3">
              <div className="p-3.5 rounded-xl bg-surface-muted/60 border border-line flex items-center justify-between text-xs">
                <span className="text-ink-muted font-medium">Rooms under maintenance</span>
                <Badge tone="warning" dot={false}>{stats.roomsUnderMaintenance}</Badge>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-muted/60 border border-line flex items-center justify-between text-xs">
                <span className="text-ink-muted font-medium">Total property rooms</span>
                <span className="font-bold text-ink tabular-nums">{stats.totalRooms}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-muted/60 border border-line flex items-center justify-between text-xs">
                <span className="text-ink-muted font-medium">High / urgent tasks</span>
                <Badge tone="danger" dot={false}>{stats.maintenance?.highPriority || 0}</Badge>
              </div>

              <div className="pt-3 border-t border-line space-y-2">
                <Link to="/my-tasks" className="block">
                  <Button className="w-full"><ClipboardList className="w-4 h-4" /> Open My Queue</Button>
                </Link>
                <Link to="/rooms" className="block">
                  <Button variant="secondary" className="w-full"><DoorOpen className="w-4 h-4" /> Inspect Rooms</Button>
                </Link>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default DashboardOverview;
