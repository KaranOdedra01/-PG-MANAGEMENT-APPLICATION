import './Register.css';
import { navigateTabs } from '../components/ui/navigateTabs';
import { AuthPanel } from '../components/AuthPanel';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import { BRAND_NAME } from '../config/brand';
import { Button, FormField, Input } from '../components/ui';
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
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get('mode') === 'owner' ? 'owner' : 'tenant';
  const swipe = useRef(null);
  const [ownerCode, setOwnerCode] = useState('');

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

  function switchMode(next) {
    if (submitting || next === mode) return;
    const params = new URLSearchParams(searchParams);
    if (next === 'owner') params.set('mode', next);
    else params.delete('mode');
    setError('');
    setShowPassword(false);
    setSearchParams(params, { replace: true });
  }

  function startSwipe(event) {
    swipe.current = event.touches.length === 1 && !event.target.closest('input,button[type=submit],a')
      ? event.touches[0] : null;
  }

  function finishSwipe(event) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || event.touches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    if (Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.5)) {
      switchMode(dx < 0 ? 'owner' : 'tenant');
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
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
          pgCode: ownerCode,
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
    <div className="register sd-ambient-canvas flex">
      <AuthPanel title={mode === 'owner' ? 'Give your PG a home online.' : 'Settle into your new home.'} />
      <div className="registration-pane" onTouchStart={startSwipe} onTouchEnd={finishSwipe}
        onTouchCancel={() => { swipe.current = null; }}>
        <div className="registration-card bg-surface border border-line rounded-3xl shadow-card">
          <div className="flex items-center gap-3">
            <Link to="/" className="lg:hidden inline-flex items-center gap-2 font-display font-bold text-lg text-ink">
              <img src="/favicon.svg" width="30" height="30" alt="" />
              {BRAND_NAME}
            </Link>
            <Link to="/login" className="ml-auto text-brand-text font-semibold text-sm py-2 hover:underline">
              Sign In
            </Link>
            <button type="button" onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2.5 rounded-xl bg-surface-muted text-ink-muted hover:text-ink">
              {isDark ? <Sun size={18}/> : <Moon size={18}/>}
            </button>
          </div>

          <div role="tablist" aria-label="Registration type" onKeyDown={navigateTabs}
            className="registration-tabs bg-surface-muted" data-mode={mode}>
            {['tenant', 'owner'].map(id => (
              <button key={id} id={'tab-' + id} type="button" role="tab" aria-selected={mode === id}
                aria-controls="registration-panel" tabIndex={mode === id ? 0 : -1}
                disabled={submitting} onClick={() => switchMode(id)}>
                {id === 'owner' ? <Building2 size={16}/> : <User size={16}/>}
                {id === 'owner' ? 'Create New PG' : 'Join Existing PG'}
              </button>
            ))}
          </div>

          <div key={mode} id="registration-panel" role="tabpanel" aria-labelledby={'tab-' + mode} data-mode={mode}>
            <h1 className="font-display text-2xl font-bold text-ink tracking-[-0.03em]">
              {mode === 'owner' ? 'Register your PG' : 'Join your PG'}
            </h1>
            <p className="registration-caption text-sm text-ink-muted">
              {mode === 'owner' ? 'Set up your property and admin account.' : 'Create your resident account.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-center gap-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="registration-fields">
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

                  <div className="registration-pair">
                    <FormField label="Custom PG Code">
                      <div className="relative">
                        <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                        <Input
                          type="text"
                          maxLength={20}
                          value={ownerCode}
                          onChange={(e) => setOwnerCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                          placeholder="Automatic"
                          className="pl-10"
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
                        : 'Ask your PG owner for this code.'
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
                        placeholder="STAY01"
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

              <div className="registration-pair">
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
                      placeholder="9876500000"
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

              <div className="registration-pair">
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
                      placeholder="6+ chars"
                      className="pl-10 pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-0 p-2.5 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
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
                className="w-full"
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

          </div>
        </div>
      </div>
    </div>
  );
};
