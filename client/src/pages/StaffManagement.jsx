import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import api from '../api/axios';
import {
  PageHeader,
  StatCard,
  Card,
  DataTable,
  Avatar,
  Badge,
  StatusBadge,
  Button,
  Modal,
  FormField,
  Input,
  Select,
  ListSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui';
import { formatDate } from '../config/brand';
import {
  Users,
  UserPlus,
  Search,
  ShieldCheck,
  Shield,
  RefreshCw,
  Mail,
  Phone,
  Calendar,
  X,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  UserCheck,
} from 'lucide-react';

export const StaffManagement = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Add Staff Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'staff',
    phone: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Credentials banner & confirm toggle
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [copied, setCopied] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchStaff = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/auth/staff?includeInactive=true');
      if (res.data?.success) {
        setStaffList(res.data.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch staff records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const counts = useMemo(() => ({
    total: staffList.length,
    active: staffList.filter((s) => s.isActive).length,
    admins: staffList.filter((s) => s.role === 'admin').length,
    staff: staffList.filter((s) => s.role === 'staff').length,
  }), [staffList]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staffList.filter((s) => {
      const matchesSearch =
        !q ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.memberId || '').toLowerCase().includes(q);
      const matchesRole = roleFilter === 'all' || s.role === roleFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? Boolean(s.isActive) : !s.isActive);
      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [staffList, search, roleFilter, statusFilter]);

  const handleToggleStatus = (staffMember) => {
    if (staffMember._id === currentUser?._id) {
      toast.warning('You cannot deactivate your own admin account.');
      return;
    }
    setConfirmTarget(staffMember);
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmTarget) return;
    const nextActive = !confirmTarget.isActive;
    setToggling(true);
    try {
      await api.patch(`/auth/users/${confirmTarget._id}/status`, { isActive: nextActive });
      toast.success(`Account ${nextActive ? 'reactivated' : 'deactivated'}`);
      setConfirmTarget(null);
      fetchStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update account status');
    } finally {
      setToggling(false);
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        role: formData.role,
        phone: formData.phone.trim() || undefined,
      };
      const res = await api.post('/auth/users', payload);
      if (res.data?.success) {
        setIsAddModalOpen(false);
        setCreatedCredentials({
          name: payload.name,
          email: payload.email,
          pgCode: res.data.data?.pgCode || currentUser?.pgCode || '',
          memberId: res.data.data?.memberId || '',
          role: payload.role,
          tempPassword: res.data.data?.temporaryPassword || '',
        });
        setCopied(false);
        setFormData({ name: '', email: '', role: 'staff', phone: '' });
        toast.success(`${payload.role === 'admin' ? 'Admin' : 'Staff'} account created`);
        fetchStaff();
      }
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdCredentials) return;
    const text = `StayDesk Account Credentials\nName: ${createdCredentials.name}\nPG Code: ${createdCredentials.pgCode || '—'}\nMember ID: ${createdCredentials.memberId || '—'}\nEmail: ${createdCredentials.email}\nRole: ${createdCredentials.role}\nTemporary Password: ${createdCredentials.tempPassword}`;
    if (!navigator.clipboard?.writeText) {
      toast.error('Clipboard unavailable — please copy credentials manually.');
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error('Could not copy automatically — please select and copy manually.');
      });
  };

  const columns = [
    {
      key: 'personnel',
      label: 'Personnel',
      render: (member) => {
        const isSelf = member._id === currentUser?._id;
        return (
          <div className="flex items-center gap-3">
            <Avatar name={member.name} size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-semibold text-ink truncate">{member.name}</span>
                {isSelf && <Badge tone="brand">You</Badge>}
                {member.memberId && (
                  <Badge tone="accent" dot={false} className="font-mono text-[10px]">
                    {member.memberId}
                  </Badge>
                )}
              </div>
              <span className="text-xs text-ink-subtle flex items-center gap-1 truncate">
                <Mail className="w-3 h-3 shrink-0" />
                {member.email}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'role',
      label: 'Role',
      render: (member) => (
        <Badge tone={member.role === 'admin' ? 'brand' : 'warning'}>
          {member.role === 'admin' ? <ShieldCheck className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
          <span className="capitalize">{member.role}</span>
        </Badge>
      ),
    },
    {
      key: 'phone',
      label: 'Contact',
      render: (member) =>
        member.phone ? (
          <span className="text-xs text-ink-muted inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-ink-subtle" />
            {member.phone}
          </span>
        ) : (
          <span className="text-xs text-ink-subtle italic">Not provided</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (member) => <StatusBadge status={member.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'createdAt',
      label: 'Joined',
      render: (member) => (
        <span className="text-xs text-ink-muted inline-flex items-center gap-1.5 whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 text-ink-subtle" />
          {formatDate(member.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (member) =>
        member._id === currentUser?._id ? (
          <span className="text-xs text-ink-subtle">—</span>
        ) : (
          <Button
            variant={member.isActive ? 'danger-soft' : 'secondary'}
            size="xs"
            onClick={() => handleToggleStatus(member)}
          >
            {member.isActive ? 'Deactivate' : 'Reactivate'}
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6 sd-fade-in">
      <PageHeader
        badge="Access Control"
        title="Staff & Personnel"
        subtitle="Provision staff and administrator accounts, monitor access status, and manage operations personnel."
        actions={
          <>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchStaff}
              disabled={loading}
              aria-label="Refresh staff directory"
              title="Refresh list"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand' : ''}`} />
            </Button>
            <Button
              onClick={() => {
                setModalError('');
                setIsAddModalOpen(true);
              }}
            >
              <UserPlus className="w-4 h-4" />
              Add Staff Member
            </Button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Accounts" value={counts.total} hint="Admins & staff" icon={Users} tone="brand" />
        <StatCard label="Active" value={counts.active} hint="With portal access" icon={UserCheck} tone="success" />
        <StatCard label="Administrators" value={counts.admins} hint="Full control" icon={ShieldCheck} tone="brand" />
        <StatCard label="Staff / Caretakers" value={counts.staff} hint="Operations access" icon={Shield} tone="warning" />
      </div>

      {/* One-time Credentials Banner */}
      {createdCredentials && (
        <div
          role="status"
          className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 space-y-3 sd-slide-up"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-ink">Account created successfully</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Share these initial credentials securely. A password change is required on first sign-in.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCreatedCredentials(null)}
              aria-label="Dismiss credentials banner"
              className="p-1 rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 rounded-xl bg-surface border border-emerald-200 dark:border-emerald-500/25 font-mono text-xs space-y-1.5 text-ink">
            <div><span className="text-ink-subtle">Name:</span> {createdCredentials.name}</div>
            {createdCredentials.pgCode && <div><span className="text-ink-subtle">PG Code:</span> <strong className="text-accent">{createdCredentials.pgCode}</strong></div>}
            {createdCredentials.memberId && <div><span className="text-ink-subtle">Member ID:</span> <strong className="text-brand-text">{createdCredentials.memberId}</strong></div>}
            <div><span className="text-ink-subtle">Email:</span> {createdCredentials.email}</div>
            <div><span className="text-ink-subtle">Role:</span> {createdCredentials.role.toUpperCase()}</div>
            <div>
              <span className="text-ink-subtle">Temporary Password:</span>{' '}
              <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold select-all">
                {createdCredentials.tempPassword}
              </span>
            </div>
          </div>

          <Button variant="success" size="xs" onClick={handleCopyCredentials}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied to Clipboard' : 'Copy Credentials'}
          </Button>
        </div>
      )}

      {/* Filter Bar */}
      <Card className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by name, email, phone, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
            aria-label="Search staff"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="w-auto min-w-[140px] py-2 text-xs"
          >
            <option value="all">All Roles</option>
            <option value="staff">Staff Only</option>
            <option value="admin">Administrators</option>
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="w-auto min-w-[130px] py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      {/* Staff Directory */}
      {error ? (
        <ErrorState title="Could not load staff list" message={error} onRetry={fetchStaff} />
      ) : loading ? (
        <ListSkeleton rows={4} />
      ) : filteredStaff.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No personnel found"
          description="Try adjusting your search or filter selections, or add a new staff member."
        />
      ) : (
        <>
          <div className="hidden md:block">
            <DataTable columns={columns} rows={filteredStaff} />
          </div>

          <div className="md:hidden space-y-3">
            {filteredStaff.map((member) => {
              const isSelf = member._id === currentUser?._id;
              return (
                <Card key={member._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={member.name} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-ink truncate">{member.name}</span>
                          {isSelf && <Badge tone="brand">You</Badge>}
                        </div>
                        <span className="text-xs text-ink-subtle block truncate">{member.email}</span>
                      </div>
                    </div>
                    <StatusBadge status={member.isActive ? 'active' : 'inactive'} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted pt-2 border-t border-line">
                    <Badge tone={member.role === 'admin' ? 'danger' : 'warning'}>
                      {member.role === 'admin' ? <ShieldCheck className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                      <span className="capitalize">{member.role}</span>
                    </Badge>
                    <span>{member.phone || 'No phone'}</span>
                    <span className="text-ink-subtle">{formatDate(member.createdAt)}</span>
                  </div>

                  {!isSelf && (
                    <Button
                      variant={member.isActive ? 'danger-soft' : 'secondary'}
                      size="xs"
                      className="w-full"
                      onClick={() => handleToggleStatus(member)}
                    >
                      {member.isActive ? 'Deactivate Account' : 'Reactivate Account'}
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Add Staff Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Provision Staff Account"
        subtitle="Add a caretaker or assistant administrator to StayDesk."
        icon={UserPlus}
        size="md"
        busy={submitting}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsAddModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="add-staff-form" loading={submitting}>
              Create Account
            </Button>
          </>
        }
      >
        <form id="add-staff-form" onSubmit={handleAddSubmit} className="space-y-4">
          {modalError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <FormField label="Full Name" required>
            <Input
              type="text"
              required
              minLength={2}
              maxLength={100}
              placeholder="e.g. Ramesh Patil"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            />
          </FormField>

          <FormField label="Official Email Address" required>
            <Input
              type="email"
              required
              maxLength={150}
              placeholder="e.g. caretaker@staydesk.app"
              value={formData.email}
              onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="System Role" required>
              <Select
                value={formData.role}
                onChange={(e) => setFormData((prev) => ({ ...prev, role: e.target.value }))}
              >
                <option value="staff">Staff / Caretaker</option>
                <option value="admin">Administrator</option>
              </Select>
            </FormField>

            <FormField label="Mobile Phone">
              <Input
                type="tel"
                maxLength={25}
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="p-3 rounded-xl bg-brand-soft border border-brand/25 text-xs text-brand-text">
            A secure temporary password and unique Member ID are generated automatically on the server and shown once after creation.
          </div>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={!!confirmTarget}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={handleConfirmToggleStatus}
        loading={toggling}
        isDanger={!!confirmTarget?.isActive}
        confirmLabel={confirmTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        title={confirmTarget?.isActive ? 'Deactivate Staff Account' : 'Reactivate Staff Account'}
        message={
          confirmTarget
            ? `Are you sure you want to ${confirmTarget.isActive ? 'deactivate' : 'reactivate'} ${confirmTarget.name}'s account?`
            : ''
        }
      />
    </div>
  );
};

export default StaffManagement;
