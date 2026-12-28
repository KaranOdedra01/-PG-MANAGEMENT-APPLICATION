import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import {
  PageHeader,
  Card,
  CardHeader,
  Avatar,
  Badge,
  StatusBadge,
  Button,
  FormField,
  Input,
  Skeleton,
  EmptyState,
} from '../components/ui';
import { formatCurrency, formatDate } from '../config/brand';
import {
  User,
  Mail,
  Phone,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Save,
  Home,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Check,
  Building2,
} from 'lucide-react';

const formatBedLabel = (rawBed) => {
  if (!rawBed) return 'Not assigned';
  const trimmed = String(rawBed).trim();
  if (!trimmed) return 'Not assigned';
  return /^bed\b/i.test(trimmed) ? trimmed : `Bed ${trimmed}`;
};

export const Profile = () => {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const isTenant = user?.role === 'tenant';

  // Profile Form
  const [profileData, setProfileData] = useState({
    name: '',
    phone: '',
    emergencyContact: {
      name: '',
      phone: '',
      relation: '',
    },
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Password Form
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Tenant Room Info
  const [tenantInfo, setTenantInfo] = useState(null);
  const [loadingTenant, setLoadingTenant] = useState(false);
  const [tenantMissing, setTenantMissing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const userId = user?._id;
  const fetchTenantDetails = useCallback(async () => {
    if (!userId) return;
    try {
      setLoadingTenant(true);
      setTenantMissing(false);
      const res = await api.get(`/tenants/${userId}`);
      if (res.data?.success && res.data.data) {
        setTenantInfo(res.data.data);
      } else {
        setTenantInfo(null);
        setTenantMissing(true);
      }
    } catch {
      setTenantInfo(null);
      setTenantMissing(true);
    } finally {
      setLoadingTenant(false);
    }
  }, [userId]);

  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || '',
        phone: user.phone || '',
        emergencyContact: {
          name: user.emergencyContact?.name || '',
          phone: user.emergencyContact?.phone || '',
          relation: user.emergencyContact?.relation || '',
        },
      });
    }
    if (isTenant) {
      fetchTenantDetails();
    }
  }, [user, isTenant, fetchTenantDetails]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const payload = {
        name: profileData.name.trim(),
        phone: profileData.phone.trim(),
        emergencyContact: {
          name: profileData.emergencyContact.name.trim(),
          phone: profileData.emergencyContact.phone.trim(),
          relation: profileData.emergencyContact.relation.trim(),
        },
      };
      const res = await api.patch('/auth/profile', payload);
      if (res.data?.success) {
        if (updateUser) {
          updateUser({ ...user, ...res.data.data });
        }
        toast.success('Profile updated successfully');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update profile';
      setProfileError(msg);
      toast.error(msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);

    if (passwordData.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (passwordData.newPassword === passwordData.currentPassword) {
      setPasswordError('New password must be different from your current password.');
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });

      if (res.data?.success) {
        if (res.data.data?.token) {
          localStorage.setItem('pg_auth_token', res.data.data.token);
        }
        if (user?.mustChangePassword && updateUser) {
          updateUser({ ...user, mustChangePassword: false });
        }
        setPasswordSuccess(true);
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        toast.success('Password changed successfully');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to change password';
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setSavingPassword(false);
    }
  };

  const rentDisplay =
    tenantInfo?.monthlyRent != null && tenantInfo.monthlyRent !== ''
      ? formatCurrency(tenantInfo.monthlyRent)
      : '—';

  return (
    <div className="space-y-6 sd-fade-in">
      <PageHeader
        badge="Account & Security"
        title="My Profile"
        subtitle="Manage your personal information, emergency contacts, room allocation, and password."
      />

      {/* Profile Overview */}
      <Card className="p-6 flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <Avatar name={user?.name || 'User'} size="lg" className="w-16 h-16 text-xl rounded-2xl" />

        <div className="flex-1 text-center sm:text-left space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h2 className="text-lg font-bold text-ink truncate">{user?.name}</h2>
            <Badge tone="brand" className="capitalize">
              {user?.role}
            </Badge>
            <StatusBadge status="active" />
          </div>

          <p className="text-sm text-ink-muted flex items-center justify-center sm:justify-start gap-1.5">
            <Mail className="w-4 h-4 text-ink-subtle shrink-0" />
            <span className="truncate">{user?.email}</span>
          </p>

          <p className="text-sm text-ink-muted flex items-center justify-center sm:justify-start gap-1.5">
            <Phone className="w-4 h-4 text-ink-subtle shrink-0" />
            <span>{user?.phone || 'No phone number registered'}</span>
          </p>

          {(user?.pgCode || user?.memberId) && (
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              {user?.pgCode && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-muted border border-line text-xs text-ink-muted">
                  <Building2 className="w-3.5 h-3.5 text-brand-text" />
                  <span>{user?.pgName || 'PG Workspace'}</span>
                  <span className="font-mono font-bold text-accent">({user.pgCode})</span>
                </span>
              )}
              {user?.memberId && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(user.memberId).then(() => {
                      setCopiedId(true);
                      toast.success(`Copied Member ID: ${user.memberId}`);
                      setTimeout(() => setCopiedId(false), 1800);
                    }).catch(() => {});
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-soft border border-brand/25 text-xs font-mono font-bold text-brand-text hover:bg-brand/15 transition-colors"
                  title="Copy your unique Member ID for fast sign-in"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>ID: {user.memberId}</span>
                  {copiedId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3 h-3 opacity-70" />}
                </button>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Tenant Room Allocation */}
      {isTenant && (
        <Card>
          <CardHeader
            icon={Home}
            title="My Room Allocation"
            subtitle="Your current accommodation details"
          />
          <div className="p-5">
            {loadingTenant ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : tenantMissing || !tenantInfo ? (
              <EmptyState
                icon={Home}
                title="No active room assigned yet"
                description="Once administration completes your onboarding, your room, bed, and rent details will appear here."
                className="py-8"
              />
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-surface-muted/60 border border-line">
                  <span className="text-xs font-medium text-ink-subtle block mb-1">Room Number</span>
                  <span className="text-lg font-bold font-display text-ink tabular-nums">
                    {tenantInfo.roomNumber ? `#${tenantInfo.roomNumber}` : 'Unassigned'}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-surface-muted/60 border border-line">
                  <span className="text-xs font-medium text-ink-subtle block mb-1">Bed Slot</span>
                  <span className="text-lg font-bold font-display text-brand">
                    {formatBedLabel(tenantInfo.bedNumber)}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-surface-muted/60 border border-line">
                  <span className="text-xs font-medium text-ink-subtle block mb-1">Monthly Rent</span>
                  <span className="text-lg font-bold font-display text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {rentDisplay}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-surface-muted/60 border border-line">
                  <span className="text-xs font-medium text-ink-subtle block mb-1">Check-in Date</span>
                  <span className="text-sm font-semibold text-ink">
                    {tenantInfo.checkInDate ? formatDate(tenantInfo.checkInDate) : '—'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Personal Info & Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form 1: Profile Details */}
        <Card className="flex flex-col">
          <CardHeader
            icon={User}
            title="Personal Information"
            subtitle="Keep your contact and emergency details up to date"
          />

          <form onSubmit={handleProfileSubmit} className="p-5 flex-1 flex flex-col gap-4">
            {profileError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{profileError}</span>
              </div>
            )}

            <FormField label="Full Display Name" required>
              <Input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={profileData.name}
                onChange={(e) => setProfileData((prev) => ({ ...prev, name: e.target.value }))}
              />
            </FormField>

            <FormField label="Primary Phone Number">
              <Input
                type="tel"
                maxLength={25}
                placeholder="+91 98765 43210"
                value={profileData.phone}
                onChange={(e) => setProfileData((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </FormField>

            <div className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-3">
              <p className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
                Emergency Contact
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <FormField label="Name">
                  <Input
                    type="text"
                    maxLength={100}
                    placeholder="Contact name"
                    value={profileData.emergencyContact.name}
                    onChange={(e) =>
                      setProfileData((prev) => ({
                        ...prev,
                        emergencyContact: { ...prev.emergencyContact, name: e.target.value },
                      }))
                    }
                    className="px-3 py-2 text-xs"
                  />
                </FormField>

                <FormField label="Phone">
                  <Input
                    type="tel"
                    maxLength={25}
                    placeholder="+91..."
                    value={profileData.emergencyContact.phone}
                    onChange={(e) =>
                      setProfileData((prev) => ({
                        ...prev,
                        emergencyContact: { ...prev.emergencyContact, phone: e.target.value },
                      }))
                    }
                    className="px-3 py-2 text-xs"
                  />
                </FormField>

                <FormField label="Relation">
                  <Input
                    type="text"
                    maxLength={50}
                    placeholder="Parent / Guardian"
                    value={profileData.emergencyContact.relation}
                    onChange={(e) =>
                      setProfileData((prev) => ({
                        ...prev,
                        emergencyContact: { ...prev.emergencyContact, relation: e.target.value },
                      }))
                    }
                    className="px-3 py-2 text-xs"
                  />
                </FormField>
              </div>
            </div>

            <Button type="submit" size="md" loading={savingProfile} className="w-full mt-auto">
              <Save className="w-4 h-4" />
              Save Profile Changes
            </Button>
          </form>
        </Card>

        {/* Form 2: Password */}
        <Card className="flex flex-col">
          <CardHeader
            icon={KeyRound}
            title="Security & Password"
            subtitle="Update your password regularly to protect your account"
          />

          <form onSubmit={handlePasswordSubmit} className="p-5 flex-1 flex flex-col gap-4">
            {passwordSuccess && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Password updated successfully.</span>
              </div>
            )}

            {passwordError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            <FormField label="Current Password" required>
              <div className="relative">
                <Input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  maxLength={72}
                  value={passwordData.currentPassword}
                  onChange={(e) =>
                    setPasswordData((prev) => ({ ...prev, currentPassword: e.target.value }))
                  }
                  placeholder="Enter current password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>

            <FormField label="New Password" required hint="Minimum 6 characters, different from current">
              <div className="relative">
                <Input
                  type={showNew ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={72}
                  value={passwordData.newPassword}
                  onChange={(e) =>
                    setPasswordData((prev) => ({ ...prev, newPassword: e.target.value }))
                  }
                  placeholder="Create a strong password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>

            <FormField label="Confirm New Password" required>
              <div className="relative">
                <Input
                  type={showConfirm ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={72}
                  value={passwordData.confirmPassword}
                  onChange={(e) =>
                    setPasswordData((prev) => ({ ...prev, confirmPassword: e.target.value }))
                  }
                  placeholder="Re-enter new password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>

            <Button type="submit" size="md" loading={savingPassword} className="w-full mt-auto">
              <Lock className="w-4 h-4" />
              Update Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
};

export default Profile;
