import React from 'react';
import { UserPlus, AlertCircle, CheckCircle2, Copy, Check, ExternalLink, X, Edit3 } from 'lucide-react';
import { BRAND_NAME, formatCurrency } from '../../config/brand';
import { Card, Modal, FormField, Input, Select, Button } from '../../components/ui';

export const CredentialsBanner = ({ credentials, copied, onCopy, onDismiss }) => {
  if (!credentials) return null;
  const portalUrl = window.location.origin;
  const digits = (credentials.phone || '').replace(/\D/g, '').replace(/^0+/, '');
  const waNumber = digits.length === 10 ? `91${digits}` : digits;
  const message =
    `*Welcome to ${credentials.pgName || BRAND_NAME}!*\n` +
    `Hi ${credentials.name},\nYour resident portal account is ready.\n\n` +
    `*Portal:* ${portalUrl}/login\n` +
    `*PG Code:* ${credentials.pgCode || '—'}\n` +
    `*Member ID:* ${credentials.memberId || '—'}\n` +
    `*Email:* ${credentials.email}\n` +
    `*Temporary Password:* ${credentials.temporaryPassword || '(Set during onboarding)'}\n` +
    `*Room:* #${credentials.roomNumber || '—'} (${credentials.bedNumber || '—'})\n\n` +
    `Use your Member ID or Email + PG Code when signing in.`;
  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

  return (
    <Card className="p-5 border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 sd-slide-up">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-ink">
              Resident Onboarded — Room #{credentials.roomNumber || '—'} ({credentials.bedNumber || '—'})
            </h3>
            <p className="text-xs text-ink-muted">
              Share these one-time credentials with <strong>{credentials.name}</strong>. They must change the temporary password upon first login.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-mono text-ink">
              {credentials.pgCode && (
                <span className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent border border-accent/25 font-bold select-all">
                  PG: {credentials.pgCode}
                </span>
              )}
              {credentials.memberId && (
                <span className="px-2.5 py-1 rounded-lg bg-brand-soft text-brand-text border border-brand/25 font-bold select-all">
                  ID: {credentials.memberId}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-lg bg-surface border border-line select-all">{credentials.email}</span>
              <span className="px-2.5 py-1 rounded-lg bg-surface border border-line select-all font-bold">
                {credentials.temporaryPassword || '(Existing password)'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="secondary" size="xs" onClick={onCopy}>
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <a href={waLink} target="_blank" rel="noopener noreferrer">
            <Button variant="success" size="xs">
              WhatsApp
              <ExternalLink className="w-3 h-3" />
            </Button>
          </a>
          <Button variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Dismiss credentials banner">
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
};

export const OnboardTenantModal = ({
  isOpen,
  onClose,
  formData,
  setFormData,
  availableRooms,
  onSubmit,
  submitting,
  error,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    busy={submitting}
    icon={UserPlus}
    title="Onboard New Resident"
    subtitle="Transactionally assigns a bed slot and generates portal credentials."
    size="lg"
    footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button type="submit" form="onboard-tenant-form" loading={submitting} disabled={availableRooms.length === 0}>
          Complete Onboarding
        </Button>
      </>
    }
  >
    <form id="onboard-tenant-form" onSubmit={onSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {availableRooms.length === 0 && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 text-xs font-medium text-amber-800 dark:text-amber-300">
          No vacant beds available right now. Add a room or free a bed first.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Full Name" required>
          <Input required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Priya Sharma" />
        </FormField>
        <FormField label="Email Address" required>
          <Input type="email" required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="priya@example.com" />
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Phone Number" required>
          <Input type="tel" required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 98765 43210" />
        </FormField>
        <FormField label="Assign Room & Bed" required>
          <Select required value={formData.roomId} onChange={(e) => setFormData({ ...formData, roomId: e.target.value })}>
            <option value="">Select vacant room</option>
            {availableRooms.map((r) => (
              <option key={r._id} value={r._id}>
                Room #{r.roomNumber} · {r.type} · {r.capacity - r.occupiedBeds} vacant ({formatCurrency(r.rent)})
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FormField label="Security Deposit (₹)">
          <Input type="number" min={0} value={formData.securityDeposit} onChange={(e) => setFormData({ ...formData, securityDeposit: Number(e.target.value) })} />
        </FormField>
        <FormField label="ID Proof Type">
          <Select value={formData.idProofType} onChange={(e) => setFormData({ ...formData, idProofType: e.target.value })}>
            <option value="Aadhaar">Aadhaar</option>
            <option value="Passport">Passport</option>
            <option value="Driving License">Driving License</option>
            <option value="College ID">College ID</option>
            <option value="Voter ID">Voter ID</option>
            <option value="Other">Other</option>
          </Select>
        </FormField>
        <FormField label="ID Number">
          <Input value={formData.idProofNumber} onChange={(e) => setFormData({ ...formData, idProofNumber: e.target.value })} placeholder="XXXX-5544" />
        </FormField>
      </div>

      <div className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">Emergency Contact</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Name">
            <Input
              value={formData.emergencyContact.name}
              onChange={(e) => setFormData({ ...formData, emergencyContact: { ...formData.emergencyContact, name: e.target.value } })}
              placeholder="Guardian name"
            />
          </FormField>
          <FormField label="Phone">
            <Input
              value={formData.emergencyContact.phone}
              onChange={(e) => setFormData({ ...formData, emergencyContact: { ...formData.emergencyContact, phone: e.target.value } })}
              placeholder="+91 ..."
            />
          </FormField>
          <FormField label="Relation">
            <Input
              value={formData.emergencyContact.relation}
              onChange={(e) => setFormData({ ...formData, emergencyContact: { ...formData.emergencyContact, relation: e.target.value } })}
              placeholder="Father / Mother"
            />
          </FormField>
        </div>
      </div>
    </form>
  </Modal>
);

export const EditTenantModal = ({
  isOpen,
  onClose,
  tenant,
  formData,
  setFormData,
  isAdmin,
  onSubmit,
  submitting,
  error,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    busy={submitting}
    icon={Edit3}
    title={`Edit ${tenant?.name || 'Resident'}`}
    subtitle={tenant ? `Room #${tenant.roomNumber || '—'} · ${tenant.email}` : undefined}
    size="lg"
    footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button type="submit" form="edit-tenant-form" loading={submitting}>Save Changes</Button>
      </>
    }
  >
    <form id="edit-tenant-form" onSubmit={onSubmit} className="space-y-4">
      {error && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Phone Number" required>
          <Input required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
        </FormField>
        {isAdmin && (
          <FormField label="Security Deposit (₹)">
            <Input type="number" min={0} value={formData.securityDeposit} onChange={(e) => setFormData({ ...formData, securityDeposit: Number(e.target.value) })} />
          </FormField>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="ID Proof Type">
          <Select value={formData.idProofType} onChange={(e) => setFormData({ ...formData, idProofType: e.target.value })}>
            <option value="Aadhaar">Aadhaar</option>
            <option value="Passport">Passport</option>
            <option value="Driving License">Driving License</option>
            <option value="College ID">College ID</option>
            <option value="Voter ID">Voter ID</option>
            <option value="Other">Other</option>
          </Select>
        </FormField>
        <FormField label="ID Proof Number">
          <Input value={formData.idProofNumber} onChange={(e) => setFormData({ ...formData, idProofNumber: e.target.value })} />
        </FormField>
      </div>

      <FormField
        label="Stay Status"
        hint="To check out a resident and release their bed slot, use the Check-Out action on their card."
      >
        {tenant?.status === 'checked-out' ? (
          <p className="text-xs text-ink-muted bg-surface-muted border border-line rounded-xl px-3.5 py-2.5">
            Checked Out (historical stay)
          </p>
        ) : (
          <Select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
            <option value={tenant?.status || 'active'}>
              {tenant?.status === 'notice-period' ? 'Serving Notice Period' : 'Active Resident (no change)'}
            </option>
            {tenant?.status === 'active' && (
              <option value="notice-period">Move to Notice Period</option>
            )}
          </Select>
        )}
      </FormField>

      <div className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">Emergency Contact</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="Name">
            <Input
              value={formData.emergencyContact.name}
              onChange={(e) => setFormData({ ...formData, emergencyContact: { ...formData.emergencyContact, name: e.target.value } })}
            />
          </FormField>
          <FormField label="Phone">
            <Input
              value={formData.emergencyContact.phone}
              onChange={(e) => setFormData({ ...formData, emergencyContact: { ...formData.emergencyContact, phone: e.target.value } })}
            />
          </FormField>
          <FormField label="Relation">
            <Input
              value={formData.emergencyContact.relation}
              onChange={(e) => setFormData({ ...formData, emergencyContact: { ...formData.emergencyContact, relation: e.target.value } })}
            />
          </FormField>
        </div>
      </div>
    </form>
  </Modal>
);
