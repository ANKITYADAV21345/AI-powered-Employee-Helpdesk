import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authApi } from '../services/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [leaveBalance, setLeaveBalance] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('acepeople_token');
    if (!token) {
      setUser(null);
      setLeaveBalance(null);
      setLoading(false);
      return;
    }
    try {
      const data = await authApi.me();
      setUser(data.user);
      setLeaveBalance(data.leaveBalance);
    } catch {
      localStorage.removeItem('acepeople_token');
      setUser(null);
      setLeaveBalance(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('acepeople_token', data.token);
    await refreshProfile();
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem('acepeople_token', data.token);
    await refreshProfile();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('acepeople_token');
    setUser(null);
    setLeaveBalance(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, leaveBalance, loading, login, register, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
