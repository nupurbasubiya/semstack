import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  authReady: boolean;
  adminClaimed: boolean;
  requiresBootstrapSecret: boolean;
  refreshAuth: () => Promise<void>;
  setUser: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [requiresBootstrapSecret, setRequiresBootstrapSecret] = useState(false);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setUser(status.user);
      setAdminClaimed(status.adminClaimed);
      setRequiresBootstrapSecret(status.requiresBootstrapSecret);
    } catch {
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        adminClaimed,
        requiresBootstrapSecret,
        refreshAuth,
        setUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
