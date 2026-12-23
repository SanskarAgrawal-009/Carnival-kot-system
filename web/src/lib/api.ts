import type {
  AuthResponse,
  Kot,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  Role,
  TodayStats,
  UserAccount,
} from '@shared/types';

export const AUTH_TOKEN_KEY = 'carnival_kot_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${window.location.hostname}:4000`;
  }
  return 'http://localhost:4000';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore json parse error
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return res.json() as Promise<T>;
}

export const api = {
  loginWithPin: (pin: string, role?: Role) =>
    request<AuthResponse>('/auth/pin', {
      method: 'POST',
      body: JSON.stringify({ pin, role }),
    }),

  getMe: () => request<{ user: UserAccount }>('/auth/me'),

  logout: () =>
    request<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
    }),

  getUsers: () => request<UserAccount[]>('/users'),

  createUser: (input: { name: string; role: Role; pin: string }) =>
    request<UserAccount>('/users', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateUser: (
    id: string,
    patch: Partial<{ name: string; role: Role; pin: string; active: boolean }>
  ) =>
    request<UserAccount>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  getMenu: () => request<MenuItem[]>('/menu'),

  addMenuItem: (input: {
    name: string;
    price: number;
    category: MenuCategory;
    available?: boolean;
    image?: string;
  }) =>
    request<MenuItem>('/menu', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateMenuItem: (
    id: string,
    patch: Partial<{ name: string; price: number; category: MenuCategory; available: boolean; image: string }>
  ) =>
    request<MenuItem>(`/menu/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  getKots: (params?: { status?: string; token?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.token) qs.set('token', params.token);
    const q = qs.toString();
    return request<Kot[]>(`/kots${q ? `?${q}` : ''}`);
  },

  createKot: (input: {
    requestId: string;
    items: Array<{ menuItemId: string; qty: number; note?: string }>;
    payment: PaymentMethod;
    counterName?: string;
  }) =>
    request<Kot>('/kots', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateKotStatus: (
    id: string,
    action: 'VERIFY' | 'DONE' | 'CANCEL' | 'UNDO',
    cancelReason?: string
  ) =>
    request<Kot>(`/kots/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ action, cancelReason }),
    }),

  updateKotPayment: (id: string, payment: Exclude<PaymentMethod, 'UNPAID'>) =>
    request<Kot>(`/kots/${id}/payment`, {
      method: 'PATCH',
      body: JSON.stringify({ payment }),
    }),

  getTodayStats: () => request<TodayStats>('/stats/today'),

  setDelayThreshold: (minutes: number) =>
    request<{ delayThresholdMinutes: number }>('/settings/delay-threshold', {
      method: 'PATCH',
      body: JSON.stringify({ minutes }),
    }),

  getCsvExportUrl: () => `${getApiBase()}/kots/export`,
};
