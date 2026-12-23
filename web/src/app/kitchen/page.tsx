'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Flame, Printer, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { PrintableSlipModal } from '@/components/PrintableSlipModal';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { playSuccessChime } from '@/lib/sound';
import type { Kot } from '@shared/types';

type KitchenTab = 'OPEN' | 'DONE';

const REJECT_REASONS = [
  'Item sold out',
  'Duplicate order',
  'Customer cancelled',
  'Wrong item entered',
];

export default function KitchenPage() {
  const { kots, lastCreatedKotId, refreshAll } = useApp();
  const [tab, setTab] = useState<KitchenTab>('OPEN');
  const [tokenQuery, setTokenQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [printKot, setPrintKot] = useState<Kot | null>(null);
  const [undoBanner, setUndoBanner] = useState<{
    kotId: string;
    token: string;
    label: string;
    expiresAt: number;
  } | null>(null);
  const [undoSecondsLeft, setUndoSecondsLeft] = useState(0);
  const [doneCelebrationId, setDoneCelebrationId] = useState<string | null>(null);

  useEffect(() => {
    if (!undoBanner) return;
    const tick = () => {
      const rem = Math.ceil((undoBanner.expiresAt - Date.now()) / 1000);
      if (rem <= 0) {
        setUndoBanner(null);
        setUndoSecondsLeft(0);
      } else {
        setUndoSecondsLeft(rem);
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [undoBanner]);

  const counts = useMemo(() => {
    let open = 0;
    let d = 0;
    for (const k of kots) {
      if (k.status === 'NEW' || k.status === 'VERIFIED') open++;
      else if (k.status === 'DONE') d++;
    }
    return { OPEN: open, DONE: d };
  }, [kots]);

  const visibleKots = useMemo(() => {
    const q = tokenQuery.trim().replace(/^#/, '');
    if (q) {
      // Token search searches across all statuses so kitchen can check any slip!
      return kots.filter((k) => k.token.includes(q));
    }
    if (tab === 'OPEN') {
      return kots.filter((k) => k.status === 'NEW' || k.status === 'VERIFIED');
    }
    return kots.filter((k) => k.status === 'DONE');
  }, [kots, tab, tokenQuery]);

  const selectedKot = useMemo(() => {
    if (selectedId) {
      const found = visibleKots.find((k) => k.id === selectedId);
      if (found) return found;
    }
    return visibleKots[0] ?? null;
  }, [visibleKots, selectedId]);

  const paymentLabel = (p: Kot['payment']) =>
    p === 'UPI' ? 'UPI paid' : p === 'CASH' ? 'Cash paid' : 'Unpaid';

  async function handleMarkDone() {
    if (!selectedKot || busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api.updateKotStatus(selectedKot.id, 'DONE');
      playSuccessChime();
      setUndoBanner({
        kotId: updated.id,
        token: updated.token,
        label: 'Marked Done',
        expiresAt: Date.now() + 10_000,
      });
      setDoneCelebrationId(updated.id);
      setTimeout(() => setDoneCelebrationId(null), 1200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Action failed';
      setError(msg);
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordPayment(method: 'CASH' | 'UPI') {
    if (!selectedKot || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.updateKotPayment(selectedKot.id, method);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setBusy(false);
    }
  }

  async function handleReject(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedKot || !rejectReason.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.updateKotStatus(selectedKot.id, 'CANCEL', rejectReason.trim());
      setRejectOpen(false);
      setRejectReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject KOT');
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (!undoBanner || busy) return;
    setBusy(true);
    setError('');
    try {
      await api.updateKotStatus(undoBanner.kotId, 'UNDO');
      setUndoBanner(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Undo expired');
      setUndoBanner(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      {/* Header + Token Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#24090D]">Kitchen</h1>
          <p className="text-xs text-[#7D6A6D] mt-0.5">
            Take a KOT, prepare the order, and mark Done when ready to serve.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#7D6A6D]">Token</span>
          <div className="relative w-44">
            <Search className="h-4 w-4 text-[#7D6A6D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tokenQuery}
              onChange={(e) => setTokenQuery(e.target.value)}
              placeholder="042"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-white border border-[#F5C2C9] text-sm font-bold tabular-nums text-[#24090D] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
        </div>
      </div>

      {/* 10-second Undo Banner */}
      <AnimatePresence>
        {undoBanner && undoSecondsLeft > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-4 rounded-full bg-[#5C0A17] text-white px-5 py-2.5 flex items-center justify-between gap-3 shadow-md"
          >
            <span className="text-xs font-semibold">
              #{undoBanner.token} {undoBanner.label}. Made a wrong tap?
            </span>
            <button
              onClick={handleUndo}
              disabled={busy}
              className="min-h-[36px] px-4 rounded-full bg-white text-[#24090D] text-xs font-extrabold flex items-center gap-1.5 hover:bg-[#FBE3E6] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo ({undoSecondsLeft}s)
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {(
          [
            { key: 'OPEN' as const, label: `Active · ${counts.OPEN}` },
            { key: 'DONE' as const, label: `Done · ${counts.DONE}` },
          ] as Array<{ key: KitchenTab; label: string }>
        ).map((t) => {
          const active = tab === t.key && !tokenQuery.trim();
          return (
            <button
              key={t.key}
              onClick={() => {
                setTokenQuery('');
                setTab(t.key);
              }}
              className={`min-h-[42px] px-5 rounded-full text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#5C0A17] text-white shadow-xs'
                  : 'bg-white border border-[#F5C2C9]/70 text-[#24090D] hover:bg-[#FBE3E6]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Master-Detail: Wine Queue + White Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Wine Queue */}
        <div className="lg:col-span-4 rounded-[24px] bg-[#5C0A17] p-4 text-white shadow-lg min-h-[380px]">
          <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            {visibleKots.length === 0 ? (
              <div className="rounded-2xl bg-white/10 p-8 text-center text-xs text-white/80">
                {tokenQuery.trim()
                  ? `No ticket found matching #${tokenQuery}`
                  : `No tickets in ${tab === 'OPEN' ? 'Active' : 'Done'}.`}
              </div>
            ) : (
              visibleKots.map((kot) => {
                const selected = selectedKot?.id === kot.id;
                const isFresh = kot.id === lastCreatedKotId;
                const itemCount = kot.items.reduce((s, i) => s + i.qty, 0);

                return (
                  <motion.button
                    key={kot.id}
                    initial={isFresh ? { opacity: 0, x: -20, rotate: -1 } : false}
                    animate={
                      isFresh
                        ? { opacity: 1, x: 0, rotate: [0, -2, 2, -1, 0] }
                        : { opacity: 1, x: 0 }
                    }
                    transition={{ duration: 0.3 }}
                    onClick={() => {
                      setSelectedId(kot.id);
                      setError('');
                    }}
                    className={`w-full text-left rounded-[16px] px-4 py-3.5 flex items-center justify-between transition cursor-pointer ${
                      selected
                        ? 'bg-[#FFF9F8] text-[#24090D] shadow-sm'
                        : 'bg-white/10 hover:bg-white/15 text-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold tabular-nums">#{kot.token}</span>
                        {isFresh && <Bell className="h-3.5 w-3.5 text-[#C8102E]" />}
                      </div>
                      <div
                        className={`text-xs mt-0.5 ${
                          selected ? 'text-[#7D6A6D]' : 'text-white/75'
                        }`}
                      >
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className={`text-xs font-bold ${
                          selected ? 'text-[#24090D]' : 'text-white/90'
                        }`}
                      >
                        {kot.status === 'DONE' ? 'Done' : 'Preparing'}
                      </div>
                      {kot.payment === 'UNPAID' && (
                        <div className="text-[10px] font-bold text-[#C8102E] mt-0.5">UNPAID</div>
                      )}
                    </div>
                  </motion.button>
                );
              })
            )}
          </div>
        </div>

        {/* White Ticket Detail */}
        <div className="lg:col-span-8 rounded-[24px] bg-white p-6 border border-[#F5C2C9]/60 shadow-xs">
          {selectedKot ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <h2 className="text-4xl font-extrabold text-[#24090D] tabular-nums">
                    #{selectedKot.token}
                  </h2>
                  {doneCelebrationId === selectedKot.id && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-[#C8102E]"
                    >
                      <Sparkles className="h-4 w-4" /> Token called!
                    </motion.span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge
                    status={selectedKot.status}
                    paymentLabel={paymentLabel(selectedKot.payment)}
                  />
                  <button
                    onClick={() => setPrintKot(selectedKot)}
                    className="h-10 w-10 rounded-full border border-[#F5C2C9] bg-[#FFF9F8] hover:bg-[#FBE3E6] flex items-center justify-center text-[#24090D] cursor-pointer"
                    title="Print KOT slip"
                    aria-label="Print KOT slip"
                  >
                    <Printer className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Items List */}
              <div className="divide-y divide-[#FBE3E6] border-t border-b border-[#FBE3E6] mb-5">
                {selectedKot.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`} className="py-3.5 flex items-start gap-3">
                    <span className="h-9 min-w-[38px] px-2 rounded-xl bg-[#FBE3E6] text-[#C8102E] text-sm font-extrabold flex items-center justify-center tabular-nums">
                      {item.qty}×
                    </span>
                    <div className="pt-1">
                      <div className="text-base font-bold text-[#24090D]">{item.name}</div>
                      {item.note && (
                        <div className="text-xs font-semibold text-[#C8102E] mt-0.5">
                          Note: {item.note}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Unpaid Quick Payment Recorder */}
              {selectedKot.payment === 'UNPAID' &&
                (selectedKot.status === 'NEW' || selectedKot.status === 'VERIFIED') && (
                <div className="mb-4 rounded-[16px] bg-[#FBE3E6] border border-[#C8102E]/30 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-[#C8102E]">
                      Unpaid order
                    </div>
                    <div className="text-xs text-[#24090D]">
                      Record Cash or UPI payment (₹{selectedKot.total}) when collected.
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRecordPayment('CASH')}
                      disabled={busy}
                      className="min-h-[40px] px-4 rounded-full bg-white border border-[#C8102E] text-xs font-bold text-[#C8102E] hover:bg-[#FFF9F8] cursor-pointer"
                    >
                      Record Cash
                    </button>
                    <button
                      onClick={() => handleRecordPayment('UPI')}
                      disabled={busy}
                      className="min-h-[40px] px-4 rounded-full bg-[#5C0A17] text-xs font-bold text-white hover:bg-[#701020] cursor-pointer"
                    >
                      Record UPI
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-4 rounded-2xl bg-[#FBE3E6] px-4 py-2.5 text-xs font-bold text-[#C8102E]">
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              {(selectedKot.status === 'NEW' || selectedKot.status === 'VERIFIED') && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleMarkDone}
                    disabled={busy}
                    className="flex-1 min-h-[48px] px-6 rounded-full bg-[#5C0A17] hover:bg-[#701020] disabled:opacity-45 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
                  >
                    <Flame className="h-4 w-4" />
                    Mark Done &amp; Call #{selectedKot.token}
                  </button>

                  <button
                    onClick={() => setRejectOpen(true)}
                    disabled={busy}
                    className="min-h-[48px] px-6 rounded-full border border-[#C8102E] bg-white hover:bg-[#FBE3E6] text-[#C8102E] text-sm font-bold transition cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              )}

              {selectedKot.status === 'CANCELLED' && selectedKot.cancelReason && (
                <div className="rounded-2xl bg-[#ECE7E8] px-4 py-3 text-xs font-semibold text-[#7D6A6D]">
                  Cancelled: {selectedKot.cancelReason}
                </div>
              )}
            </>
          ) : (
            <div className="py-20 text-center text-sm text-[#7D6A6D]">
              Select a ticket from the queue to view items.
            </div>
          )}
        </div>
      </div>

      {/* Reject Reason Modal */}
      {rejectOpen && selectedKot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleReject}
            className="w-full max-w-md rounded-[24px] bg-[#FFF9F8] p-6 shadow-2xl border border-[#F5C2C9]"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#24090D]">
                Reject KOT #{selectedKot.token}
              </h3>
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="h-9 w-9 rounded-full hover:bg-[#FBE3E6] flex items-center justify-center text-[#7D6A6D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-3">
              {REJECT_REASONS.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRejectReason(r)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                    rejectReason === r
                      ? 'bg-[#5C0A17] text-white border-[#5C0A17]'
                      : 'bg-white border-[#F5C2C9] text-[#24090D] hover:bg-[#FBE3E6]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason (required)…"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-white border border-[#F5C2C9] text-sm text-[#24090D] focus:outline-none focus:border-[#C8102E] mb-4"
            />

            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="min-h-[44px] px-5 rounded-full border border-[#F5C2C9] bg-white text-xs font-bold text-[#24090D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!rejectReason.trim() || busy}
                className="min-h-[44px] px-5 rounded-full bg-[#C8102E] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}

      <PrintableSlipModal kot={printKot} onClose={() => setPrintKot(null)} />
    </AppShell>
  );
}
