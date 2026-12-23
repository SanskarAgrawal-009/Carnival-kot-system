export type Role = 'counter' | 'kitchen' | 'organiser';

export type KotStatus = 'NEW' | 'VERIFIED' | 'DONE' | 'CANCELLED';

export type PaymentMethod = 'CASH' | 'UPI' | 'UNPAID';

export type MenuCategory = 'Snacks' | 'Meals' | 'Drinks';

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: MenuCategory;
  available: boolean;
  image?: string;
}

export interface KotItem {
  menuItemId: string;
  name: string;
  qty: number;
  price: number;
  note?: string;
}

export interface Kot {
  id: string;
  token: string; // e.g. "001", "042"
  items: KotItem[];
  total: number;
  payment: PaymentMethod;
  status: KotStatus;
  cancelReason?: string;
  counterName?: string;
  createdAt: string;
  verifiedAt?: string;
  doneAt?: string;
  cancelledAt?: string;
  updatedAt: string;
}

export interface HourlySales {
  hour: string;
  sales: number;
  orders: number;
}

export interface PrepTimePoint {
  label: string;
  minutes: number;
}

export interface TodayStats {
  waitingCount: number;
  newCount: number;
  cookingCount: number;
  doneCount: number;
  cancelledCount: number;
  delayedCount: number;
  delayThresholdMinutes: number;
  todaySales: number;
  totalOrders: number;
  avgPrepTimeMinutes: number;
  collectedToday: number;
  unpaidTotal: number;
  upiTotal: number;
  cashTotal: number;
  salesByHour: HourlySales[];
  prepTimeTrend: PrepTimePoint[];
}

export interface UserAccount {
  id: string;
  name: string;
  initials: string;
  role: Role;
  pin?: string;
  active: boolean;
}

export interface AuthResponse {
  token: string;
  user: UserAccount;
}
