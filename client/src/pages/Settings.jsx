import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import {
  PageHeader,
  Card,
  Button,
  Badge,
  FormField,
  Input,
  EmptyState,
  GlidingTabs,
} from '../components/ui';
import { BRAND_NAME, formatCurrency } from '../config/brand';
import {
  Building2,
  CreditCard,
  Clock,
  Wifi,
  PhoneCall,
  Shield,
  Save,
  Plus,
  Trash2,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  KeyRound,
  Copy,
  Link2,
  Check,
} from 'lucide-react';

const normalizeTimeTo24h = (value, fallback) => {
  if (!value || typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) return trimmed;
  const match = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(trimmed);
  if (!match) return fallback;
  let hours = Number(match[1]);
  const minutes = match[2];
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
};

const safeTelHref = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^\d+]/g, '');
  return cleaned.length >= 3 ? `tel:${cleaned}` : null;
};

let ruleSeq = 0;
const makeRuleId = () => `rule-${++ruleSeq}`;

const buildFormState = (settings) => ({
  hostelName: settings?.hostelName || '',
  tagline: settings?.tagline || '',
  address: settings?.address || '',
  phone: settings?.phone || '',
  email: settings?.email || '',
  upiId: settings?.upiId || '',
  upiName: settings?.upiName || '',
  dueDayOfMonth: settings?.dueDayOfMonth ?? 5,
  gracePeriodDays: settings?.gracePeriodDays ?? 0,
  lateFeePerDay: settings?.lateFeePerDay ?? 0,
  defaultElectricityFee: settings?.defaultElectricityFee ?? 500,
  defaultMaintenanceFee: settings?.defaultMaintenanceFee ?? 200,
  gateOpeningTime: normalizeTimeTo24h(settings?.gateOpeningTime, '06:00'),
  gateClosingTime: normalizeTimeTo24h(settings?.gateClosingTime, '22:30'),
  visitingHoursStart: normalizeTimeTo24h(settings?.visitingHoursStart, '10:00'),
  visitingHoursEnd: normalizeTimeTo24h(settings?.visitingHoursEnd, '20:00'),
  silentHoursStart: normalizeTimeTo24h(settings?.silentHoursStart, '23:00'),
  silentHoursEnd: normalizeTimeTo24h(settings?.silentHoursEnd, '06:00'),
  wifiSsid: settings?.wifiSsid || '',
  wifiDetails: settings?.wifiDetails || '',
  emergencyContacts: {
    ambulance: settings?.emergencyContacts?.ambulance || '108',
    police: settings?.emergencyContacts?.police || '100',
    wardenPhone: settings?.emergencyContacts?.wardenPhone || '',
    nearestHospital: settings?.emergencyContacts?.nearestHospital || '',
  },
  generalRules: Array.isArray(settings?.generalRules)
    ? settings.generalRules
        .filter((r) => typeof r === 'string' && r.trim())
        .map((text) => ({ id: makeRuleId(), text: text.trim() }))
    : [],
});

const serializePayload = (state) => ({
  hostelName: state.hostelName.trim(),
  tagline: state.tagline.trim(),
  address: state.address.trim(),
  phone: state.phone.trim(),
  email: state.email.trim(),
  upiId: state.upiId.trim(),
  upiName: state.upiName.trim(),
  dueDayOfMonth: Math.min(28, Math.max(1, Math.round(Number(state.dueDayOfMonth) || 5))),
  gracePeriodDays: Math.min(30, Math.max(0, Math.round(Number(state.gracePeriodDays) || 0))),
  lateFeePerDay: Math.min(10000, Math.max(0, Number(state.lateFeePerDay) || 0)),
  defaultElectricityFee: Math.min(50000, Math.max(0, Number(state.defaultElectricityFee) || 0)),
  defaultMaintenanceFee: Math.min(50000, Math.max(0, Number(state.defaultMaintenanceFee) || 0)),
  gateOpeningTime: state.gateOpeningTime,
  gateClosingTime: state.gateClosingTime,
  visitingHoursStart: state.visitingHoursStart,
  visitingHoursEnd: state.visitingHoursEnd,
  silentHoursStart: state.silentHoursStart,
  silentHoursEnd: state.silentHoursEnd,
  wifiSsid: state.wifiSsid.trim(),
  wifiDetails: state.wifiDetails.trim(),
  emergencyContacts: {
    ambulance: state.emergencyContacts.ambulance.trim(),
    police: state.emergencyContacts.police.trim(),
    wardenPhone: state.emergencyContacts.wardenPhone.trim(),
    nearestHospital: state.emergencyContacts.nearestHospital.trim(),
  },
  generalRules: state.generalRules
    .map((r) => r.text.trim())
    .filter(Boolean),
});

