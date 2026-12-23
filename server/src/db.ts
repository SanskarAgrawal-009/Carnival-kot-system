import { MongoClient, type Collection, type Db } from 'mongodb';
import { randomUUID } from 'node:crypto';
import type {
  Kot,
  KotItem,
  KotStatus,
  MenuCategory,
  MenuItem,
  PaymentMethod,
  Role,
  TodayStats,
  UserAccount,
} from '../../shared/types.js';

interface MenuDoc extends MenuItem {
  sortOrder: number;
}

interface KotDoc extends Kot {
  requestId: string;
  tokenDate: string;
  tokenNum: number;
}

interface UserDoc {
  id: string;
  name: string;
  initials: string;
  role: Role;
  pin: string;
  active: boolean;
  createdAt: string;
}

interface SessionDoc {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface SettingDoc {
  key: string;
  value: string;
}

interface CounterDoc {
  _id: string;
  seq: number;
}

let client: MongoClient | null = null;
let database: Db | null = null;

function getDb(): Db {
  if (!database) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return database;
}

function menuCol(): Collection<MenuDoc> {
  return getDb().collection<MenuDoc>('menu_items');
}

function kotsCol(): Collection<KotDoc> {
  return getDb().collection<KotDoc>('kots');
}

function usersCol(): Collection<UserDoc> {
  return getDb().collection<UserDoc>('users');
}

function sessionsCol(): Collection<SessionDoc> {
  return getDb().collection<SessionDoc>('sessions');
}

function settingsCol(): Collection<SettingDoc> {
  return getDb().collection<SettingDoc>('settings');
}

function countersCol(): Collection<CounterDoc> {
  return getDb().collection<CounterDoc>('counters');
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function initDb(): Promise<void> {
  if (database) return;
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required.');
  }
  client = new MongoClient(uri);
  await client.connect();
  const parsedDbName = (() => {
    try {
      const pathPart = new URL(uri).pathname.replace(/^\//, '').trim();
      return pathPart || 'carnival_kot';
    } catch {
      return 'carnival_kot';
    }
  })();
  database = client.db(parsedDbName);

  await Promise.all([
    menuCol().createIndex({ id: 1 }, { unique: true }),
    menuCol().createIndex({ sortOrder: 1, name: 1 }),
    kotsCol().createIndex({ id: 1 }, { unique: true }),
    kotsCol().createIndex({ requestId: 1 }, { unique: true }),
    kotsCol().createIndex({ tokenDate: 1, tokenNum: -1 }),
    usersCol().createIndex({ id: 1 }, { unique: true }),
    usersCol().createIndex({ pin: 1 }, { unique: true }),
    sessionsCol().createIndex({ token: 1 }, { unique: true }),
    settingsCol().createIndex({ key: 1 }, { unique: true }),
  ]);

  await seedIfEmpty();
}

export async function getDelayThresholdMinutes(): Promise<number> {
  const doc = await settingsCol().findOne({ key: 'delay_threshold_minutes' });
  const parsed = doc ? Number.parseInt(doc.value, 10) : 8;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 8;
}

export async function setDelayThresholdMinutes(minutes: number): Promise<number> {
  const clamped = Math.max(1, Math.min(60, Math.round(minutes)));
  await settingsCol().updateOne(
    { key: 'delay_threshold_minutes' },
    { $set: { key: 'delay_threshold_minutes', value: String(clamped) } },
    { upsert: true }
  );
  return clamped;
}

const INITIAL_MENU: MenuDoc[] = [
  {
    id: 'veg-momos',
    name: 'Veg momos',
    price: 70,
    category: 'Snacks',
    available: true,
    image: '/images/veg-momos.jpg',
    sortOrder: 1,
  },
  {
    id: 'paneer-roll',
    name: 'Paneer roll',
    price: 80,
    category: 'Snacks',
    available: true,
    image: '/images/paneer-roll.jpg',
    sortOrder: 2,
  },
  {
    id: 'pav-bhaji',
    name: 'Pav bhaji',
    price: 90,
    category: 'Meals',
    available: true,
    image: '/images/pav-bhaji.svg',
    sortOrder: 3,
  },
  {
    id: 'chole-kulche',
    name: 'Chole kulche',
    price: 80,
    category: 'Meals',
    available: true,
    image: '/images/chole-kulche.svg',
    sortOrder: 4,
  },
  {
    id: 'cold-coffee',
    name: 'Cold coffee',
    price: 60,
    category: 'Drinks',
    available: true,
    image: '/images/cold-coffee.svg',
    sortOrder: 5,
  },
  {
    id: 'masala-chai',
    name: 'Masala chai',
    price: 20,
    category: 'Drinks',
    available: true,
    image: '/images/masala-chai.svg',
    sortOrder: 6,
  },
  {
    id: 'french-fries',
    name: 'French fries',
    price: 60,
    category: 'Snacks',
    available: true,
    image: '/images/french-fries.jpg',
    sortOrder: 7,
  },
  {
    id: 'plum-cake',
    name: 'Plum cake',
    price: 50,
    category: 'Snacks',
    available: false,
    image: '/images/plum-cake.svg',
    sortOrder: 8,
  },
];

async function ensureDefaultUsers(): Promise<void> {
  const userCount = await usersCol().countDocuments();
  if (userCount > 0) return;

  const nowIso = new Date().toISOString();
  await usersCol().insertMany([
    {
      id: 'user-organiser',
      name: 'Sanskar Agrawal',
      initials: 'SA',
      role: 'organiser',
      pin: '0000',
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'user-counter-1',
      name: 'Counter 1 Volunteer',
      initials: 'C1',
      role: 'counter',
      pin: '1111',
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'user-counter-2',
      name: 'Counter 2 Volunteer',
      initials: 'C2',
      role: 'counter',
      pin: '1212',
      active: true,
      createdAt: nowIso,
    },
    {
      id: 'user-kitchen-1',
      name: 'Kitchen Lead',
      initials: 'KL',
      role: 'kitchen',
      pin: '2222',
      active: true,
      createdAt: nowIso,
    },
  ]);
}

export async function seedIfEmpty(): Promise<void> {
  const menuCount = await menuCol().countDocuments();
  if (menuCount === 0) {
    await menuCol().insertMany(INITIAL_MENU);
  }

  await ensureDefaultUsers();

  const delaySetting = await settingsCol().findOne({ key: 'delay_threshold_minutes' });
  if (!delaySetting) {
    await settingsCol().insertOne({ key: 'delay_threshold_minutes', value: '8' });
  }

  const today = getLocalDateString();
  const kotCount = await kotsCol().countDocuments({ tokenDate: today });
  if (kotCount === 0) {
    const now = Date.now();
    const min = 60_000;
    const sampleOrders: Array<{
      token: string;
      items: KotItem[];
      payment: PaymentMethod;
      status: KotStatus;
      createdOffsetMin: number;
      verifiedOffsetMin?: number;
      doneOffsetMin?: number;
      counterName: string;
    }> = [
      {
        token: '001',
        items: [
          { menuItemId: 'pav-bhaji', name: 'Pav bhaji', qty: 2, price: 90 },
          { menuItemId: 'masala-chai', name: 'Masala chai', qty: 2, price: 20 },
        ],
        payment: 'UPI',
        status: 'DONE',
        createdOffsetMin: 185,
        verifiedOffsetMin: 184,
        doneOffsetMin: 178,
        counterName: 'Counter 1',
      },
      {
        token: '002',
        items: [
          { menuItemId: 'veg-momos', name: 'Veg momos', qty: 3, price: 70 },
          { menuItemId: 'cold-coffee', name: 'Cold coffee', qty: 2, price: 60 },
        ],
        payment: 'CASH',
        status: 'DONE',
        createdOffsetMin: 165,
        verifiedOffsetMin: 164,
        doneOffsetMin: 157,
        counterName: 'Counter 1',
      },
      {
        token: '003',
        items: [
          { menuItemId: 'chole-kulche', name: 'Chole kulche', qty: 2, price: 80 },
          { menuItemId: 'french-fries', name: 'French fries', qty: 2, price: 60 },
        ],
        payment: 'UPI',
        status: 'DONE',
        createdOffsetMin: 145,
        verifiedOffsetMin: 144,
        doneOffsetMin: 137,
        counterName: 'Counter 2',
      },
      {
        token: '004',
        items: [
          { menuItemId: 'paneer-roll', name: 'Paneer roll', qty: 2, price: 80 },
          { menuItemId: 'masala-chai', name: 'Masala chai', qty: 3, price: 20 },
        ],
        payment: 'CASH',
        status: 'DONE',
        createdOffsetMin: 125,
        verifiedOffsetMin: 124,
        doneOffsetMin: 118,
        counterName: 'Counter 1',
      },
      {
        token: '005',
        items: [
          { menuItemId: 'pav-bhaji', name: 'Pav bhaji', qty: 3, price: 90 },
          { menuItemId: 'cold-coffee', name: 'Cold coffee', qty: 3, price: 60 },
        ],
        payment: 'UPI',
        status: 'DONE',
        createdOffsetMin: 105,
        verifiedOffsetMin: 104,
        doneOffsetMin: 98,
        counterName: 'Counter 1',
      },
      {
        token: '006',
        items: [
          { menuItemId: 'veg-momos', name: 'Veg momos', qty: 2, price: 70 },
          { menuItemId: 'plum-cake', name: 'Plum cake', qty: 2, price: 50 },
        ],
        payment: 'UPI',
        status: 'DONE',
        createdOffsetMin: 85,
        verifiedOffsetMin: 84,
        doneOffsetMin: 79,
        counterName: 'Counter 2',
      },
      {
        token: '007',
        items: [
          { menuItemId: 'chole-kulche', name: 'Chole kulche', qty: 3, price: 80 },
          { menuItemId: 'masala-chai', name: 'Masala chai', qty: 2, price: 20 },
        ],
        payment: 'CASH',
        status: 'DONE',
        createdOffsetMin: 65,
        verifiedOffsetMin: 64,
        doneOffsetMin: 58,
        counterName: 'Counter 1',
      },
      {
        token: '008',
        items: [{ menuItemId: 'veg-momos', name: 'Veg momos', qty: 2, price: 70 }],
        payment: 'CASH',
        status: 'DONE',
        createdOffsetMin: 42,
        verifiedOffsetMin: 41,
        doneOffsetMin: 36,
        counterName: 'Counter 1',
      },
      {
        token: '009',
        items: [{ menuItemId: 'french-fries', name: 'French fries', qty: 1, price: 60 }],
        payment: 'UPI',
        status: 'DONE',
        createdOffsetMin: 28,
        verifiedOffsetMin: 27,
        doneOffsetMin: 22,
        counterName: 'Counter 1',
      },
      {
        token: '010',
        items: [
          { menuItemId: 'pav-bhaji', name: 'Pav bhaji', qty: 2, price: 90 },
          { menuItemId: 'cold-coffee', name: 'Cold coffee', qty: 2, price: 60 },
          { menuItemId: 'french-fries', name: 'French fries', qty: 1, price: 40 },
        ],
        payment: 'UPI',
        status: 'NEW',
        createdOffsetMin: 10,
        counterName: 'Counter 1',
      },
      {
        token: '011',
        items: [
          { menuItemId: 'paneer-roll', name: 'Paneer roll', qty: 2, price: 80 },
          { menuItemId: 'masala-chai', name: 'Masala chai', qty: 1, price: 20 },
        ],
        payment: 'UNPAID',
        status: 'NEW',
        createdOffsetMin: 9,
        counterName: 'Counter 2',
      },
      {
        token: '012',
        items: [
          { menuItemId: 'chole-kulche', name: 'Chole kulche', qty: 2, price: 80 },
          { menuItemId: 'cold-coffee', name: 'Cold coffee', qty: 1, price: 60 },
        ],
        payment: 'CASH',
        status: 'NEW',
        createdOffsetMin: 5,
        counterName: 'Counter 1',
      },
      {
        token: '013',
        items: [
          { menuItemId: 'veg-momos', name: 'Veg momos', qty: 2, price: 70 },
          { menuItemId: 'masala-chai', name: 'Masala chai', qty: 2, price: 20 },
          {
            menuItemId: 'paneer-roll',
            name: 'Paneer roll',
            qty: 1,
            price: 80,
            note: 'less spicy',
          },
        ],
        payment: 'UPI',
        status: 'NEW',
        createdOffsetMin: 2,
        counterName: 'Counter 1',
      },
    ];

    const docs: KotDoc[] = sampleOrders.map((order) => {
      const createdAt = new Date(now - order.createdOffsetMin * min).toISOString();
      const verifiedAt = order.verifiedOffsetMin
        ? new Date(now - order.verifiedOffsetMin * min).toISOString()
        : undefined;
      const doneAt = order.doneOffsetMin
        ? new Date(now - order.doneOffsetMin * min).toISOString()
        : undefined;
      const updatedAt = doneAt ?? verifiedAt ?? createdAt;
      const total = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);

      return {
        id: randomUUID(),
        requestId: `seed-${today}-${order.token}`,
        token: order.token,
        tokenDate: today,
        tokenNum: Number.parseInt(order.token, 10),
        items: order.items,
        total,
        payment: order.payment,
        status: order.status,
        counterName: order.counterName,
        createdAt,
        verifiedAt,
        doneAt,
        updatedAt,
      };
    });

    await kotsCol().insertMany(docs);
    await countersCol().updateOne(
      { _id: `kot_${today}` },
      { $set: { seq: sampleOrders.length } },
      { upsert: true }
    );
  }
}

export async function listMenu(): Promise<MenuItem[]> {
  const docs = await menuCol()
    .find({}, { projection: { _id: 0, sortOrder: 0 } })
    .sort({ sortOrder: 1, name: 1 })
    .toArray();
  return docs.map((d) => ({
    id: d.id,
    name: d.name,
    price: d.price,
    category: d.category,
    available: Boolean(d.available),
    image: d.image ?? undefined,
  }));
}

export async function addMenuItem(input: {
  name: string;
  price: number;
  category: MenuCategory;
  available?: boolean;
  image?: string;
}): Promise<MenuItem> {
  const id = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
  const last = await menuCol().find().sort({ sortOrder: -1 }).limit(1).toArray();
  const maxOrder = last[0]?.sortOrder ?? 0;
  const available = input.available ?? true;
  const doc: MenuDoc = {
    id,
    name: input.name.trim(),
    price: input.price,
    category: input.category,
    available,
    image: input.image,
    sortOrder: maxOrder + 1,
  };
  await menuCol().insertOne(doc);
  return {
    id: doc.id,
    name: doc.name,
    price: doc.price,
    category: doc.category,
    available: doc.available,
    image: doc.image,
  };
}

export async function updateMenuItem(
  id: string,
  patch: Partial<{ name: string; price: number; category: MenuCategory; available: boolean; image: string }>
): Promise<MenuItem | null> {
  const existing = await menuCol().findOne({ id });
  if (!existing) return null;

  const next = {
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    price: patch.price !== undefined ? patch.price : existing.price,
    category: patch.category !== undefined ? patch.category : existing.category,
    available: patch.available !== undefined ? patch.available : Boolean(existing.available),
    image: patch.image !== undefined ? patch.image : existing.image,
  };

  await menuCol().updateOne({ id }, { $set: next });
  return { id, ...next };
}

function docToKot(doc: KotDoc): Kot {
  return {
    id: doc.id,
    token: doc.token,
    items: doc.items,
    total: doc.total,
    payment: doc.payment,
    status: doc.status,
    cancelReason: doc.cancelReason ?? undefined,
    counterName: doc.counterName ?? 'Counter 1',
    createdAt: doc.createdAt,
    verifiedAt: doc.verifiedAt ?? undefined,
    doneAt: doc.doneAt ?? undefined,
    cancelledAt: doc.cancelledAt ?? undefined,
    updatedAt: doc.updatedAt,
  };
}

export async function listKots(filters?: {
  status?: string;
  token?: string;
  date?: string;
}): Promise<Kot[]> {
  const targetDate = filters?.date ?? getLocalDateString();
  const query: Record<string, unknown> = { tokenDate: targetDate };

  if (filters?.status && filters.status !== 'ALL') {
    if (filters.status === 'DELAYED') {
      query.status = { $in: ['NEW', 'VERIFIED'] };
    } else {
      query.status = filters.status;
    }
  }

  if (filters?.token && filters.token.trim() !== '') {
    const clean = filters.token.trim().replace(/^#/, '');
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.token = { $regex: escaped, $options: 'i' };
  }

  const docs = await kotsCol().find(query).sort({ tokenNum: -1 }).toArray();
  let kots = docs.map(docToKot);

  if (filters?.status === 'DELAYED') {
    const thresholdMs = (await getDelayThresholdMinutes()) * 60_000;
    const now = Date.now();
    kots = kots.filter((k) => now - new Date(k.createdAt).getTime() >= thresholdMs);
  }

  return kots;
}

export async function getKotById(id: string): Promise<Kot | null> {
  const doc = await kotsCol().findOne({ id });
  return doc ? docToKot(doc) : null;
}

export async function createKot(input: {
  requestId: string;
  items: Array<{ menuItemId: string; qty: number; note?: string }>;
  payment: PaymentMethod;
  counterName?: string;
}): Promise<{ kot: Kot; deduplicated: boolean }> {
  const existing = await kotsCol().findOne({ requestId: input.requestId });
  if (existing) {
    return { kot: docToKot(existing), deduplicated: true };
  }

  const menuRows = await listMenu();
  const menuMap = new Map(menuRows.map((m) => [m.id, m]));

  const kotItems: KotItem[] = [];
  let total = 0;

  for (const reqItem of input.items) {
    const menuItem = menuMap.get(reqItem.menuItemId);
    if (!menuItem) {
      throw new Error(`Menu item not found: ${reqItem.menuItemId}`);
    }
    if (!menuItem.available) {
      throw new Error(`${menuItem.name} is currently sold out`);
    }
    const qty = Math.max(1, Math.floor(reqItem.qty));
    total += menuItem.price * qty;
    kotItems.push({
      menuItemId: menuItem.id,
      name: menuItem.name,
      qty,
      price: menuItem.price,
      note: reqItem.note?.trim() || undefined,
    });
  }

  await ensureDefaultUsers();

  const today = getLocalDateString();
  const nowIso = new Date().toISOString();
  const id = randomUUID();

  // Ensure counter is at least the highest existing tokenNum for today
  const existingTop = await kotsCol()
    .find({ tokenDate: today })
    .sort({ tokenNum: -1 })
    .limit(1)
    .toArray();
  const existingMax = existingTop[0]?.tokenNum ?? 0;

  const counterDoc = await countersCol().findOneAndUpdate(
    { _id: `kot_${today}` },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );

  let nextNum = counterDoc?.seq ?? 1;
  if (nextNum <= existingMax) {
    nextNum = existingMax + 1;
    await countersCol().updateOne(
      { _id: `kot_${today}` },
      { $set: { seq: nextNum } },
      { upsert: true }
    );
  }

  const token = String(nextNum).padStart(3, '0');
  const doc: KotDoc = {
    id,
    requestId: input.requestId,
    token,
    tokenDate: today,
    tokenNum: nextNum,
    items: kotItems,
    total,
    payment: input.payment,
    status: 'NEW',
    counterName: input.counterName ?? 'Counter 1',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await kotsCol().insertOne(doc);
  return { kot: docToKot(doc), deduplicated: false };
}

export async function updateKotStatus(
  id: string,
  action: 'VERIFY' | 'DONE' | 'CANCEL' | 'UNDO',
  cancelReason?: string
): Promise<{ kot: Kot } | { error: string; statusCode: number; current?: Kot }> {
  const current = await getKotById(id);
  if (!current) {
    return { error: 'KOT not found', statusCode: 404 };
  }

  const now = new Date();
  const nowIso = now.toISOString();

  if (action === 'VERIFY') {
    if (current.status !== 'NEW') {
      return {
        error: `Ticket #${current.token} was already updated to ${current.status}`,
        statusCode: 409,
        current,
      };
    }
    if (current.payment === 'UNPAID') {
      return {
        error: 'An unpaid KOT can be verified only after payment is recorded.',
        statusCode: 400,
        current,
      };
    }
    await kotsCol().updateOne(
      { id, status: 'NEW' },
      { $set: { status: 'VERIFIED', verifiedAt: nowIso, updatedAt: nowIso } }
    );
  } else if (action === 'DONE') {
    if (current.status !== 'NEW' && current.status !== 'VERIFIED') {
      return {
        error: `Ticket #${current.token} cannot be marked Done from ${current.status}`,
        statusCode: 409,
        current,
      };
    }
    await kotsCol().updateOne(
      { id, status: { $in: ['NEW', 'VERIFIED'] } },
      { $set: { status: 'DONE', doneAt: nowIso, updatedAt: nowIso } }
    );
  } else if (action === 'CANCEL') {
    if (current.status !== 'NEW' && current.status !== 'VERIFIED') {
      return {
        error: `Ticket #${current.token} cannot be cancelled from ${current.status}`,
        statusCode: 409,
        current,
      };
    }
    if (!cancelReason || !cancelReason.trim()) {
      return { error: 'Rejection reason is required', statusCode: 400, current };
    }
    await kotsCol().updateOne(
      { id },
      {
        $set: {
          status: 'CANCELLED',
          cancelReason: cancelReason.trim(),
          cancelledAt: nowIso,
          updatedAt: nowIso,
        },
      }
    );
  } else if (action === 'UNDO') {
    if (current.status === 'VERIFIED' && current.verifiedAt) {
      const elapsed = now.getTime() - new Date(current.verifiedAt).getTime();
      if (elapsed > 10_500) {
        return { error: '10-second undo window has expired', statusCode: 400, current };
      }
      await kotsCol().updateOne(
        { id },
        { $set: { status: 'NEW', updatedAt: nowIso }, $unset: { verifiedAt: '' } }
      );
    } else if (current.status === 'DONE' && current.doneAt) {
      const elapsed = now.getTime() - new Date(current.doneAt).getTime();
      if (elapsed > 10_500) {
        return { error: '10-second undo window has expired', statusCode: 400, current };
      }
      const revertStatus = current.verifiedAt ? 'VERIFIED' : 'NEW';
      await kotsCol().updateOne(
        { id },
        { $set: { status: revertStatus, updatedAt: nowIso }, $unset: { doneAt: '' } }
      );
    } else {
      return { error: 'Nothing to undo for this ticket', statusCode: 400, current };
    }
  }

  return { kot: (await getKotById(id))! };
}

export async function updateKotPayment(
  id: string,
  payment: Exclude<PaymentMethod, 'UNPAID'>
): Promise<{ kot: Kot } | { error: string; statusCode: number }> {
  const current = await getKotById(id);
  if (!current) {
    return { error: 'KOT not found', statusCode: 404 };
  }
  const nowIso = new Date().toISOString();
  await kotsCol().updateOne({ id }, { $set: { payment, updatedAt: nowIso } });
  return { kot: (await getKotById(id))! };
}

export async function getTodayStats(): Promise<TodayStats> {
  const kots = await listKots();
  const threshold = await getDelayThresholdMinutes();
  const now = Date.now();

  let newCount = 0;
  let cookingCount = 0;
  let doneCount = 0;
  let cancelledCount = 0;
  let delayedCount = 0;
  let todaySales = 0;
  let upiTotal = 0;
  let cashTotal = 0;
  let unpaidTotal = 0;

  const prepDurations: number[] = [];
  const prepTimeTrend: Array<{ label: string; minutes: number }> = [];
  const hourMap = new Map<number, { sales: number; orders: number }>();

  for (const kot of kots) {
    if (kot.status === 'NEW') newCount++;
    else if (kot.status === 'VERIFIED') cookingCount++;
    else if (kot.status === 'DONE') doneCount++;
    else if (kot.status === 'CANCELLED') cancelledCount++;

    if (kot.status === 'NEW' || kot.status === 'VERIFIED') {
      const ageMin = (now - new Date(kot.createdAt).getTime()) / 60_000;
      if (ageMin >= threshold) delayedCount++;
    }

    if (kot.status !== 'CANCELLED') {
      todaySales += kot.total;
      if (kot.payment === 'UPI') upiTotal += kot.total;
      else if (kot.payment === 'CASH') cashTotal += kot.total;
      else unpaidTotal += kot.total;

      const hr = new Date(kot.createdAt).getHours();
      const bucket = hourMap.get(hr) ?? { sales: 0, orders: 0 };
      bucket.sales += kot.total;
      bucket.orders += 1;
      hourMap.set(hr, bucket);
    }

    if (kot.status === 'DONE' && kot.doneAt) {
      const mins = Math.max(
        1,
        Math.round(((new Date(kot.doneAt).getTime() - new Date(kot.createdAt).getTime()) / 60_000) * 10) / 10
      );
      prepDurations.push(mins);
      prepTimeTrend.push({ label: `#${kot.token}`, minutes: mins });
    }
  }

  const avgPrepTimeMinutes =
    prepDurations.length > 0
      ? Math.round((prepDurations.reduce((a, b) => a + b, 0) / prepDurations.length) * 10) / 10
      : 0;

  const sortedHours = Array.from(hourMap.entries()).sort((a, b) => a[0] - b[0]);
  const salesByHour = sortedHours.map(([hr, data]) => {
    const suffix = hr >= 12 ? 'PM' : 'AM';
    const h12 = hr % 12 === 0 ? 12 : hr % 12;
    return { hour: `${h12}${suffix}`, sales: data.sales, orders: data.orders };
  });

  prepTimeTrend.reverse();
  const activeOrders = kots.filter((k) => k.status !== 'CANCELLED').length;

  return {
    waitingCount: newCount + cookingCount,
    newCount,
    cookingCount,
    doneCount,
    cancelledCount,
    delayedCount,
    delayThresholdMinutes: threshold,
    todaySales,
    totalOrders: activeOrders,
    avgPrepTimeMinutes,
    collectedToday: upiTotal + cashTotal,
    unpaidTotal,
    upiTotal,
    cashTotal,
    salesByHour,
    prepTimeTrend: prepTimeTrend.slice(-8),
  };
}

function docToUser(doc: UserDoc, includePin = false): UserAccount {
  return {
    id: doc.id,
    name: doc.name,
    initials: doc.initials,
    role: doc.role,
    active: Boolean(doc.active),
    ...(includePin ? { pin: doc.pin } : {}),
  };
}

export async function authenticateByPin(
  pin: string,
  requiredRole?: Role
): Promise<{ token: string; user: UserAccount } | { error: string; statusCode: number }> {
  const doc = await usersCol().findOne({ pin });
  if (!doc) {
    return { error: 'Incorrect PIN. Check your 4-digit volunteer PIN.', statusCode: 401 };
  }
  if (!doc.active) {
    return { error: 'This volunteer account has been deactivated.', statusCode: 403 };
  }

  const user = docToUser(doc, false);
  if (requiredRole && user.role !== requiredRole && user.role !== 'organiser') {
    return {
      error: `${user.name} (${user.role}) does not have access to ${requiredRole}.`,
      statusCode: 403,
    };
  }

  const token = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  await sessionsCol().insertOne({
    token,
    userId: user.id,
    createdAt: now.toISOString(),
    expiresAt,
  });

  return { token, user };
}

export async function getSessionUser(token: string): Promise<UserAccount | null> {
  const session = await sessionsCol().findOne({
    token,
    expiresAt: { $gt: new Date().toISOString() },
  });
  if (!session) return null;

  const userDoc = await usersCol().findOne({ id: session.userId, active: true });
  return userDoc ? docToUser(userDoc, false) : null;
}

export async function deleteSession(token: string): Promise<void> {
  await sessionsCol().deleteOne({ token });
}

export async function listUsers(): Promise<UserAccount[]> {
  const docs = await usersCol().find().sort({ createdAt: 1 }).toArray();
  return docs.map((d) => docToUser(d, true));
}

export async function createUser(input: {
  name: string;
  role: Role;
  pin: string;
}): Promise<{ user: UserAccount } | { error: string; statusCode: number }> {
  const existing = await usersCol().findOne({ pin: input.pin });
  if (existing) {
    return { error: 'That PIN is already assigned to another volunteer.', statusCode: 409 };
  }
  const cleanName = input.name.trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase();
  const id = `user-${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();

  const doc: UserDoc = {
    id,
    name: cleanName,
    initials,
    role: input.role,
    pin: input.pin,
    active: true,
    createdAt: nowIso,
  };
  await usersCol().insertOne(doc);
  return { user: docToUser(doc, true) };
}

export async function updateUser(
  id: string,
  patch: Partial<{ name: string; role: Role; pin: string; active: boolean }>
): Promise<{ user: UserAccount } | { error: string; statusCode: number }> {
  const existing = await usersCol().findOne({ id });
  if (!existing) {
    return { error: 'User not found', statusCode: 404 };
  }
  if (patch.pin && patch.pin !== existing.pin) {
    const dup = await usersCol().findOne({ pin: patch.pin, id: { $ne: id } });
    if (dup) return { error: 'PIN already in use', statusCode: 409 };
  }

  const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
  const nextRole = patch.role !== undefined ? patch.role : existing.role;
  const nextPin = patch.pin !== undefined ? patch.pin : existing.pin;
  const nextActive = patch.active !== undefined ? patch.active : existing.active;

  await usersCol().updateOne(
    { id },
    { $set: { name: nextName, role: nextRole, pin: nextPin, active: nextActive } }
  );

  if (!nextActive) {
    await sessionsCol().deleteMany({ userId: id });
  }

  const updated = (await usersCol().findOne({ id }))!;
  return { user: docToUser(updated, true) };
}
