import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, onUnauthorized } from '../services/api';
import {
  getApiBaseUrl,
  getSessionToken,
  getStoredUser,
  setApiBaseUrl,
  setSessionToken,
  setStoredUser,
} from '../services/storage';
import { User } from '../types/api';

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  apiUrl: string;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateApiUrl: (url: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [apiUrl, setApiUrlState] = useState('');

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      const currentUrl = await getApiBaseUrl();
      if (mounted) setApiUrlState(currentUrl);

      const token = await getSessionToken();
      if (!token) {
        if (mounted) {
          setUser(null);
          setReady(true);
        }
        return;
      }

      const cached = await getStoredUser();
      try {
        const res = await api.me();
        if (mounted) {
          if (res?.user) {
            setUser(res.user);
            await setStoredUser(res.user);
          } else {
            setUser(null);
          }
        }
      } catch {
        // Keep cached user if backend is temporarily unreachable; 401 listener handles invalid tokens.
        if (mounted && cached) setUser(cached);
      } finally {
        if (mounted) setReady(true);
      }
    };

    void bootstrap();

    const unsubscribe = onUnauthorized(() => {
      setUser(null);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    const res = await api.login(username.trim(), password);
    await setSessionToken(res.token);
    await setStoredUser(res.user);
    setUser(res.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network failures during sign out.
    }
    await setSessionToken(null);
    await setStoredUser(null);
    setUser(null);
  }, []);

  const updateApiUrl = useCallback(async (url: string) => {
    const saved = await setApiBaseUrl(url);
    setApiUrlState(saved);
    return saved;
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, apiUrl, signIn, signOut, updateApiUrl }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