const SECTION_META = [
  { id: 'identity', label: 'Identity' },
  { id: 'billing', label: 'Billing & UPI' },
  { id: 'timings', label: 'Timings' },
  { id: 'wifi', label: 'WiFi' },
  { id: 'emergency', label: 'Emergency' },
  { id: 'rules', label: 'House Rules' },
];

const SectionCard = ({ id, icon: Icon, iconTone, title, subtitle, isOpen, onToggle, children }) => {
  const panelId = `settings-panel-${id}`;
  return (
    <Card id={`section-${id}`} className="overflow-hidden scroll-mt-20">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-surface-muted/60 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconTone}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-ink truncate">{title}</h2>
            <p className="text-xs text-ink-subtle truncate mt-0.5">{subtitle}</p>
          </div>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-ink-subtle shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-subtle shrink-0" />
        )}
      </button>

      {isOpen && (
        <div id={panelId} className="px-5 pb-6 pt-4 border-t border-line space-y-4">
          {children}
        </div>
      )}
    </Card>
  );
};

const ReadOnlyField = ({ label, value, mono = false, className = '' }) => (
  <div className="space-y-1.5">
    <span className="block text-xs font-semibold text-ink-muted">{label}</span>
    <p
      className={`px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm text-ink ${
        mono ? 'font-mono text-xs' : ''
      } ${className}`}
    >
      {value || '—'}
    </p>
  </div>
);

