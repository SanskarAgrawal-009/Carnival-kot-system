'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Kot, MenuItem, TodayStats, UserAccount } from '@shared/types';
import { api, getApiBase, getStoredToken, setStoredToken } from '@/lib/api';
import { playNewOrderChime, unlockAudio } from '@/lib/sound';

interface AppContextValue {
  user: UserAccount | null;
  authLoading: boolean;
  loginSession: (token: string, user: UserAccount) => void;
  logout: () => Promise<void>;
  menu: MenuItem[];
  kots: Kot[];
  stats: TodayStats | null;
  loading: boolean;
  connected: boolean;
  reconnecting: boolean;
  soundEnabled: boolean;
  enableSound: () => Promise<void>;
  lastCreatedKotId: string | null;
  refreshAll: () => Promise<void>;
  refreshStats: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const STORAGE_USER_KEY = 'carnival_kot_user';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [kots, setKots] = useState<Kot[]>([]);
  const [stats, setStats] = useState<TodayStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [lastCreatedKotId, setLastCreatedKotId] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const soundEnabledRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        if (active) setAuthLoading(false);
        return;
      }
      try {
        const { user: verifiedUser } = await api.getMe();
        if (active) {
          setUserState(verifiedUser);
          localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(verifiedUser));
        }
      } catch {
        setStoredToken(null);
        localStorage.removeItem(STORAGE_USER_KEY);
        if (active) setUserState(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const loginSession = useCallback((token: string, nextUser: UserAccount) => {
    setStoredToken(token);
    setUserState(nextUser);
    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore network error on logout
    }
    setStoredToken(null);
    setUserState(null);
    try {
      localStorage.removeItem(STORAGE_USER_KEY);
    } catch {
      // ignore
    }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const nextStats = await api.getTodayStats();
      setStats(nextStats);
    } catch {
      // handled by banner/retry
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [nextMenu, nextKots, nextStats] = await Promise.all([
        api.getMenu(),
        api.getKots(),
        api.getTodayStats(),
      ]);
      setMenu(nextMenu);
      setKots(nextKots);
      setStats(nextStats);
    } finally {
      setLoading(false);
    }
  }, []);

  const enableSound = useCallback(async () => {
    const ok = await unlockAudio();
    setSoundEnabled(ok);
    if (ok) {
      playNewOrderChime();
    }
  }, []);

  useEffect(() => {
    refreshAll();

    const socket = io(getApiBase(), {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setReconnecting(false);
      refreshAll();
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setReconnecting(true);
    });

    socket.on('connect_error', () => {
      setConnected(false);
      setReconnecting(true);
    });

    socket.on('kot:created', (kot: Kot) => {
      setKots((prev) => {
        if (prev.some((k) => k.id === kot.id)) return prev;
        return [kot, ...prev];
      });
      setLastCreatedKotId(kot.id);
      if (soundEnabledRef.current) {
        playNewOrderChime();
      }
      refreshStats();
    });

    socket.on('kot:updated', (updated: Kot) => {
      setKots((prev) => {
        const exists = prev.some((k) => k.id === updated.id);
        if (!exists) return [updated, ...prev];
        return prev.map((k) => (k.id === updated.id ? updated : k));
      });
      refreshStats();
    });

    socket.on('menu:updated', (nextMenu: MenuItem[]) => {
      setMenu(nextMenu);
    });

    return () => {
      socket.disconnect();
    };
  }, [refreshAll, refreshStats]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        loginSession,
        logout,
        menu,
        kots,
        stats,
        loading,
        connected,
        reconnecting,
        soundEnabled,
        enableSound,
        lastCreatedKotId,
        refreshAll,
        refreshStats,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
