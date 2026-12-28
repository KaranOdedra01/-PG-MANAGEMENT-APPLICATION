import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('pg_auth_token');
      const cachedUser = localStorage.getItem('pg_user_data');

      if (token && cachedUser) {
        try {
          const parsed = JSON.parse(cachedUser);
          setUser(parsed);
        } catch {
          localStorage.removeItem('pg_auth_token');
          localStorage.removeItem('pg_user_data');
          setLoading(false);
          return;
        }
        try {
          const res = await api.get('/auth/me');
          if (res.data?.data) {
            const { token: _ignored, ...safeUser } = res.data.data;
            setUser(safeUser);
            localStorage.setItem('pg_user_data', JSON.stringify(safeUser));
          }
        } catch (err) {
          if (err.response?.status === 403 || err.response?.status === 401) {
            localStorage.removeItem('pg_auth_token');
            localStorage.removeItem('pg_user_data');
            setUser(null);
          } else {
            console.warn('Auth token validation fallback:', err.message);
          }
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const persistSession = (payload) => {
    const { token, ...userData } = payload;
    localStorage.setItem('pg_auth_token', token);
    localStorage.setItem('pg_user_data', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const login = async (identifier, password, pgCode = '') => {
    const body = { identifier, email: identifier, password };
    if (pgCode && pgCode.trim()) body.pgCode = pgCode.trim().toUpperCase();
    const res = await api.post('/auth/login', body);
    if (res.data.success) {
      return persistSession(res.data.data);
    }
    throw new Error(res.data.message || 'Login failed');
  };

  const register = async (formData) => {
    const res = await api.post('/auth/register', {
      ...formData,
      pgCode: (formData.pgCode || '').trim().toUpperCase(),
    });
    if (res.data.success) {
      return persistSession(res.data.data);
    }
    throw new Error(res.data.message || 'Registration failed');
  };

  const registerPg = async (formData) => {
    const res = await api.post('/auth/register-pg', {
      ...formData,
      pgCode: (formData.pgCode || '').trim().toUpperCase(),
    });
    if (res.data.success) {
      return persistSession(res.data.data);
    }
    throw new Error(res.data.message || 'PG workspace creation failed');
  };

  const updateUser = (userData) => {
    const { token: _ignored, ...safeUser } = userData || {};
    localStorage.setItem('pg_user_data', JSON.stringify(safeUser));
    setUser(safeUser);
  };

  const logout = () => {
    localStorage.removeItem('pg_auth_token');
    localStorage.removeItem('pg_user_data');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, registerPg, updateUser, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