export const Settings = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const toast = useToast();
  const { settings, loading: settingsLoading, refreshSettings, setSettings } = useSettings();

  const [formData, setFormData] = useState(() => buildFormState(null));
  const [baselineJson, setBaselineJson] = useState('');
  const [newRule, setNewRule] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const pgCode = settings?.pgCode || user?.pgCode || '';
  const inviteUrl = pgCode ? `${window.location.origin}/register?pg=${encodeURIComponent(pgCode)}` : '';

  const copyText = (text, setter, label) => {
    if (!text || !navigator.clipboard?.writeText) return toast.error('Clipboard unavailable');
    navigator.clipboard.writeText(text).then(() => {
      setter(true);
      toast.success(`${label} copied`);
      setTimeout(() => setter(false), 1800);
    }).catch(() => toast.error('Failed to copy'));
  };

  const [activeSection, setActiveSection] = useState('identity');
  const [openSections, setOpenSections] = useState({
    identity: true,
    billing: true,
    timings: true,
    wifi: true,
    emergency: true,
    rules: true,
  });

  useEffect(() => {
    const sections = SECTION_META.map((s) => document.getElementById(`section-${s.id}`)).filter(Boolean);
    if (!sections.length || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveSection(visible[0].target.id.replace('section-', ''));
        }
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0.05 }
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (settings) {
      const next = buildFormState(settings);
      setFormData(next);
      setBaselineJson(JSON.stringify(serializePayload(next)));
    }
  }, [settings]);

  const currentJson = useMemo(() => JSON.stringify(serializePayload(formData)), [formData]);
  const isDirty = isAdmin && baselineJson !== '' && currentJson !== baselineJson;

  const toggleSection = (section) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const jumpToSection = (id) => {
    setActiveSection(id);
    setOpenSections((prev) => ({ ...prev, [id]: true }));
    requestAnimationFrame(() => {
      document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleEmergencyChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      emergencyContacts: { ...prev.emergencyContacts, [field]: value },
    }));
  };

  const handleAddRule = (e) => {
    e.preventDefault();
    const trimmed = newRule.trim();
    if (!trimmed) return;
    if (formData.generalRules.length >= 50) {
      toast.warning('Maximum 50 house rules allowed.');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      generalRules: [...prev.generalRules, { id: makeRuleId(), text: trimmed }],
    }));
    setNewRule('');
  };

  const handleRemoveRule = (ruleId) => {
    setFormData((prev) => ({
      ...prev,
      generalRules: prev.generalRules.filter((r) => r.id !== ruleId),
    }));
  };

  const handleResetChanges = () => {
    if (!settings) return;
    const next = buildFormState(settings);
    setFormData(next);
    setErrorMessage('');
    toast.info('Reverted unsaved changes');
  };

  const handleSave = async () => {
    if (!isAdmin) return;
    const payload = serializePayload(formData);
    if (!payload.hostelName) {
      setErrorMessage('Hostel name is required.');
      return;
    }

    setSaving(true);
    setErrorMessage('');
    try {
      const res = await api.put('/settings', payload);
      if (res.data?.success) {
        const updated = res.data.data;
        if (setSettings) setSettings(updated);
        const synced = buildFormState(updated);
        setFormData(synced);
        setBaselineJson(JSON.stringify(serializePayload(synced)));
        toast.success('Settings saved successfully');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update settings';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const ambulanceHref = safeTelHref(formData.emergencyContacts.ambulance);
  const policeHref = safeTelHref(formData.emergencyContacts.police);
  const wardenHref = safeTelHref(formData.emergencyContacts.wardenPhone);

  return (
    <div className="space-y-6 sd-fade-in pb-16">
      <PageHeader
        badge={isAdmin ? 'Configuration' : 'Facility Directory'}
        title={isAdmin ? 'Property & Billing Settings' : 'Hostel Info & Rules'}
        subtitle={
          isAdmin
            ? 'Manage property branding, UPI & billing defaults, gate curfew hours, WiFi details, emergency contacts, and rules.'
            : 'Official property details, payment UPI info, gate & visiting hours, WiFi credentials, and house rules.'
        }
        actions={
          <>
            {isDirty && (
              <Badge tone="warning" dot>
                Unsaved changes
              </Badge>
            )}
            <Button
              variant="secondary"
              size="icon"
              onClick={refreshSettings}
              disabled={settingsLoading}
              aria-label="Reload settings"
              title="Reload settings"
            >
              <RefreshCw className={`w-4 h-4 ${settingsLoading ? 'animate-spin text-brand' : ''}`} />
            </Button>
            {isAdmin && isDirty && (
              <Button variant="secondary" onClick={handleResetChanges} disabled={saving}>
                <RotateCcw className="w-3.5 h-3.5" />
                Discard
              </Button>
            )}
            {isAdmin && (
              <Button onClick={handleSave} loading={saving}>
                <Save className="w-4 h-4" />
                Save Changes
              </Button>
            )}
          </>
        }
      />

      {/* Quick section jump strip */}
      <div className="overflow-x-auto scrollbar-none pb-1">
        <GlidingTabs
          layoutId="settings-section-pill"
          value={activeSection}
          onChange={jumpToSection}
          items={SECTION_META}
        />
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* PG Workspace Invite Code Card */}
      {pgCode && (
        <Card className="p-5 bg-gradient-to-r from-brand-soft/80 to-accent-soft/70 border border-brand/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-brand text-white flex items-center justify-center shrink-0 shadow-sm">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-accent">
                  Unique Workspace Identifier
                </p>
                <div className="flex items-center gap-2.5 flex-wrap mt-0.5">
                  <span className="font-mono text-xl font-extrabold text-ink tracking-wide">{pgCode}</span>
                  <Badge tone="brand" dot={false}>Isolated PG</Badge>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  Share this code with residents and staff so they join your PG directly — never confused with any other property.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={() => copyText(pgCode, setCopiedCode, 'PG Code')}>
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Copied' : 'Copy Code'}
              </Button>
              {isAdmin && (
                <Button size="sm" onClick={() => copyText(inviteUrl, setCopiedLink, 'Sign-up link')}>
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Link Copied' : 'Copy Invite Link'}
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* 1. Identity & Contact */}
      <SectionCard
        id="identity"
        icon={Building2}
        iconTone="bg-brand-soft text-brand-text"
        title="Property Identity & Contact"
        subtitle="Displayed in the sidebar, official PDF receipts, and resident portal"
        isOpen={openSections.identity}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isAdmin ? (
            <>
              <FormField label="Hostel / Property Name" required>
                <Input
                  type="text"
                  required
                  maxLength={120}
                  value={formData.hostelName}
                  onChange={(e) => handleFieldChange('hostelName', e.target.value)}
                  placeholder={`e.g. ${BRAND_NAME} Residency`}
                />
              </FormField>

              <FormField label="Tagline" hint="Shown on PDF receipts and reports">
                <Input
                  type="text"
                  maxLength={200}
                  value={formData.tagline}
                  onChange={(e) => handleFieldChange('tagline', e.target.value)}
                  placeholder="e.g. Comfort-first co-living for professionals"
                />
              </FormField>

              <FormField label="Premises Address" className="md:col-span-2">
                <Input
                  type="text"
                  maxLength={300}
                  value={formData.address}
                  onChange={(e) => handleFieldChange('address', e.target.value)}
                  placeholder="Street, area, city, PIN code"
                />
              </FormField>

              <FormField label="Front Desk Phone">
                <Input
                  type="tel"
                  maxLength={30}
                  value={formData.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </FormField>

              <FormField label="Official Email">
                <Input
                  type="email"
                  maxLength={150}
                  value={formData.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  placeholder="hello@staydesk.app"
                />
              </FormField>
            </>
          ) : (
            <>
              <ReadOnlyField label="Property Name" value={formData.hostelName || `${BRAND_NAME} PG & Co-Living`} />
              <ReadOnlyField label="Tagline" value={formData.tagline} />
              <div className="md:col-span-2">
                <ReadOnlyField label="Address" value={formData.address || 'Address not configured'} />
              </div>
              <ReadOnlyField label="Front Desk Phone" value={formData.phone || 'Not provided'} />
              <ReadOnlyField label="Email" value={formData.email || 'Not provided'} />
            </>
          )}
        </div>
      </SectionCard>

      {/* 2. Billing & UPI Defaults */}
      <SectionCard
        id="billing"
        icon={CreditCard}
        iconTone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
        title="UPI Payment & Billing Defaults"
        subtitle="Configure UPI collection details, due dates, grace window, and default monthly charges"
        isOpen={openSections.billing}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isAdmin ? (
            <>
              <FormField label="UPI ID (VPA)" hint="Shown to tenants when submitting payment proofs">
                <Input
                  type="text"
                  maxLength={100}
                  value={formData.upiId}
                  onChange={(e) => handleFieldChange('upiId', e.target.value)}
                  placeholder="e.g. staydesk@okaxis"
                />
              </FormField>

              <FormField label="UPI Account Name" hint="Payee display name">
                <Input
                  type="text"
                  maxLength={100}
                  value={formData.upiName}
                  onChange={(e) => handleFieldChange('upiName', e.target.value)}
                  placeholder="e.g. StayDesk Residency"
                />
              </FormField>
            </>
          ) : (
            <>
              <ReadOnlyField label="Official UPI ID" value={formData.upiId || 'Ask reception for UPI ID'} mono />
              <ReadOnlyField label="Payee Name" value={formData.upiName || formData.hostelName || BRAND_NAME} />
            </>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
          {isAdmin ? (
            <>
              <FormField label="Due Day of Month" hint="1 to 28">
                <Input
                  type="number"
                  min={1}
                  max={28}
                  step={1}
                  value={formData.dueDayOfMonth}
                  onChange={(e) => handleFieldChange('dueDayOfMonth', e.target.value)}
                />
              </FormField>

              <FormField label="Grace Period (days)" hint="0 to 30">
                <Input
                  type="number"
                  min={0}
                  max={30}
                  step={1}
                  value={formData.gracePeriodDays}
                  onChange={(e) => handleFieldChange('gracePeriodDays', e.target.value)}
                />
              </FormField>

              <FormField label="Late Fee / Day (₹)">
                <Input
                  type="number"
                  min={0}
                  max={10000}
                  step={1}
                  value={formData.lateFeePerDay}
                  onChange={(e) => handleFieldChange('lateFeePerDay', e.target.value)}
                />
              </FormField>

              <FormField label="Default Electricity (₹)">
                <Input
                  type="number"
                  min={0}
                  max={50000}
                  step={1}
                  value={formData.defaultElectricityFee}
                  onChange={(e) => handleFieldChange('defaultElectricityFee', e.target.value)}
                />
              </FormField>

              <FormField label="Default Maintenance (₹)">
                <Input
                  type="number"
                  min={0}
                  max={50000}
                  step={1}
                  value={formData.defaultMaintenanceFee}
                  onChange={(e) => handleFieldChange('defaultMaintenanceFee', e.target.value)}
                />
              </FormField>
            </>
          ) : (
            <>
              <ReadOnlyField label="Rent Due Day" value={`${formData.dueDayOfMonth}th of every month`} />
              <ReadOnlyField label="Grace Period" value={`${formData.gracePeriodDays} days`} />
              <ReadOnlyField label="Late Fee / Day" value={formatCurrency(formData.lateFeePerDay)} />
              <ReadOnlyField label="Default Electricity" value={formatCurrency(formData.defaultElectricityFee)} />
              <ReadOnlyField label="Default Maintenance" value={formatCurrency(formData.defaultMaintenanceFee)} />
            </>
          )}
        </div>
      </SectionCard>

      {/* 3. Gate, Visiting & Silent Hours */}
      <SectionCard
        id="timings"
        icon={Clock}
        iconTone="bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400"
        title="Gate, Visiting & Silent Hours"
        subtitle="Security curfew schedule, visitor slots, and quiet hours"
        isOpen={openSections.timings}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-3">
            <span className="text-xs font-bold text-brand uppercase tracking-wider block">Main Gate</span>
            <div className="grid grid-cols-2 gap-3">
              {isAdmin ? (
                <>
                  <FormField label="Opening">
                    <Input
                      type="time"
                      value={formData.gateOpeningTime}
                      onChange={(e) => handleFieldChange('gateOpeningTime', e.target.value)}
                      className="px-2.5 py-2 text-xs"
                    />
                  </FormField>
                  <FormField label="Closing">
                    <Input
                      type="time"
                      value={formData.gateClosingTime}
                      onChange={(e) => handleFieldChange('gateClosingTime', e.target.value)}
                      className="px-2.5 py-2 text-xs"
                    />
                  </FormField>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-[11px] text-ink-subtle block">Opening</span>
                    <span className="text-sm font-bold text-ink tabular-nums">{formData.gateOpeningTime}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-subtle block">Curfew</span>
                    <span className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">{formData.gateClosingTime}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-3">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">Visiting Hours</span>
            <div className="grid grid-cols-2 gap-3">
              {isAdmin ? (
                <>
                  <FormField label="Start">
                    <Input
                      type="time"
                      value={formData.visitingHoursStart}
                      onChange={(e) => handleFieldChange('visitingHoursStart', e.target.value)}
                      className="px-2.5 py-2 text-xs"
                    />
                  </FormField>
                  <FormField label="End">
                    <Input
                      type="time"
                      value={formData.visitingHoursEnd}
                      onChange={(e) => handleFieldChange('visitingHoursEnd', e.target.value)}
                      className="px-2.5 py-2 text-xs"
                    />
                  </FormField>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-[11px] text-ink-subtle block">Start</span>
                    <span className="text-sm font-bold text-ink tabular-nums">{formData.visitingHoursStart}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-subtle block">End</span>
                    <span className="text-sm font-bold text-ink tabular-nums">{formData.visitingHoursEnd}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-3">
            <span className="text-xs font-bold text-accent uppercase tracking-wider block">Silent Hours</span>
            <div className="grid grid-cols-2 gap-3">
              {isAdmin ? (
                <>
                  <FormField label="Starts">
                    <Input
                      type="time"
                      value={formData.silentHoursStart}
                      onChange={(e) => handleFieldChange('silentHoursStart', e.target.value)}
                      className="px-2.5 py-2 text-xs"
                    />
                  </FormField>
                  <FormField label="Ends">
                    <Input
                      type="time"
                      value={formData.silentHoursEnd}
                      onChange={(e) => handleFieldChange('silentHoursEnd', e.target.value)}
                      className="px-2.5 py-2 text-xs"
                    />
                  </FormField>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-[11px] text-ink-subtle block">Starts</span>
                    <span className="text-sm font-bold text-ink tabular-nums">{formData.silentHoursStart}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-subtle block">Ends</span>
                    <span className="text-sm font-bold text-ink tabular-nums">{formData.silentHoursEnd}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 4. WiFi & Connectivity */}
      <SectionCard
        id="wifi"
        icon={Wifi}
        iconTone="bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400"
        title="Resident WiFi & Network"
        subtitle="Network name and connection instructions for residents"
        isOpen={openSections.wifi}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {isAdmin ? (
            <>
              <FormField label="WiFi Network Name (SSID)">
                <Input
                  type="text"
                  maxLength={100}
                  value={formData.wifiSsid}
                  onChange={(e) => handleFieldChange('wifiSsid', e.target.value)}
                  placeholder="e.g. StayDesk_5G"
                />
              </FormField>

              <FormField label="Access Password / Instructions">
                <Input
                  type="text"
                  maxLength={500}
                  value={formData.wifiDetails}
                  onChange={(e) => handleFieldChange('wifiDetails', e.target.value)}
                  placeholder="e.g. Ask reception for room login credentials"
                />
              </FormField>
            </>
          ) : (
            <>
              <ReadOnlyField label="WiFi Network (SSID)" value={formData.wifiSsid || 'Not configured'} mono />
              <ReadOnlyField label="Access Details" value={formData.wifiDetails || 'Contact warden for password'} />
            </>
          )}
        </div>
      </SectionCard>

      {/* 5. Emergency Directory */}
      <SectionCard
        id="emergency"
        icon={PhoneCall}
        iconTone="bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
        title="24x7 Emergency Contacts"
        subtitle="Medical, police, warden hotline, and nearest hospital details"
        isOpen={openSections.emergency}
        onToggle={toggleSection}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isAdmin ? (
            <>
              <FormField label="Ambulance">
                <Input
                  type="text"
                  maxLength={40}
                  value={formData.emergencyContacts.ambulance}
                  onChange={(e) => handleEmergencyChange('ambulance', e.target.value)}
                  placeholder="108"
                />
              </FormField>

              <FormField label="Police Control">
                <Input
                  type="text"
                  maxLength={40}
                  value={formData.emergencyContacts.police}
                  onChange={(e) => handleEmergencyChange('police', e.target.value)}
                  placeholder="100"
                />
              </FormField>

              <FormField label="Warden Hotline">
                <Input
                  type="text"
                  maxLength={40}
                  value={formData.emergencyContacts.wardenPhone}
                  onChange={(e) => handleEmergencyChange('wardenPhone', e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </FormField>

              <FormField label="Nearest Hospital">
                <Input
                  type="text"
                  maxLength={200}
                  value={formData.emergencyContacts.nearestHospital}
                  onChange={(e) => handleEmergencyChange('nearestHospital', e.target.value)}
                  placeholder="e.g. City Care Hospital (1.2 km)"
                />
              </FormField>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-ink-muted">Ambulance</span>
                {ambulanceHref ? (
                  <a
                    href={ambulanceHref}
                    className="block px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm font-bold text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    {formData.emergencyContacts.ambulance}
                  </a>
                ) : (
                  <p className="px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm text-ink-subtle">—</p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-ink-muted">Police Control</span>
                {policeHref ? (
                  <a
                    href={policeHref}
                    className="block px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm font-bold text-brand hover:underline"
                  >
                    {formData.emergencyContacts.police}
                  </a>
                ) : (
                  <p className="px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm text-ink-subtle">—</p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-ink-muted">Warden Hotline</span>
                {wardenHref ? (
                  <a
                    href={wardenHref}
                    className="block px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    {formData.emergencyContacts.wardenPhone}
                  </a>
                ) : (
                  <p className="px-3.5 py-2.5 rounded-xl bg-surface-muted/70 border border-line text-sm text-ink-subtle">
                    Not available
                  </p>
                )}
              </div>

              <ReadOnlyField
                label="Nearest Hospital"
                value={formData.emergencyContacts.nearestHospital || 'Not configured'}
              />
            </>
          )}
        </div>
      </SectionCard>

      {/* 6. House Rules */}
      <SectionCard
        id="rules"
        icon={Shield}
        iconTone="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
        title="House Rules & Code of Conduct"
        subtitle="Community standards shared with every resident"
        isOpen={openSections.rules}
        onToggle={toggleSection}
      >
        {isAdmin && (
          <form onSubmit={handleAddRule} className="flex flex-col sm:flex-row gap-2">
            <Input
              type="text"
              maxLength={300}
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              placeholder="Add a new house rule..."
              aria-label="New house rule"
              className="flex-1"
            />
            <Button type="submit" disabled={!newRule.trim()}>
              <Plus className="w-4 h-4" />
              Add Rule
            </Button>
          </form>
        )}

        {formData.generalRules.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No house rules added yet"
            description={isAdmin ? 'Add clear community guidelines using the input above.' : 'House rules have not been published yet.'}
            className="py-8"
          />
        ) : (
          <ol className="space-y-2">
            {formData.generalRules.map((rule, idx) => (
              <li
                key={rule.id}
                className="px-3.5 py-3 rounded-xl bg-surface-muted/60 border border-line flex items-center justify-between gap-3 text-sm text-ink"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-brand-soft text-brand font-bold flex items-center justify-center text-xs shrink-0 tabular-nums mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{rule.text}</span>
                </div>

                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleRemoveRule(rule.id)}
                    aria-label={`Remove rule ${idx + 1}`}
                    title="Remove rule"
                    className="text-ink-subtle hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </li>
            ))}
          </ol>
        )}
      </SectionCard>

      {/* Sticky Save Bar when dirty */}
      {isAdmin && isDirty && (
        <div className="sticky bottom-4 z-20 flex justify-center sm:justify-end">
          <div className="bg-surface border border-line-strong rounded-2xl shadow-popover px-4 py-2.5 flex items-center gap-3">
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              You have unsaved changes
            </span>
            <Button variant="secondary" size="xs" onClick={handleResetChanges} disabled={saving}>
              Discard
            </Button>
            <Button size="xs" onClick={handleSave} loading={saving}>
              <Save className="w-3.5 h-3.5" />
              Save All
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
