import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import {
  addMenuItem,
  authenticateByPin,
  createKot,
  createUser,
  deleteSession,
  getSessionUser,
  getTodayStats,
  initDb,
  listKots,
  listMenu,
  listUsers,
  setDelayThresholdMinutes,
  updateKotPayment,
  updateKotStatus,
  updateMenuItem,
  updateUser,
} from './db.js';

// Load local .env if present (production platforms inject env vars directly)
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  const loadEnv = (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile;
  if (typeof loadEnv === 'function') {
    loadEnv(envPath);
  }
}

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : '*';

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH'],
  },
});

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

function extractBearerToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim() || null;
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.post('/auth/pin', async (req, res) => {
  const schema = z.object({
    pin: z.string().min(4).max(8),
    role: z.enum(['counter', 'kitchen', 'organiser']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid 4-digit PIN' });
    return;
  }

  const result = await authenticateByPin(parsed.data.pin, parsed.data.role);
  if ('error' in result) {
    res.status(result.statusCode).json({ error: result.error });
    return;
  }

  res.json(result);
});

app.get('/auth/me', async (req, res) => {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Not signed in' });
    return;
  }
  const user = await getSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired' });
    return;
  }
  res.json({ user });
});

app.post('/auth/logout', async (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    await deleteSession(token);
  }
  res.json({ ok: true });
});

app.get('/users', async (req, res) => {
  const token = extractBearerToken(req);
  const caller = token ? await getSessionUser(token) : null;
  if (!caller || caller.role !== 'organiser') {
    res.status(403).json({ error: 'Organiser access required' });
    return;
  }
  res.json(await listUsers());
});

app.post('/users', async (req, res) => {
  const token = extractBearerToken(req);
  const caller = token ? await getSessionUser(token) : null;
  if (!caller || caller.role !== 'organiser') {
    res.status(403).json({ error: 'Organiser access required' });
    return;
  }

  const schema = z.object({
    name: z.string().min(2).max(50),
    role: z.enum(['counter', 'kitchen', 'organiser']),
    pin: z.string().regex(/^\d{4}$/, 'PIN must be exactly 4 digits'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Name, role, and a 4-digit numeric PIN are required.' });
    return;
  }

  const result = await createUser(parsed.data);
  if ('error' in result) {
    res.status(result.statusCode).json({ error: result.error });
    return;
  }
  res.status(201).json(result.user);
});

app.patch('/users/:id', async (req, res) => {
  const token = extractBearerToken(req);
  const caller = token ? await getSessionUser(token) : null;
  if (!caller || caller.role !== 'organiser') {
    res.status(403).json({ error: 'Organiser access required' });
    return;
  }

  const schema = z.object({
    name: z.string().min(2).max(50).optional(),
    role: z.enum(['counter', 'kitchen', 'organiser']).optional(),
    pin: z.string().regex(/^\d{4}$/).optional(),
    active: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid user update' });
    return;
  }

  const result = await updateUser(req.params.id, parsed.data);
  if ('error' in result) {
    res.status(result.statusCode).json({ error: result.error });
    return;
  }
  res.json(result.user);
});

app.get('/menu', async (_req, res) => {
  res.json(await listMenu());
});

app.post('/menu', async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(80),
    price: z.number().int().positive(),
    category: z.enum(['Snacks', 'Meals', 'Drinks']),
    available: z.boolean().optional(),
    image: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid menu item payload', details: parsed.error.flatten() });
    return;
  }

  const item = await addMenuItem(parsed.data);
  io.emit('menu:updated', await listMenu());
  res.status(201).json(item);
});

app.patch('/menu/:id', async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).max(80).optional(),
    price: z.number().int().positive().optional(),
    category: z.enum(['Snacks', 'Meals', 'Drinks']).optional(),
    available: z.boolean().optional(),
    image: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update payload' });
    return;
  }

  const updated = await updateMenuItem(req.params.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Menu item not found' });
    return;
  }

  io.emit('menu:updated', await listMenu());
  res.json(updated);
});

app.get('/kots', async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const token = typeof req.query.token === 'string' ? req.query.token : undefined;
  res.json(await listKots({ status, token }));
});

app.post('/kots', async (req, res) => {
  const schema = z.object({
    requestId: z.string().min(1),
    items: z
      .array(
        z.object({
          menuItemId: z.string().min(1),
          qty: z.number().int().positive().max(50),
          note: z.string().max(120).optional(),
        })
      )
      .min(1),
    payment: z.enum(['CASH', 'UPI', 'UNPAID']),
    counterName: z.string().max(40).optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid KOT payload', details: parsed.error.flatten() });
    return;
  }

  try {
    const { kot, deduplicated } = await createKot(parsed.data);
    if (!deduplicated) {
      io.emit('kot:created', kot);
    }
    res.status(deduplicated ? 200 : 201).json(kot);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create KOT' });
  }
});

app.patch('/kots/:id/status', async (req, res) => {
  const schema = z.object({
    action: z.enum(['VERIFY', 'DONE', 'CANCEL', 'UNDO']),
    cancelReason: z.string().max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status action' });
    return;
  }

  const result = await updateKotStatus(req.params.id, parsed.data.action, parsed.data.cancelReason);
  if ('error' in result) {
    res.status(result.statusCode).json({ error: result.error, current: result.current });
    return;
  }

  io.emit('kot:updated', result.kot);
  res.json(result.kot);
});

app.patch('/kots/:id/payment', async (req, res) => {
  const schema = z.object({
    payment: z.enum(['CASH', 'UPI']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment method' });
    return;
  }

  const result = await updateKotPayment(req.params.id, parsed.data.payment);
  if ('error' in result) {
    res.status(result.statusCode).json({ error: result.error });
    return;
  }

  io.emit('kot:updated', result.kot);
  res.json(result.kot);
});

app.get('/stats/today', async (_req, res) => {
  res.json(await getTodayStats());
});

app.patch('/settings/delay-threshold', async (req, res) => {
  const schema = z.object({ minutes: z.number().int().min(1).max(60) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Minutes must be between 1 and 60' });
    return;
  }
  const minutes = await setDelayThresholdMinutes(parsed.data.minutes);
  res.json({ delayThresholdMinutes: minutes });
});

app.get('/kots/export', async (_req, res) => {
  const kots = await listKots();
  const header = [
    'Token',
    'Status',
    'Payment',
    'Total (INR)',
    'Counter',
    'Items',
    'Created At',
    'Verified At',
    'Done At',
    'Cancel Reason',
  ];
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const lines = [
    header.join(','),
    ...kots.map((k) =>
      [
        `#${k.token}`,
        k.status,
        k.payment,
        String(k.total),
        k.counterName ?? 'Counter 1',
        k.items.map((i) => `${i.qty}x ${i.name}${i.note ? ` (${i.note})` : ''}`).join('; '),
        k.createdAt,
        k.verifiedAt ?? '',
        k.doneAt ?? '',
        k.cancelReason ?? '',
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="carnival-kots-today.csv"');
  res.send(lines.join('\n'));
});

io.on('connection', (socket) => {
  socket.emit('sync:hello', { time: new Date().toISOString() });
});

const PORT = Number(process.env.PORT) || 4000;

await initDb();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Carnival KOT server listening on http://0.0.0.0:${PORT}`);
});
