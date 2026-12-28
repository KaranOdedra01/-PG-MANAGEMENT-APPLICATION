import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { downloadCSV } from '../utils/csvExport';
import { DEFAULT_TIMEZONE, formatDate, formatTime } from '../config/brand';
import api from '../api/axios';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import {
  Card,
  StatCard,
  PageHeader,
  Button,
  Badge,
  StatusBadge,
  Modal,
  FormField,
  Input,
  Select,
  ListSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
  EASE_OUT,
} from '../components/ui';
import {
  ShieldCheck,
  LogOut,
  Clock,
  Search,
  Plus,
  Download,
  Phone,
  Truck,
  Users,
  Wrench,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

const PAGE_SIZE = 20;

const VISITOR_TYPES = {
  Family: { icon: Users, tone: 'bg-accent-soft text-accent' },
  Friend: { icon: Sparkles, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' },
  Delivery: { icon: Truck, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400' },
  Maintenance: { icon: Wrench, tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400' },
  Official: { icon: ShieldCheck, tone: 'bg-brand-soft text-brand-text' },
  Other: { icon: Users, tone: 'bg-surface-muted text-ink-muted' },
};

const formatStamp = (value) => `${formatDate(value, { day: '2-digit', month: 'short' })}, ${formatTime(value)}`;

export const Visitors = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const [visitors, setVisitors] = useState([]);
  const [activeStats, setActiveStats] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [isCheckinOpen, setIsCheckinOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    visitorType: 'Friend',
    roomNumber: '',
    tenantName: '',
    purpose: 'Casual Visit',
    vehicleNumber: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [listRes, actRes, roomRes] = await Promise.all([
        api.getAll('/visitors'),
        api.get('/visitors/active'),
        api.get('/rooms').catch(() => ({ data: { data: [] } })),
      ]);
      if (listRes.data?.success) setVisitors(listRes.data.data || []);
      if (actRes.data?.success) setActiveStats(actRes.data.data);
      if (roomRes.data?.success) setRooms(roomRes.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load visitor logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredVisitors = visitors.filter((v) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (v.name || '').toLowerCase().includes(q) ||
      (v.phone || '').toLowerCase().includes(q) ||
      (v.tenantName || '').toLowerCase().includes(q) ||
      String(v.roomNumber || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || v.status === statusFilter;
    const matchesType = typeFilter === 'all' || (v.visitorType || '').toLowerCase() === typeFilter.toLowerCase();
    return matchesSearch && matchesStatus && matchesType;
  });

  const safePage = Math.min(currentPage, Math.max(1, Math.ceil(filteredVisitors.length / PAGE_SIZE)));
  const pageItems = filteredVisitors.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedRoomObj = rooms.find((r) => r.roomNumber === formData.roomNumber);
  const roomResidents = selectedRoomObj?.tenants || [];

  const openCheckinModal = () => {
    const firstRoom = rooms[0];
    setFormData({
      name: '',
      phone: '',
      visitorType: 'Friend',
      roomNumber: firstRoom?.roomNumber || '',
      tenantName: firstRoom?.tenants?.[0]?.name || '',
      purpose: 'Casual Visit',
      vehicleNumber: '',
    });
    setModalError('');
    setIsCheckinOpen(true);
  };

  const handleCheckinSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await api.post('/visitors', formData);
      toast.success(`${formData.name} checked in to Room #${formData.roomNumber}`);
      setIsCheckinOpen(false);
      fetchData();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Failed to check in visitor');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckout = async (id) => {
    try {
      await api.patch(`/visitors/${id}/checkout`);
      toast.success('Visitor checked out');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check out visitor');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/visitors/${deleteTargetId}`);
      setDeleteTargetId(null);
      toast.success('Visitor log removed');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete visitor log');
    } finally {
      setDeleteLoading(false);
    }
  };

  const exportToCSV = () => {
    if (filteredVisitors.length === 0) return toast.warning('No visitor records available to export');
    const headers = ['Entry Time', 'Exit Time', 'Visitor Name', 'Phone', 'Type', 'Room #', 'Host Resident', 'Purpose', 'Vehicle #', 'Status'];
    const rows = filteredVisitors.map((v) => [
      formatStamp(v.entryTime),
      v.exitTime ? formatStamp(v.exitTime) : 'Still Inside',
      v.name,
      v.phone,
      v.visitorType,
      v.roomNumber,
      v.tenantName,
      v.purpose || '',
      v.vehicleNumber || 'N/A',
      v.status,
    ]);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TIMEZONE }).format(new Date());
    downloadCSV(`StayDesk_Visitor_Log_${today}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Gate Security"
        title="Visitor Logs"
        subtitle="Check-in register with host verification, late-night flags, and audit exports."
        actions={
          <>
            <Button variant="secondary" onClick={exportToCSV}>
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
            <Button onClick={openCheckinModal}>
              <Plus className="w-4 h-4" />
              Check-In Visitor
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Logged" value={visitors.length} icon={ShieldCheck} tone="brand" />
        <StatCard label="Currently Inside" value={activeStats?.totalCurrentlyInside || 0} icon={Clock} tone="info" />
        <StatCard label="Deliveries" value={visitors.filter((v) => v.visitorType === 'Delivery').length} icon={Truck} tone="warning" />
        <StatCard label="Checked Out" value={visitors.filter((v) => v.status === 'checked-out').length} icon={CheckCircle2} tone="success" />
      </div>

      {error && <ErrorState message={error} onRetry={fetchData} />}

      <Card className="p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
          <Input
            type="text"
            aria-label="Search visitors"
            placeholder="Search visitor, phone, host, room..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className="pl-10 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by visitor type"
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setCurrentPage(1); }}
            className="w-auto py-2 text-xs"
          >
            <option value="all">All Types</option>
            <option value="family">Family</option>
            <option value="friend">Friend</option>
            <option value="delivery">Delivery</option>
            <option value="maintenance">Service / Worker</option>
            <option value="official">Official</option>
            <option value="other">Other</option>
          </Select>

          <GlidingTabs
            layoutId="visitors-status-tab"
            value={statusFilter}
            onChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}
            items={[
              { id: 'all', label: 'All' },
              { id: 'inside', label: 'Inside' },
              { id: 'expected', label: 'Expected' },
              { id: 'checked-out', label: 'Exited' },
            ]}
          />

          <Button variant="secondary" size="icon" onClick={fetchData} aria-label="Reload visitor logs">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {loading ? (
        <ListSkeleton rows={6} />
      ) : filteredVisitors.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No visitor records found"
          description="Check in a visitor at the gate or clear your active filters."
          action={<Button onClick={openCheckinModal}><Plus className="w-4 h-4" /> Check-In Visitor</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            <AnimatePresence mode="popLayout">
            {pageItems.map((vis) => {
              const meta = VISITOR_TYPES[vis.visitorType] || VISITOR_TYPES.Other;
              const Icon = meta.icon;
              const isInside = vis.status === 'inside';

              return (
                <motion.div
                  layout="position"
                  key={vis._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-muted/40 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-ink">{vis.name}</h3>
                        <StatusBadge status={vis.status} />
                        <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                          <Phone className="w-3 h-3 text-ink-subtle" /> {vis.phone}
                        </span>
                        <Badge tone="neutral" dot={false}>{vis.visitorType}</Badge>
                        {vis.isLateNight && (
                          <Badge tone="danger" dot={false}>
                            <AlertTriangle className="w-3 h-3" /> Late Night
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-1 flex flex-wrap items-center gap-2">
                        <span>Host: <strong className="text-ink">{vis.tenantName}</strong></span>
                        <span>•</span>
                        <Badge tone="brand" dot={false}>Room #{vis.roomNumber}</Badge>
                        {vis.vehicleNumber && <span>• {vis.vehicleNumber}</span>}
                      </p>
                      <p className="text-[11px] text-ink-subtle mt-1">
                        {vis.purpose || 'Visit'} • Logged by {vis.loggedBy || 'Security'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-line shrink-0">
                    <div className="text-left md:text-right text-[11px] tabular-nums min-w-[148px]">
                      <p className="text-ink-muted">In: {formatStamp(vis.entryTime)}</p>
                      <p className="text-ink-subtle mt-0.5">
                        {vis.exitTime ? `Out: ${formatStamp(vis.exitTime)}` : 'Currently on premises'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 min-w-[126px] justify-end">
                      {isInside && (
                        <Button variant="secondary" size="xs" onClick={() => handleCheckout(vis._id)}>
                          <LogOut className="w-3.5 h-3.5" />
                          Check-Out
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDeleteTargetId(vis._id)}
                          aria-label={`Delete visitor entry for ${vis.name}`}
                          className="hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>
          <div className="px-5 pb-4">
            <Pagination currentPage={safePage} totalItems={filteredVisitors.length} pageSize={PAGE_SIZE} onPageChange={setCurrentPage} />
          </div>
        </Card>
      )}

      {/* Check-in Modal */}
      <Modal
        isOpen={isCheckinOpen}
        onClose={() => setIsCheckinOpen(false)}
        busy={submitting}
        icon={ShieldCheck}
        title="Gate Visitor Check-In"
        subtitle="Verified against active hostel rooms and residents."
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsCheckinOpen(false)} disabled={submitting}>Cancel</Button>
            <Button type="submit" form="visitor-form" loading={submitting}>Confirm Check-In</Button>
          </>
        }
      >
        <form id="visitor-form" onSubmit={handleCheckinSubmit} className="space-y-4">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <FormField label="Visitor Full Name" required>
            <Input required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Ramesh Kumar" />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Phone Number" required>
              <Input required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 98765 43210" />
            </FormField>

            <FormField label="Visitor Type" required>
              <Select value={formData.visitorType} onChange={(e) => setFormData({ ...formData, visitorType: e.target.value })}>
                <option value="Friend">Friend</option>
                <option value="Family">Family</option>
                <option value="Delivery">Delivery</option>
                <option value="Maintenance">Service / Worker</option>
                <option value="Official">Official</option>
                <option value="Other">Other</option>
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Room Number" required>
              {rooms.length > 0 ? (
                <Select
                  required
                  value={formData.roomNumber}
                  onChange={(e) => {
                    const chosen = e.target.value;
                    const roomObj = rooms.find((r) => r.roomNumber === chosen);
                    setFormData({ ...formData, roomNumber: chosen, tenantName: roomObj?.tenants?.[0]?.name || '' });
                  }}
                >
                  <option value="">Select Room</option>
                  {rooms.map((r) => (
                    <option key={r._id || r.roomNumber} value={r.roomNumber}>
                      Room #{r.roomNumber} (Floor {r.floor})
                    </option>
                  ))}
                </Select>
              ) : (
                <Input required value={formData.roomNumber} onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })} placeholder="e.g. 101" />
              )}
            </FormField>

            <FormField label="Host Resident">
              {roomResidents.length > 1 ? (
                <Select value={formData.tenantName} onChange={(e) => setFormData({ ...formData, tenantName: e.target.value })}>
                  {roomResidents.map((res) => (
                    <option key={res._id || res.name} value={res.name}>{res.name}</option>
                  ))}
                </Select>
              ) : (
                <Input value={formData.tenantName} onChange={(e) => setFormData({ ...formData, tenantName: e.target.value })} placeholder="Resident name" />
              )}
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Purpose of Visit">
              <Input value={formData.purpose} onChange={(e) => setFormData({ ...formData, purpose: e.target.value })} placeholder="e.g. Study / Parcel" />
            </FormField>

            <FormField label="Vehicle Number">
              <Input value={formData.vehicleNumber} onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })} placeholder="e.g. GJ-01-AB-1234" />
            </FormField>
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetId)}
        title="Delete Visitor Entry"
        message="This archives the visitor log entry from the active register."
        confirmLabel="Delete Entry"
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};

export default Visitors;
