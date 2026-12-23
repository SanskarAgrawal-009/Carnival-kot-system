'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageSquarePlus, Minus, Plus, Printer, Search, ShoppingBag, Sparkles, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PrintableSlipModal } from '@/components/PrintableSlipModal';
import { PrintingSlipOverlay } from '@/components/PrintingSlipOverlay';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { playSuccessChime } from '@/lib/sound';
import type { Kot, MenuCategory, MenuItem, PaymentMethod } from '@shared/types';

interface CartLine {
  menuItem: MenuItem;
  qty: number;
  note: string;
}

const CATEGORIES: Array<'All' | MenuCategory> = ['All', 'Snacks', 'Meals', 'Drinks'];

export default function CounterPage() {
  const { menu, kots, user } = useApp();
  const [category, setCategory] = useState<'All' | MenuCategory>('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [justCreated, setJustCreated] = useState<Kot | null>(null);
  const [printKot, setPrintKot] = useState<Kot | null>(null);
  const [printingKot, setPrintingKot] = useState<Kot | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const nextToken = useMemo(() => {
    const maxNum = kots.reduce((max, k) => Math.max(max, Number(k.token) || 0), 0);
    return String(maxNum + 1).padStart(3, '0');
  }, [kots]);

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (search.trim() && !item.name.toLowerCase().includes(search.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [menu, category, search]);

  const total = useMemo(
    () => cart.reduce((sum, line) => sum + line.menuItem.price * line.qty, 0),
    [cart]
  );

  const totalItems = useMemo(() => cart.reduce((sum, line) => sum + line.qty, 0), [cart]);

  function addToCart(item: MenuItem) {
    if (!item.available) return;
    setError('');
    setCart((prev) => {
      const existing = prev.find((l) => l.menuItem.id === item.id);
      if (existing) {
        return prev.map((l) =>
          l.menuItem.id === item.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      return [...prev, { menuItem: item, qty: 1, note: '' }];
    });
  }

  function updateQty(menuItemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.menuItem.id === menuItemId ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0)
    );
  }

  function updateNote(menuItemId: string, note: string) {
    setCart((prev) =>
      prev.map((l) => (l.menuItem.id === menuItemId ? { ...l, note } : l))
    );
  }

  async function handleGenerateKot() {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    setError('');
    const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const created = await api.createKot({
        requestId,
        items: cart.map((l) => ({
          menuItemId: l.menuItem.id,
          qty: l.qty,
          note: l.note.trim() || undefined,
        })),
        payment,
        counterName: user?.role === 'counter' ? 'Counter 1' : 'Counter 1',
      });
      playSuccessChime();
      setPrintingKot(created);
      setJustCreated(created);
      setCart([]);
      setMobileCartOpen(false);
      setTimeout(() => {
        setJustCreated((curr) => (curr?.id === created.id ? null : curr));
      }, 4500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create KOT');
    } finally {
      setSubmitting(false);
    }
  }

  const cartPanel = (
    <div className="rounded-[24px] bg-[#5C0A17] p-5 text-white shadow-xl flex flex-col justify-between min-h-[420px]">
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold">Current order</h2>
          <span className="text-lg font-extrabold tabular-nums text-white/95">#{nextToken}</span>
        </div>

        {/* Cart Items */}
        <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-0.5">
          <AnimatePresence initial={false}>
            {cart.length === 0 ? (
              <div className="rounded-2xl bg-white/10 p-6 text-center text-xs text-white/80">
                Tap any dish on the left to build a KOT in seconds.
              </div>
            ) : (
              cart.map((line) => (
                <motion.div
                  key={line.menuItem.id}
                  initial={{ opacity: 0, scale: 0.94, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-[16px] bg-white p-3.5 text-[#24090D] shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold leading-tight">{line.menuItem.name}</div>
                      <div className="text-xs text-[#7D6A6D] tabular-nums mt-0.5">
                        ₹{line.menuItem.price * line.qty}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQty(line.menuItem.id, -1)}
                        className="h-9 w-9 rounded-full border border-[#F5C2C9] bg-[#FFF9F8] hover:bg-[#FBE3E6] flex items-center justify-center text-[#24090D] transition cursor-pointer"
                        aria-label={`Decrease ${line.menuItem.name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center text-sm font-extrabold tabular-nums">
                        {line.qty}
                      </span>
                      <button
                        onClick={() => updateQty(line.menuItem.id, 1)}
                        className="h-9 w-9 rounded-full bg-[#C8102E] hover:bg-[#A90D26] flex items-center justify-center text-white transition cursor-pointer"
                        aria-label={`Increase ${line.menuItem.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Item Note */}
                  {editingNoteId === line.menuItem.id || line.note ? (
                    <div className="mt-2 pt-2 border-t border-[#FBE3E6]">
                      <input
                        type="text"
                        value={line.note}
                        onChange={(e) => updateNote(line.menuItem.id, e.target.value)}
                        placeholder="Note (e.g. less spicy, no onion)"
                        className="w-full text-xs bg-[#FFF9F8] border border-[#F5C2C9] rounded-lg px-2.5 py-1.5 text-[#24090D] focus:outline-none focus:border-[#C8102E]"
                      />
                    </div>
                  ) : (
                    <button
                      onClick={() => setEditingNoteId(line.menuItem.id)}
                      className="mt-1.5 text-[11px] font-semibold text-[#7D6A6D] hover:text-[#C8102E] flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquarePlus className="h-3 w-3" />
                      Add note
                    </button>
                  )}
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Total & Payment & Candy-Cane Generate KOT Button */}
      <div className="mt-5 pt-4 border-t border-white/15">
        <div className="flex items-baseline justify-between mb-3">
          <span className="text-sm text-white/85 font-medium">Total</span>
          <motion.span
            key={total}
            initial={{ scale: 1.08 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.25 }}
            className="text-3xl font-extrabold tabular-nums"
          >
            ₹{total}
          </motion.span>
        </div>

        {/* Payment Pills */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(['CASH', 'UPI', 'UNPAID'] as const).map((method) => {
            const active = payment === method;
            const label = method === 'CASH' ? 'Cash' : method === 'UPI' ? 'UPI' : 'Unpaid';
            return (
              <button
                key={method}
                onClick={() => setPayment(method)}
                className={`min-h-[40px] rounded-full text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#24090D] shadow-xs'
                    : 'border border-white/35 text-white hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-3 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-[#FBE3E6]">
            {error}
          </div>
        )}

        <button
          onClick={handleGenerateKot}
          disabled={cart.length === 0 || submitting}
          className="candy-cane-btn w-full disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <span className="candy-cane-btn-inner">
            {submitting ? 'Generating KOT…' : 'Generate KOT'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <AppShell>
      {/* Header + Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#24090D]">New KOT</h1>
          <p className="text-xs text-[#7D6A6D] mt-0.5">
            Tap items to add to order, select payment, and generate ticket
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-[#7D6A6D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search menu…"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-white border border-[#F5C2C9] text-sm text-[#24090D] focus:outline-none focus:border-[#C8102E]"
          />
        </div>
      </div>

      {/* Just-generated Ticket Celebration Banner */}
      <AnimatePresence>
        {justCreated && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35 }}
            className="mb-5 rounded-[20px] bg-[#FBE3E6] border border-[#C8102E]/30 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#C8102E] text-white flex items-center justify-center">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#24090D]">
                  KOT #{justCreated.token} sent to Kitchen!
                </div>
                <div className="text-xs text-[#7D6A6D]">
                  {justCreated.items.reduce((s, i) => s + i.qty, 0)} items · ₹{justCreated.total} ·{' '}
                  {justCreated.payment}
                </div>
              </div>
            </div>

            <button
              onClick={() => setPrintKot(justCreated)}
              className="min-h-[40px] px-4 rounded-full bg-white border border-[#F5C2C9] text-xs font-bold text-[#24090D] hover:bg-[#FFF9F8] flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Slip
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] px-5 rounded-full text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#5C0A17] text-white shadow-xs'
                  : 'bg-white border border-[#F5C2C9]/70 text-[#24090D] hover:bg-[#FBE3E6]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Main Split: Menu Grid + Cart Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Menu Grid */}
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
          {filteredMenu.map((item) => {
            const inCartQty = cart.find((c) => c.menuItem.id === item.id)?.qty ?? 0;
            return (
              <motion.button
                key={item.id}
                whileTap={item.available ? { scale: 0.96 } : undefined}
                onClick={() => addToCart(item)}
                disabled={!item.available}
                className={`group text-left rounded-[16px] bg-white p-3.5 border transition flex flex-col justify-between min-h-[164px] cursor-pointer ${
                  item.available
                    ? 'border-[#F5C2C9]/60 hover:border-[#C8102E] hover:shadow-md'
                    : 'border-[#ECE7E8] opacity-55 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="relative h-20 w-full rounded-xl bg-[#FFF9F8] overflow-hidden mb-2.5 flex items-center justify-center border border-[#FBE3E6]">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className={`h-full w-full group-hover:scale-105 transition duration-200 ${
                          item.image.endsWith('.svg') ? 'object-contain p-1.5' : 'object-cover'
                        }`}
                      />
                    ) : (
                      <span className="h-10 w-10 rounded-xl bg-[#FBE3E6] text-[#C8102E] font-extrabold text-base flex items-center justify-center">
                        {item.name.charAt(0).toUpperCase()}
                      </span>
                    )}

                    {inCartQty > 0 && (
                      <span className="absolute top-1.5 right-1.5 h-6 min-w-[24px] px-1.5 rounded-full bg-[#C8102E] text-white text-xs font-extrabold flex items-center justify-center shadow-sm tabular-nums">
                        {inCartQty}
                      </span>
                    )}
                  </div>

                  <div className="text-sm font-bold text-[#24090D] leading-snug">{item.name}</div>
                </div>

                <div className="flex items-center justify-between mt-2.5">
                  <span className="text-sm font-extrabold text-[#24090D] tabular-nums">
                    ₹{item.price}
                  </span>
                  {item.available ? (
                    <span className="text-xs font-bold text-[#C8102E] group-hover:underline">
                      + Add
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-[#7D6A6D]">Sold out</span>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Desktop Cart Panel */}
        <div className="hidden lg:block lg:col-span-4 sticky top-4">{cartPanel}</div>
      </div>

      {/* Mobile Floating Cart Bar + Bottom Sheet */}
      {totalItems > 0 && (
        <div className="lg:hidden fixed bottom-4 inset-x-4 z-40">
          <button
            onClick={() => setMobileCartOpen(true)}
            className="w-full min-h-[52px] rounded-full bg-[#5C0A17] text-white px-5 shadow-2xl flex items-center justify-between font-bold"
          >
            <span className="flex items-center gap-2 text-sm">
              <ShoppingBag className="h-4 w-4" />
              {totalItems} {totalItems === 1 ? 'item' : 'items'} · #{nextToken}
            </span>
            <span className="text-base font-extrabold tabular-nums">₹{total} · View Order</span>
          </button>
        </div>
      )}

      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="w-full rounded-t-[24px] bg-[#FFF9F8] p-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-end mb-2">
              <button
                onClick={() => setMobileCartOpen(false)}
                className="h-9 w-9 rounded-full bg-white flex items-center justify-center text-[#24090D]"
                aria-label="Close cart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {cartPanel}
          </div>
        </div>
      )}

      <PrintingSlipOverlay kot={printingKot} onComplete={() => setPrintingKot(null)} />
      <PrintableSlipModal kot={printKot} onClose={() => setPrintKot(null)} defaultMode="receipt" />
    </AppShell>
  );
}
