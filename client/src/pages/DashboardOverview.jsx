import React, { useState, useEffect, useCallback } from 'react';
import { House } from '../components/House';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { formatCurrency } from '../config/brand';
import { DonutChart } from '../components/DonutChart';
import { DashboardCashflow } from '../components/DashboardCashflow';
import './Dashboard.css';
import {
  Card,
  CardHeader,
  PageHeader,
  Button,
  Badge,
  StatusBadge,
  EmptyState,
  ErrorState,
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

function Metric({ to, label, icon: Icon, value, hint, tone }) {
  return (
    <Link to={to} data-tone={tone} className="metric dash-link border border-line rounded-2xl shadow-card text-ink">
      <span className="metric-label"><Icon size={16}/>{label}<ArrowUpRight size={15}/></span>
      <strong className="font-display tabular-nums" style={{ '--digits': String(value).length }}>{value}</strong>
      <span className="text-ink-muted text-xs">{hint}</span>
    </Link>
  );
}

const countLabel = (n, unit) => n + ' ' + unit + (n === 1 ? '' : 's');

export const DashboardOverview = () => {
  const { user } = useAuth();
  const toast = useToast();
  const role = user?.role || 'tenant';

  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState();
  const [cashflow, setCashflow] = useState();
  const request = React.useRef(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchDashboardData = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setRefreshing(true);
    setError('');
    const main = api.get('/dashboard/stats', { signal }).then(({ data }) => {
      if (!signal.aborted) setStats(data.data);
    }).catch(err => {
      if (!signal.aborted) setError(err.response?.data?.message || 'Could not refresh dashboard data.');
    }).finally(() => {
      if (!signal.aborted) setLoading(false);
    });

    const jobs = [main];
    if (role === 'admin') {
      // Keep the overview usable while secondary panels load.
      jobs.push(
        api.get('/dashboard/activities?view=dashboard', { signal })
          .then(({ data }) => { if (!signal.aborted) setActivities(data.data); })
          .catch(() => { if (!signal.aborted) setActivities(null); }),
        api.get('/reports/financial?view=dashboard', { signal })
          .then(({ data }) => { if (!signal.aborted) setCashflow(data.data.monthlyBreakdown); })
          .catch(() => { if (!signal.aborted) setCashflow(null); })
      );
    }
    await Promise.all(jobs);
    if (!signal.aborted) setRefreshing(false);
  }, [role]);

  useEffect(() => {
    fetchDashboardData();
    return () => request.current?.abort();
  }, [fetchDashboardData]);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div className="dashboard">
      <div className="welcome">
        <House/>
        <PageHeader
          badge={(role === 'tenant' ? 'Resident' : role) + ' workspace'}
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
                    const failed = () => toast.info('Copy this PG code manually: ' + user.pgCode);
                    if (!navigator.clipboard?.writeText) return failed();
                    navigator.clipboard.writeText(user.pgCode).then(() => toast.success('PG code copied')).catch(failed);
                  }}
                  title="Copy PG invite code"
                >
                  <KeyRound className="w-3.5 h-3.5 text-accent" />
                  <span className="font-mono break-all whitespace-normal">{user.pgCode}</span>
                  <Copy className="w-3 h-3 text-ink-subtle" />
                </Button>
              )}
              <Button variant="secondary" onClick={fetchDashboardData} loading={refreshing}>
                {!refreshing && <RefreshCw className="w-3.5 h-3.5" />}
                Refresh
              </Button>
            </div>
          }
        />
      </div>

      {loading && (
        <div role="status" aria-label="Loading dashboard" className={'overview ' + (role === 'staff' ? 'staff-overview' : role === 'tenant' ? 'resident-overview' : '')}>
          {Array.from({ length: role === 'admin' ? 4 : role === 'staff' ? 3 : 2 }, (_, i) => (
            <div key={i} className="sd-skeleton rounded-2xl h-28"/>
          ))}
        </div>
      )}
      {error && <ErrorState message={error} onRetry={fetchDashboardData} />}

      {/* ==================== ADMIN VIEW ==================== */}
      {role === 'admin' && stats && (
        <>
          <div className="overview">
            <Metric to="/rooms" label="Occupancy" value={stats.occupancy.occupancyRate + '%'} icon={BedDouble} tone="brand"
              hint={stats.occupancy.availableBeds + ' vacant of ' + countLabel(stats.occupancy.totalBeds, 'bed')} />
            <Metric to="/reports" label="Collected" value={formatCurrency(stats.financials.revenueCollected)} icon={Wallet} tone="success"
              hint={'All-time costs ' + formatCurrency(stats.financials.totalExpenses)} />
            <Metric to="/invoices" label="Pending dues" value={formatCurrency(stats.financials.pendingDues)} icon={Receipt} tone="warning"
              hint={countLabel(stats.totalTenants, 'active resident')} />
            <Metric to="/complaints" label="Open tickets" value={stats.complaints.open} icon={AlertCircle} tone="danger"
              hint={stats.complaints.highPriority + ' high or urgent · ' + stats.complaints.total + ' total'} />
          </div>

          <div className="dashboard-pair">
            <DashboardCashflow months={cashflow} />
            <Card className="flex flex-col">
              <CardHeader title="Room types" subtitle={countLabel(stats.occupancy.totalRooms, 'room')} icon={Layers} />
              <div className="inventory-detail dashboard-pad flex-1 flex items-center gap-5">
                <DonutChart
                  percentage={stats.occupancy.occupancyRate}
                  label="Occupied"
                  sublabel={`${stats.occupancy.occupiedBeds}/${stats.occupancy.totalBeds}`}
                  size={112}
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
          <div className="dashboard-pair actions-activity">
            <Card className="dashboard-actions">
              <CardHeader title="Quick Actions" subtitle="Jump straight into daily workflows" icon={PlusCircle} />
              <div className="dashboard-pad grid grid-cols-2 gap-3">
                {[
                  { to: '/rooms', label: 'Manage Rooms', icon: DoorOpen, tone: 'bg-brand-soft text-brand-text' },
                  { to: '/tenants?onboard=true', label: 'Onboard Tenant', icon: Users, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
                  { to: '/invoices', label: 'Rent Invoices', icon: Receipt, tone: 'bg-accent-soft text-accent' },
                  { to: '/notices?compose=true', label: 'Post Notice', icon: Megaphone, tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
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

            <Card className="dashboard-activity">
              <CardHeader
                title="Activity Stream"
                subtitle="Latest property & ledger events"
                icon={Clock}

              />
              <div className="p-4 max-h-[268px] overflow-y-auto space-y-2">
                {activities === undefined ? <div className="sd-skeleton h-20 rounded-lg" /> : activities === null ? (
                  <p className="text-sm text-ink-muted">Activity unavailable. Refresh to retry.</p>
                ) : activities.length === 0 ? (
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
                            <span className="text-[10px] text-ink-subtle/90 tabular-nums">{act.timestamp}</span>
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

      {role === 'tenant' && stats && <ResidentDashboard stats={stats} />}
      {role === 'staff' && stats && <StaffDashboard stats={stats} />}
    </div>
  );
};

function ResidentDashboard({ stats }) {
  const { room, invoiceSummary, latestNotices = [], complaints } = stats;
  const { latestInvoice, totalPending } = invoiceSummary;
  return (
    <>
      <div className="overview resident-overview">
        <Metric to="/invoices" label="Rent due" value={formatCurrency(totalPending)} tone={totalPending ? 'warning' : 'success'}
          hint={totalPending ? 'View invoices & pay' : latestInvoice ? 'All invoices settled' : 'No invoices yet'} icon={Receipt}/>
        <Metric to="/complaints" label="Open tickets" value={complaints.activeCount} tone="brand" hint="Get help or track repairs" icon={Wrench}/>
      </div>
      <div className="dashboard-pair">
        <Card>
          <CardHeader icon={DoorOpen} title="My stay" actions={room && <Badge tone="success" dot>Active stay</Badge>}/>
          <div className="dashboard-pad">
            {room ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-ink">Room #{room.roomNumber}</h2>
                    <p className="text-xs text-ink-muted capitalize">{room.type} · Floor {room.floor}</p>
                  </div>
                  <div>
                    <span className="font-display text-xl font-bold text-brand-text">{formatCurrency(room.rent)}</span>
                    <p className="text-xs text-ink-muted">Monthly rent</p>
                  </div>
                </div>
                {room.amenities?.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-4" aria-label="Included amenities">
                    {room.amenities.map(amenity => (
                      <span key={amenity} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted text-xs font-medium text-ink">
                        <Check size={14} className="text-emerald-600"/>{amenity}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : <p className="text-sm text-ink-muted">No room assigned yet. Contact your PG administrator for a bed.</p>}
            {latestInvoice && <p className="mt-4 text-sm text-ink-muted">Latest invoice · {latestInvoice.month} · {formatCurrency(latestInvoice.totalAmount)}</p>}
            <div className="dash-actions">
              <Button as={Link} to="/invoices"><Receipt size={16}/>{totalPending ? 'View invoices & pay' : 'View invoices'}</Button>
              <Button as={Link} to="/complaints?raise=true" variant="secondary"><Wrench size={16}/>Raise a ticket</Button>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader icon={Megaphone} title="Announcements" actions={<Link className="dash-more" to="/notices">See all <ArrowUpRight size={14}/></Link>} />
          <div className="dashboard-pad space-y-2">
            {latestNotices.length === 0 && <p className="text-sm text-ink-muted">No announcements right now.</p>}
            {latestNotices.map(notice => (
              <Link key={notice._id} to="/notices" className="dash-link block rounded-xl bg-surface-muted/60 p-3">
                <p className="text-sm font-semibold text-ink">{notice.title}</p>
                <p className="text-xs text-ink-muted mt-1 line-clamp-2">{notice.content}</p>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

function StaffDashboard({ stats }) {
  const { maintenance, roomsUnderMaintenance, totalRooms } = stats;
  return (
    <>
      <div className="overview staff-overview">
        <Metric to="/my-tasks" label="My tasks" value={maintenance.assignedTasks} tone="brand" hint="Assigned to me" icon={ClipboardList}/>
        <Metric to="/complaints" label="Priority" value={maintenance.highPriority} tone="danger" hint="High or urgent" icon={AlertCircle}/>
        <Metric to="/rooms" label="Room repairs" value={roomsUnderMaintenance} tone="warning" hint={'Out of ' + countLabel(totalRooms, 'room')} icon={Building}/>
      </div>
      <Card className="task-queue">
        <CardHeader title="Maintenance queue" subtitle="Your tasks and unassigned tickets, highest priority first" icon={Wrench}
          actions={<Button as={Link} to="/my-tasks" variant="secondary">My tasks <ArrowUpRight size={15}/></Button>}/>
        <div className="dashboard-pad space-y-2">
          {maintenance.pendingTasks.length === 0 &&
            <EmptyState icon={ClipboardList} title="Queue is clear" description="No open maintenance tasks right now." className="border-0 py-6"/>}
          {maintenance.pendingTasks.map(task => (
            <Link key={task._id} to={'/complaints?search=' + encodeURIComponent(task.ticketNumber || task.title)}
              className="dash-link task-row bg-surface-muted/50 border border-line rounded-xl">
              <div className="flex items-center flex-wrap gap-2">
                <span className="font-semibold text-sm">Room #{task.roomNumber}</span>
                <StatusBadge status={task.priority}/>
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-ink">{task.title}</p>
                <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{task.description}</p>
              </div>
              <div className="flex gap-2 items-center">
                <StatusBadge status={task.status}/>
                <span className="text-xs text-ink-muted">{task.assignedStaffId ? 'Assigned to you' : 'Unassigned'}</span>
                <ArrowUpRight size={16} className="ml-auto text-brand-text" />
              </div>
            </Link>
          ))}
        </div>
      </Card>
    </>
  );
}

export default DashboardOverview;
