import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Pagination } from '../components/Pagination';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { TenantCard } from '../features/tenants/TenantCard';
import { CredentialsBanner, OnboardTenantModal, EditTenantModal } from '../features/tenants/TenantModals';
import {
  Card,
  StatCard,
  PageHeader,
  Button,
  Input,
  Select,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
  EASE_OUT,
} from '../components/ui';
import api from '../api/axios';
import { Users, UserPlus, Search, RefreshCw, Clock, UserCheck, LogOut } from 'lucide-react';

const PAGE_SIZE = 9;

export const Tenants = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === 'admin';

  const [tenants, setTenants] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roomFilter, setRoomFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    roomId: '',
    securityDeposit: 10000,
    idProofType: 'Aadhaar',
    idProofNumber: '',
    emergencyContact: { name: '', phone: '', relation: 'Father' },
  });
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [editFormData, setEditFormData] = useState({
    phone: '',
    securityDeposit: 10000,
    idProofType: 'Aadhaar',
    idProofNumber: '',
    status: 'active',
    emergencyContact: { name: '', phone: '', relation: '' },
  });
  const [editError, setEditError] = useState('');

  const [checkoutTarget, setCheckoutTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [tRes, rRes] = await Promise.all([api.getAll('/tenants'), api.get('/rooms')]);
      if (tRes.data?.success) setTenants(tRes.data.data || []);
      if (rRes.data?.success) setRooms(rRes.data.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load residents';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const availableRooms = useMemo(
    () => rooms.filter((r) => (r.occupiedBeds || 0) < r.capacity && r.status !== 'maintenance'),
    [rooms]
  );

  // Support quick-onboard deep links from Rooms vacant bed chips & Ctrl+K palette
  useEffect(() => {
    if (loading || !isAdmin) return;
    const onboardRoomId = searchParams.get('onboardRoom');
    const onboardFlag = searchParams.get('onboard');
    if (!onboardRoomId && onboardFlag !== 'true') return;
    const matchingRoom = onboardRoomId
      ? availableRooms.find((r) => r._id === onboardRoomId)
      : null;
    setFormData({
      name: '',
      email: '',
      phone: '',
      roomId: matchingRoom?._id || availableRooms[0]?._id || '',
      securityDeposit: 10000,
      idProofType: 'Aadhaar',
      idProofNumber: '',
      emergencyContact: { name: '', phone: '', relation: 'Father' },
    });
    setModalError('');
    setIsOnboardOpen(true);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('onboardRoom');
    nextParams.delete('onboard');
    setSearchParams(nextParams, { replace: true });
  }, [loading, isAdmin, searchParams, setSearchParams, availableRooms]);

  const roomOptions = useMemo(
    () => [...new Set(tenants.map((t) => t.roomNumber).filter(Boolean))].sort(),
    [tenants]
  );

  const filteredTenants = tenants.filter((t) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (t.name || '').toLowerCase().includes(q) ||
      (t.email || '').toLowerCase().includes(q) ||
      (t.phone || '').toLowerCase().includes(q) ||
      (t.userId?.memberId || '').toLowerCase().includes(q) ||
      String(t.roomNumber || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const matchesRoom = roomFilter === 'all' || t.roomNumber === roomFilter;
    return matchesSearch && matchesStatus && matchesRoom;
  });

  const safePage = Math.min(currentPage, Math.max(1, Math.ceil(filteredTenants.length / PAGE_SIZE)));
  const pageItems = filteredTenants.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openOnboard = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      roomId: availableRooms[0]?._id || '',
      securityDeposit: 10000,
      idProofType: 'Aadhaar',
      idProofNumber: '',
      emergencyContact: { name: '', phone: '', relation: 'Father' },
    });
    setModalError('');
    setIsOnboardOpen(true);
  };

  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      const res = await api.post('/tenants/onboard', { ...formData, securityDeposit: Number(formData.securityDeposit) });
      setIsOnboardOpen(false);
      const resData = res.data?.data;
      if (resData) {
        setCreatedCredentials({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          pgCode: resData.pgCode || user?.pgCode || '',
          pgName: resData.pgName || user?.pgName || '',
          memberId: resData.memberId || '',
          roomNumber: resData.roomNumber,
          bedNumber: resData.bedNumber,
          temporaryPassword: resData.temporaryPassword,
        });
      }
      toast.success(`${formData.name} onboarded successfully`);
      fetchData();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Onboarding failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdCredentials) return;
    const text =
      `${createdCredentials.pgName || 'StayDesk'} Resident Credentials\n` +
      `Name: ${createdCredentials.name}\n` +
      `PG Code: ${createdCredentials.pgCode || '—'}\n` +
      `Member ID: ${createdCredentials.memberId || '—'}\n` +
      `Email: ${createdCredentials.email}\n` +
      `Temporary Password: ${createdCredentials.temporaryPassword || '(Provided during setup)'}\n` +
      `Room: #${createdCredentials.roomNumber || '—'} (${createdCredentials.bedNumber || '—'})\n` +
      `Portal: ${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Credentials copied');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Clipboard permission denied — please copy manually.');
    }
  };

  const openEditModal = (t) => {
    setEditingTenant(t);
    setEditFormData({
      phone: t.phone || '',
      securityDeposit: t.securityDeposit || 0,
      idProofType: t.idProofType || 'Aadhaar',
      idProofNumber: t.idProofNumber || '',
      status: t.status || 'active',
      emergencyContact: {
        name: t.emergencyContact?.name || '',
        phone: t.emergencyContact?.phone || '',
        relation: t.emergencyContact?.relation || '',
      },
    });
    setEditError('');
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError('');
    setSubmitting(true);
    try {
      const payload = { ...editFormData, securityDeposit: Number(editFormData.securityDeposit) };
      if (payload.status !== 'notice-period' || editingTenant?.status === 'notice-period') {
        delete payload.status;
      }
      await api.put(`/tenants/${editingTenant._id}`, payload);
      setIsEditOpen(false);
      toast.success('Resident details updated');
      fetchData();
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update resident');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckoutConfirm = async () => {
    if (!checkoutTarget) return;
    setActionBusy(true);
    try {
      await api.post(`/tenants/${checkoutTarget._id}/checkout`);
      toast.success(`${checkoutTarget.name} checked out and bed freed`);
      setCheckoutTarget(null);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Checkout failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setActionBusy(true);
    try {
      await api.delete(`/tenants/${deleteTarget._id}`);
      toast.success(`${deleteTarget.name}'s record archived`);
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Archive failed');
    } finally {
      setActionBusy(false);
    }
  };

  const activeCount = tenants.filter((t) => t.status === 'active').length;
  const noticeCount = tenants.filter((t) => t.status === 'notice-period').length;
  const checkedOutCount = tenants.filter((t) => t.status === 'checked-out').length;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Resident Directory"
        title="Tenants & KYC"
        subtitle="Onboard residents into vacant beds, manage KYC records, notice periods, and check-outs."
        actions={
          <Button onClick={openOnboard}>
            <UserPlus className="w-4 h-4" />
            Onboard Tenant
          </Button>
        }
      />

      <CredentialsBanner
        credentials={createdCredentials}
        copied={copied}
        onCopy={handleCopyCredentials}
        onDismiss={() => setCreatedCredentials(null)}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Records" value={tenants.length} icon={Users} tone="brand" />
        <StatCard label="Active Residents" value={activeCount} icon={UserCheck} tone="success" />
        <StatCard label="Notice Period" value={noticeCount} icon={Clock} tone="warning" />
        <StatCard label="Checked Out" value={checkedOutCount} icon={LogOut} tone="info" />
      </div>

      {error && <ErrorState message={error} onRetry={fetchData} />}

      <Card className="p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
          <Input
            type="text"
            aria-label="Search tenants"
            placeholder="Search name, email, phone, room..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className="pl-10 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by room"
            value={roomFilter}
            onChange={(e) => { setRoomFilter(e.target.value); setCurrentPage(1); }}
            className="w-auto py-2 text-xs"
          >
            <option value="all">All Rooms</option>
            {roomOptions.map((rn) => (
              <option key={rn} value={rn}>Room #{rn}</option>
            ))}
          </Select>

          <GlidingTabs
            layoutId="tenants-status-tab"
            value={statusFilter}
            onChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}
            items={[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'notice-period', label: 'Notice' },
              { id: 'checked-out', label: 'Checked Out' },
            ]}
          />

          <Button variant="secondary" size="icon" onClick={fetchData} aria-label="Reload residents">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {loading ? (
        <CardGridSkeleton count={6} className="lg:grid-cols-3" />
      ) : filteredTenants.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No residents match your filters"
          description="Try clearing your search or onboard a new tenant into a vacant bed."
          action={<Button onClick={openOnboard}><UserPlus className="w-4 h-4" /> Onboard Tenant</Button>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            <AnimatePresence mode="popLayout">
            {pageItems.map((tenant) => (
              <motion.div
                layout="position"
                key={tenant._id}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="h-full"
              >
                <TenantCard
                  tenant={tenant}
                  isAdmin={isAdmin}
                  onEdit={openEditModal}
                  onCheckout={setCheckoutTarget}
                  onDelete={setDeleteTarget}
                />
              </motion.div>
            ))}
            </AnimatePresence>
          </div>
          <Pagination currentPage={safePage} totalItems={filteredTenants.length} pageSize={PAGE_SIZE} onPageChange={setCurrentPage} />
        </>
      )}

      <OnboardTenantModal
        isOpen={isOnboardOpen}
        onClose={() => setIsOnboardOpen(false)}
        formData={formData}
        setFormData={setFormData}
        availableRooms={availableRooms}
        onSubmit={handleOnboardSubmit}
        submitting={submitting}
        error={modalError}
      />

      <EditTenantModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        tenant={editingTenant}
        formData={editFormData}
        setFormData={setEditFormData}
        isAdmin={isAdmin}
        onSubmit={handleEditSubmit}
        submitting={submitting}
        error={editError}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(checkoutTarget)}
        title={`Check out ${checkoutTarget?.name || ''}?`}
        message={`This releases ${checkoutTarget?.bedNumber || 'the assigned bed'} in Room #${checkoutTarget?.roomNumber || ''} and ends the active stay.`}
        confirmLabel="Confirm Check-Out"
        isDanger={false}
        loading={actionBusy}
        onConfirm={handleCheckoutConfirm}
        onCancel={() => setCheckoutTarget(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={`Archive ${deleteTarget?.name || ''}?`}
        message="This archives the resident record (preserving historical invoices) and disables portal login if they have no other active stay."
        confirmLabel="Archive Resident"
        loading={actionBusy}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Tenants;
