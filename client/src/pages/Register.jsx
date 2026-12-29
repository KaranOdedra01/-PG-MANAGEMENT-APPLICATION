import { AuthPanel } from '../components/AuthPanel';
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import { BRAND_NAME } from '../config/brand';
import { Button, FormField, Input, GlidingTabs } from '../components/ui';
import {
  Building2,
  User,
  Mail,
  Lock,
  Phone,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
  MapPin,
  Sun,
  Moon,
} from 'lucide-react';

export const Register = () => {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'owner' ? 'owner' : 'tenant';
  const [mode, setMode] = useState(initialMode);

  const [formData, setFormData] = useState({
    pgCode: (searchParams.get('pg') || '').toUpperCase(),
    pgName: '',
    address: '',
    name: '',
    email: '',
    password: '',
    phone: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pgLookup, setPgLookup] = useState({ status: 'idle', name: '', error: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { register, registerPg } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const passwordMismatch = confirmPassword.length > 0 && formData.password !== confirmPassword;

  // Live PG Code verification when joining as a resident
  useEffect(() => {
    if (mode !== 'tenant') return;
    const code = formData.pgCode.trim().toUpperCase();
    if (code.length < 3) {
      setPgLookup({ status: 'idle', name: '', error: '' });
      return;
    }
    let active = true;
    setPgLookup({ status: 'checking', name: '', error: '' });
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/auth/pg/${encodeURIComponent(code)}`);
        if (active && res.data?.success) {
          setPgLookup({ status: 'found', name: res.data.data.name, error: '' });
        }
      } catch (err) {
        if (active) {
          setPgLookup({
            status: 'missing',
            name: '',
            error: err.response?.data?.message || 'PG code not found',
          });
        }
      }
    }, 320);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [formData.pgCode, mode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (formData.password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'owner') {
        await registerPg({
          pgName: formData.pgName.trim(),
          pgCode: formData.pgCode.trim().toUpperCase(),
          address: formData.address.trim(),
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          phone: formData.phone.trim(),
        });
      } else {
        await register({
          pgCode: formData.pgCode.trim().toUpperCase(),
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          phone: formData.phone.trim(),
        });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen sd-ambient-canvas flex">
      <AuthPanel title={mode === 'owner' ? 'Give your PG a home online.' : 'Settle into your new home.'} />
      <div className="flex-1 flex flex-col justify-center px-3 pt-16 pb-10 sm:px-10 lg:py-10 lg:px-14 relative overflow-hidden">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 p-2.5 rounded-xl bg-surface/90 border border-line text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors shadow-sm"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="relative z-10 w-full max-w-[460px] mx-auto bg-surface border border-line dark:border-white/[0.08] rounded-3xl shadow-card p-5 sm:p-8 sd-modal-in">
          <Link to="/" className="lg:hidden inline-flex items-center gap-2.5 mb-5">
            <img src="/favicon.svg" width="36" height="36" alt="" />
            <span className="font-display font-bold text-lg text-ink">{BRAND_NAME}</span>
          </Link>

          <div className="mb-5 space-y-4">
            <GlidingTabs
              layoutId="register-mode-tab"
              value={mode}
              onChange={(next) => { setMode(next); setError(''); }}
              className="w-full grid grid-cols-2"
              items={[
                { id: 'tenant', label: 'Join Existing PG', icon: User },
                { id: 'owner', label: 'Create New PG', icon: Building2 },
              ]}
            />
            <div>
              <h1 className="font-display text-2xl font-bold text-ink tracking-[-0.03em]">
                {mode === 'owner' ? 'Register Your PG Property' : 'Resident Sign Up'}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-ink-muted">
                {mode === 'owner'
                  ? 'Creates an isolated admin portal with your own PG Code.'
                  : 'Enter your PG Code to join the right property workspace.'}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-center gap-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'owner' ? (
              <>
                <FormField label="PG / Hostel Name" required>
                  <div className="relative">
                    <Building2 className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                    <Input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={formData.pgName}
                      onChange={(e) => setFormData({ ...formData, pgName: e.target.value })}
                      placeholder="Sunrise Executive PG"
                      className="pl-10"
                    />
                  </div>
                </FormField>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <FormField label="Custom PG Code" hint="Optional — auto-generated if blank">
                    <div className="relative">
                      <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                      <Input
                        type="text"
                        maxLength={20}
                        value={formData.pgCode}
                        onChange={(e) => setFormData({ ...formData, pgCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })}
                        placeholder="SUNR01"
                        className="pl-10 font-mono uppercase"
                      />
                    </div>
                  </FormField>

                  <FormField label="City / Address">
                    <div className="relative">
                      <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                      <Input
                        type="text"
                        maxLength={300}
                        value={formData.address}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                        placeholder="Area, City"
                        className="pl-10"
                      />
                    </div>
                  </FormField>
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <FormField
                  label="PG Code"
                  required
                  error={pgLookup.status === 'missing' ? pgLookup.error : ''}
                  hint={
                    pgLookup.status === 'found'
                      ? ''
                      : pgLookup.status === 'checking'
                      ? 'Checking PG code...'
                      : 'Ask your PG owner for the code (e.g. STAY01 or LEAF02)'
                  }
                >
                  <div className="relative">
                    <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                    <Input
                      type="text"
                      required
                      minLength={3}
                      maxLength={20}
                      value={formData.pgCode}
                      onChange={(e) => setFormData({ ...formData, pgCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })}
                      placeholder="e.g. STAY01"
                      className="pl-10 font-mono uppercase"
                    />
                  </div>
                </FormField>
                {pgLookup.status === 'found' && (
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Joining: {pgLookup.name}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label={mode === 'owner' ? 'Owner Full Name' : 'Full Name'} required>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                  <Input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Amit Patel"
                    className="pl-10"
                  />
                </div>
              </FormField>

              <FormField label="Phone Number">
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                  <Input
                    type="tel"
                    autoComplete="tel"
                    maxLength={25}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 00000"
                    className="pl-10"
                  />
                </div>
              </FormField>
            </div>

            <FormField label="Email Address" required>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                <Input
                  type="email"
                  required
                  autoComplete="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="amit@example.com"
                  className="pl-10"
                />
              </div>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FormField label="Password" required>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={72}
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Min 6 chars"
                    className="pl-10 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FormField>

              <FormField label="Confirm Password" required error={passwordMismatch ? 'Mismatch' : ''}>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={72}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter"
                    className="pl-10"
                  />
                </div>
              </FormField>
            </div>

            <Button
              type="submit"
              size="lg"
              loading={submitting}
              disabled={passwordMismatch || (mode === 'tenant' && pgLookup.status === 'missing')}
              className="w-full mt-2"
            >
              {submitting
                ? mode === 'owner'
                  ? 'Creating PG workspace...'
                  : 'Joining PG...'
                : mode === 'owner'
                ? 'Create PG Workspace'
                : 'Create Resident Account'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-line flex items-center justify-between text-xs">
            <Link to="/" className="text-ink-subtle hover:text-ink font-medium">
              &larr; Back to Home
            </Link>
            <p className="text-ink-muted">
              Already registered?{' '}
              <Link to="/login" className="text-brand-text font-semibold hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
