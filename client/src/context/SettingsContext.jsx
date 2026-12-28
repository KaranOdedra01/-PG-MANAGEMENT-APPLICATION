import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const { user } = useAuth();
  const identity = JSON.stringify([user?._id || user?.id, user?.pgId]);
  return <AccountSettings key={identity} user={user}>{children}</AccountSettings>;
};

function AccountSettings({ user, children }) {
  const active = useRef(null);
  const [settings, updateSettings] = useState(null);
  const [loading, setLoading] = useState(false);

  const userId = user?._id || user?.id || null;
  const pgId = user?.pgId || null;

  const setSettings = useCallback(value => {
    active.current?.abort();
    setLoading(false);
    updateSettings(value);
  }, []);

  const fetchSettings = useCallback(async () => {
    if (!userId || !pgId) {
      setSettings(null);
      return;
    }
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    try {
      setLoading(true);
      const res = await api.get('/settings', { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (res.data?.success) {
        updateSettings(res.data.data);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      updateSettings(null);
      console.warn('Could not load PG settings:', err?.message || err);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [userId, pgId, setSettings]);

  useEffect(() => {
    fetchSettings();
    return () => active.current?.abort();
  }, [fetchSettings]);

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings: fetchSettings, setSettings }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    return {
      settings: null,
      loading: false,
      refreshSettings: () => {},
      setSettings: () => {}
    };
  }
  return context;
};

export default SettingsContext;
