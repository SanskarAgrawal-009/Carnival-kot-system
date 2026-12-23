'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Check, Download, Plus, Printer, Settings2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { PrintableSlipModal } from '@/components/PrintableSlipModal';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import type { Kot } from '@shared/types';

type FilterType = 'ALL' | 'NEW' | 'VERIFIED' | 'DONE' | 'DELAYED';

function formatMoney(val: number): string {
  return `₹${val.toLocaleString('en-IN')}`;
}

function getAgeMinutes(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
}

function formatTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function OverviewPage() {
  const { kots, stats, refreshStats } = useApp();
  const [filter, setFilter] = useState<FilterType>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [printKot, setPrintKot] = useState<Kot | null>(null);
  const [editingDelay, setEditingDelay] = useState(false);
  const [delayInput, setDelayInput] = useState('8');

  const threshold = stats?.delayThresholdMinutes ?? 8;

  const isDelayed = (kot: Kot) =>
    (kot.status === 'NEW' || kot.status === 'VERIFIED') && getAgeMinutes(kot.createdAt) >= threshold;

  const filteredKots = useMemo(() => {
    return kots.filter((k) => {
      if (filter === 'ALL') return true;
      if (filter === 'DELAYED') return isDelayed(k);
      return k.status === filter;
    });
  }, [kots, filter, threshold]);

  const selectedKot = useMemo(() => {
    if (selectedId) {
      const found = filteredKots.find((k) => k.id === selectedId);
      if (found) return found;
    }
    return filteredKots[0] ?? null;
  }, [filteredKots, selectedId]);

  async function saveDelayThreshold(e: React.FormEvent) {
    e.preventDefault();
    const mins = Math.min(60, Math.max(1, Number(delayInput) || 8));
    await api.setDelayThreshold(mins);
    setEditingDelay(false);
    refreshStats();
  }

  const paymentLabel = (p: Kot['payment']) =>
    p === 'UPI' ? 'UPI paid' : p === 'CASH' ? 'Cash paid' : 'Unpaid';

  const hourlyData =
    stats?.salesByHour && stats.salesByHour.length > 0
      ? stats.salesByHour
      : [{ hour: 'Now', sales: 0, orders: 0 }];

  const prepData =
    stats?.prepTimeTrend && stats.prepTimeTrend.length > 0
      ? stats.prepTimeTrend
      : [{ label: '#001', minutes: 0 }];

  return (
    <AppShell>
      {/* Light snowfall container */}
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 overflow-hidden opacity-60" aria-hidden="true">
          {[
            { left: '8%', dur: '6.5s', delay: '0s', size: 6 },
            { left: '22%', dur: '8s', delay: '1.2s', size: 5 },
            { left: '38%', dur: '7s', delay: '0.6s', size: 7 },
            { left: '54%', dur: '9s', delay: '2s', size: 5 },
            { left: '72%', dur: '6.8s', delay: '0.4s', size: 6 },
            { left: '89%', dur: '7.5s', delay: '1.7s', size: 5 },
          ].map((flake, i) => (
            <span
              key={i}
              className="snowflake absolute top-0 rounded-full bg-[#F5C2C9]"
              style={
                {
                  left: flake.left,
                  width: flake.size,
                  height: flake.size,
                  '--snow-duration': flake.dur,
                  '--snow-delay': flake.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Title Row */}
        <div className="relative flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#24090D]">Overview</h1>
            <p className="text-sm text-[#7D6A6D] mt-0.5">
              Track every KOT from the counter to the customer. Live SQLite data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {editingDelay ? (
              <form onSubmit={saveDelayThreshold} className="flex items-center gap-1.5 bg-white border border-[#F5C2C9] rounded-full px-3 py-1">
                <span className="text-xs text-[#7D6A6D]">Delay &gt;</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={delayInput}
                  onChange={(e) => setDelayInput(e.target.value)}
                  className="w-12 text-xs font-bold text-[#24090D] focus:outline-none tabular-nums"
                />
                <span className="text-xs text-[#7D6A6D]">min</span>
                <button
                  type="submit"
                  className="ml-1 rounded-full bg-[#5C0A17] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                onClick={() => {
                  setDelayInput(String(threshold));
                  setEditingDelay(true);
                }}
                className="min-h-[44px] px-4 rounded-full bg-white border border-[#F5C2C9] text-xs font-semibold text-[#7D6A6D] hover:bg-[#FBE3E6] flex items-center gap-1.5 transition cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Delay limit: {threshold}m
              </button>
            )}

            <a
              href={api.getCsvExportUrl()}
              download
              className="min-h-[44px] px-4 rounded-full bg-white border border-[#F5C2C9] text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] flex items-center gap-1.5 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>

            <Link
              href="/counter"
              className="min-h-[44px] px-6 rounded-full bg-[#C8102E] hover:bg-[#A90D26] text-white text-sm font-bold flex items-center gap-1.5 shadow-md transition"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              New KOT
            </Link>
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Card 1: Waiting KOTs (Rose highlight + Christmas tree illustration) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="relative overflow-hidden rounded-[20px] bg-[#FBE3E6] p-6 border border-[#F5C2C9]/70 flex flex-col justify-between min-h-[168px]"
          >
            <div className="relative z-10">
              <div className="text-sm font-bold text-[#24090D]">Waiting KOTs</div>
              <div className="text-4xl font-extrabold text-[#24090D] tabular-nums mt-1">
                {stats?.waitingCount ?? 0}
              </div>
              <div className="text-xs font-bold text-[#C8102E] mt-2">
                {stats?.delayedCount ?? 0} delayed over {threshold} min
              </div>
              <div className="text-xs text-[#7D6A6D] mt-0.5">
                {stats?.newCount ?? 0} new · {stats?.cookingCount ?? 0} cooking
              </div>
            </div>

            {/* Festive Christmas tree & gifts SVG graphic */}
            <svg
              viewBox="0 0 140 120"
              className="pointer-events-none absolute right-4 bottom-0 h-28 w-32"
              aria-hidden="true"
            >
              <circle cx="18" cy="24" r="2.5" fill="#FFFFFF" opacity="0.85" />
              <circle cx="122" cy="30" r="2" fill="#FFFFFF" opacity="0.8" />
              <circle cx="48" cy="14" r="1.8" fill="#FFFFFF" opacity="0.7" />
              {/* Tree */}
              <polygon points="82,16 54,54 110,54" fill="#5C0A17" />
              <polygon points="82,36 46,78 118,78" fill="#5C0A17" />
              <polygon points="82,56 38,104 126,104" fill="#5C0A17" />
              <rect x="76" y="104" width="12" height="16" fill="#24090D" />
              {/* Star & ornaments */}
              <circle cx="82" cy="14" r="4" fill="#C8102E" />
              <circle cx="72" cy="64" r="3" fill="#FBE3E6" />
              <circle cx="94" cy="72" r="3" fill="#C8102E" />
              <circle cx="64" cy="92" r="3.5" fill="#FBE3E6" />
              <circle cx="96" cy="94" r="3" fill="#FFFFFF" />
              {/* Gift boxes */}
              <rect x="40" y="96" width="22" height="24" rx="3" fill="#C8102E" />
              <rect x="49" y="96" width="4" height="24" fill="#FFFFFF" />
              <rect x="104" y="102" width="18" height="18" rx="3" fill="#C8102E" />
              <rect x="111" y="102" width="4" height="18" fill="#FBE3E6" />
            </svg>
          </motion.div>

          {/* Card 2: Today's sales + BarChart */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
            className="rounded-[20px] bg-white p-6 border border-[#F5C2C9]/50 shadow-xs flex items-center justify-between gap-4 min-h-[168px]"
          >
            <div>
              <div className="text-sm font-bold text-[#24090D]">Today&apos;s sales</div>
              <div className="text-4xl font-extrabold text-[#24090D] tabular-nums mt-1">
                {formatMoney(stats?.todaySales ?? 0)}
              </div>
              <div className="text-xs text-[#7D6A6D] mt-2 tabular-nums">
                {stats?.totalOrders ?? 0} orders
              </div>
            </div>

            <div className="h-28 w-44 sm:w-52 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyData}>
                  <XAxis dataKey="hour" hide />
                  <Tooltip
                    formatter={(value: number) => [formatMoney(value), 'Sales']}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #F5C2C9',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="sales" radius={[6, 6, 4, 4]} animationDuration={500}>
                    {hourlyData.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={idx >= hourlyData.length - 2 ? '#5C0A17' : idx >= hourlyData.length - 4 ? '#C8102E' : '#F5B5BE'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Card 3: Average prep time + AreaChart */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            className="rounded-[20px] bg-white p-6 border border-[#F5C2C9]/50 shadow-xs flex flex-col justify-between min-h-[168px]"
          >
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-sm font-bold text-[#24090D]">Average prep time</div>
                <div className="text-4xl font-extrabold text-[#24090D] tabular-nums mt-1">
                  {stats?.avgPrepTimeMinutes ?? 0}{' '}
                  <span className="text-xl font-bold text-[#24090D]">min</span>
                </div>
              </div>
              <span className="text-xs text-[#7D6A6D]">Last completed KOTs</span>
            </div>

            <div className="h-16 w-full mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={prepData}>
                  <defs>
                    <linearGradient id="prepGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C8102E" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#C8102E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    formatter={(value: number) => [`${value} min`, 'Prep time']}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #F5C2C9',
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="minutes"
                    stroke="#C8102E"
                    strokeWidth={2.5}
                    fill="url(#prepGrad)"
                    animationDuration={500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Card 4: Collected today */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="rounded-[20px] bg-white p-6 border border-[#F5C2C9]/50 shadow-xs flex flex-col justify-between min-h-[168px]"
          >
            <div>
              <div className="text-sm font-bold text-[#24090D]">Collected today</div>
              <div className="text-4xl font-extrabold text-[#24090D] tabular-nums mt-1">
                {formatMoney(stats?.collectedToday ?? 0)}
              </div>
              <div className="text-xs text-[#7D6A6D] mt-1 tabular-nums">
                {formatMoney(stats?.unpaidTotal ?? 0)} unpaid
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 mt-3">
              <div className="rounded-xl bg-[#FFF9F8] border border-[#FBE3E6] px-3.5 py-2">
                <div className="text-[11px] font-semibold text-[#7D6A6D]">UPI</div>
                <div className="text-sm font-extrabold text-[#24090D] tabular-nums">
                  {formatMoney(stats?.upiTotal ?? 0)}
                </div>
              </div>
              <div className="rounded-xl bg-[#FFF9F8] border border-[#FBE3E6] px-3.5 py-2">
                <div className="text-[11px] font-semibold text-[#7D6A6D]">Cash</div>
                <div className="text-sm font-extrabold text-[#24090D] tabular-nums">
                  {formatMoney(stats?.cashTotal ?? 0)}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 mb-5">
          {[
            { key: 'ALL' as const, label: `All KOTs · ${kots.length}` },
            { key: 'NEW' as const, label: `New · ${stats?.newCount ?? 0}` },
            { key: 'VERIFIED' as const, label: `Cooking · ${stats?.cookingCount ?? 0}` },
            { key: 'DONE' as const, label: `Done · ${stats?.doneCount ?? 0}` },
            { key: 'DELAYED' as const, label: `Delayed · ${stats?.delayedCount ?? 0}`, alert: true },
          ].map((pill) => {
            const active = filter === pill.key;
            return (
              <button
                key={pill.key}
                onClick={() => setFilter(pill.key)}
                className={`min-h-[40px] px-4 rounded-full text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#5C0A17] text-white shadow-xs'
                    : pill.alert
                    ? 'bg-white border border-[#F5C2C9] text-[#C8102E] hover:bg-[#FBE3E6]'
                    : 'bg-white border border-[#F5C2C9]/70 text-[#24090D] hover:bg-[#FBE3E6]'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Master-Detail: Wine Recent KOTs List + White KOT Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Wine List Panel */}
          <div className="lg:col-span-4 rounded-[24px] bg-[#5C0A17] p-4 text-white shadow-lg">
            <div className="text-sm font-extrabold px-2 mb-3">Recent KOTs</div>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {filteredKots.length === 0 ? (
                <div className="rounded-2xl bg-white/10 p-6 text-center text-xs text-white/80">
                  No KOTs match this filter yet.
                </div>
              ) : (
                filteredKots.map((kot) => {
                  const selected = selectedKot?.id === kot.id;
                  const delayed = isDelayed(kot);
                  const age = getAgeMinutes(kot.createdAt);
                  const itemCount = kot.items.reduce((s, i) => s + i.qty, 0);
                  return (
                    <button
                      key={kot.id}
                      onClick={() => setSelectedId(kot.id)}
                      className={`w-full text-left rounded-[16px] px-3.5 py-3 flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'bg-[#FFF9F8] text-[#24090D] shadow-sm'
                          : 'bg-white/5 hover:bg-white/10 text-white'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-extrabold tabular-nums">#{kot.token}</div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            selected ? 'text-[#7D6A6D]' : 'text-white/75'
                          }`}
                        >
                          {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
                          {kot.status === 'DONE' ? 'done' : `${age} min`}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <StatusBadge status={kot.status} delayed={delayed} compact />
                        <span className="text-sm font-extrabold tabular-nums">
                          {formatMoney(kot.total)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: White Detail Pane */}
          <div className="lg:col-span-8 rounded-[24px] bg-white p-6 border border-[#F5C2C9]/60 shadow-xs">
            {selectedKot ? (
              <>
                <div className="text-xs font-bold text-[#7D6A6D] mb-1">KOT details</div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <h2 className="text-3xl font-extrabold text-[#24090D] tabular-nums">
                      #{selectedKot.token}
                    </h2>
                    <StatusBadge
                      status={selectedKot.status}
                      delayed={isDelayed(selectedKot)}
                      paymentLabel={paymentLabel(selectedKot.payment)}
                    />
                  </div>

                  <button
                    onClick={() => setPrintKot(selectedKot)}
                    className="min-h-[40px] px-4 rounded-full border border-[#F5C2C9] bg-[#FFF9F8] hover:bg-[#FBE3E6] text-xs font-bold text-[#24090D] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Slip
                  </button>
                </div>

                <div className="text-xs text-[#7D6A6D] mt-1 mb-5">
                  {selectedKot.counterName ?? 'Counter 1'} · placed {formatTime(selectedKot.createdAt)}
                  {selectedKot.cancelReason ? ` · Rejected: ${selectedKot.cancelReason}` : ''}
                </div>

                {/* Items Table */}
                <div className="overflow-hidden rounded-[16px] border border-[#FBE3E6]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#FFF9F8] text-xs font-bold text-[#7D6A6D]">
                      <tr>
                        <th className="py-3 px-4">Item</th>
                        <th className="py-3 px-3 text-center">Qty</th>
                        <th className="py-3 px-3 text-right">Rate</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FBE3E6]">
                      {selectedKot.items.map((item, idx) => (
                        <tr key={`${item.menuItemId}-${idx}`} className="text-[#24090D]">
                          <td className="py-3 px-4 font-medium">
                            {item.name}
                            {item.note ? `, ${item.note}` : ''}
                          </td>
                          <td className="py-3 px-3 text-center tabular-nums">{item.qty}</td>
                          <td className="py-3 px-3 text-right tabular-nums">₹{item.price}</td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums">
                            ₹{item.price * item.qty}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[#FFF9F8] font-extrabold text-[#24090D]">
                        <td className="py-3 px-4">Total</td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {selectedKot.items.reduce((s, i) => s + i.qty, 0)}
                        </td>
                        <td className="py-3 px-3" />
                        <td className="py-3 px-4 text-right tabular-nums">
                          {formatMoney(selectedKot.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Order Activity Timeline */}
                <div className="mt-5 rounded-[16px] border border-[#FBE3E6] p-4">
                  <div className="text-xs font-bold text-[#24090D] mb-4">Order activity</div>
                  <div className="grid grid-cols-4 gap-2 text-center relative">
                    {[
                      {
                        label: 'Placed',
                        time: formatTime(selectedKot.createdAt),
                        done: true,
                      },
                      {
                        label: 'Waiting',
                        time:
                          selectedKot.status === 'NEW'
                            ? `${getAgeMinutes(selectedKot.createdAt)} min`
                            : formatTime(selectedKot.createdAt),
                        done: selectedKot.status !== 'NEW',
                        active: selectedKot.status === 'NEW',
                      },
                      {
                        label: 'Cooking',
                        time: formatTime(selectedKot.verifiedAt),
                        done: selectedKot.status === 'DONE',
                        active: selectedKot.status === 'VERIFIED',
                      },
                      {
                        label: selectedKot.status === 'CANCELLED' ? 'Cancelled' : 'Done',
                        time:
                          selectedKot.status === 'CANCELLED'
                            ? formatTime(selectedKot.cancelledAt)
                            : formatTime(selectedKot.doneAt),
                        done: selectedKot.status === 'DONE',
                      },
                    ].map((step, i) => (
                      <div key={step.label} className="relative flex flex-col items-center">
                        <div
                          className={`h-2 w-full rounded-full mb-2.5 transition-all duration-300 ${
                            step.done
                              ? 'bg-[#5C0A17]'
                              : step.active
                              ? 'bg-[#C8102E]'
                              : 'bg-[#FBE3E6]'
                          }`}
                        />
                        <div
                          className={`text-xs font-bold flex items-center gap-1 ${
                            step.done || step.active ? 'text-[#24090D]' : 'text-[#7D6A6D]'
                          }`}
                        >
                          {step.done && <Check className="h-3 w-3 text-[#5C0A17] stroke-[3]" />}
                          {step.active && (
                            <span className="h-2 w-2 rounded-full bg-[#C8102E] inline-block" />
                          )}
                          {step.label}
                        </div>
                        <div className="text-[11px] text-[#7D6A6D] mt-0.5 tabular-nums">
                          {step.time}
                        </div>
                        {i < 3 && <span className="sr-only">next</span>}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-sm text-[#7D6A6D]">
                Select a KOT from the list to inspect its items and timeline.
              </div>
            )}
          </div>
        </div>
      </div>

      <PrintableSlipModal kot={printKot} onClose={() => setPrintKot(null)} defaultMode="receipt" />
    </AppShell>
  );
}
