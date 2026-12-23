'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Printer } from 'lucide-react';
import type { Kot } from '@shared/types';
import { useApp } from '@/context/AppContext';

interface PrintingSlipOverlayProps {
  kot: Kot | null;
  onComplete: () => void;
}

export function PrintingSlipOverlay({ kot, onComplete }: PrintingSlipOverlayProps) {
  const { user } = useApp();
  const [stage, setStage] = useState<'printing' | 'done'>('printing');

  useEffect(() => {
    if (!kot) return;
    setStage('printing');

    const doneTimer = setTimeout(() => {
      setStage('done');
    }, 1600);

    const closeTimer = setTimeout(() => {
      onComplete();
    }, 2400);

    return () => {
      clearTimeout(doneTimer);
      clearTimeout(closeTimer);
    };
  }, [kot?.id, onComplete]);

  if (!kot) return null;

  const created = new Date(kot.createdAt);
  const dateStr = created.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = created.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const combinedNotes = kot.items
    .filter((i) => i.note && i.note.trim().length > 0)
    .map((i) => `${i.name}: ${i.note}`)
    .join('; ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onComplete}
    >
      <div
        className="w-full max-w-xs flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Thermal Printer Head */}
        <div className="w-full rounded-t-[20px] rounded-b-[10px] bg-[#24090D] text-white px-5 py-4 shadow-2xl border border-white/10 relative z-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#5C0A17] flex items-center justify-center">
                {stage === 'printing' ? (
                  <Printer className="h-4 w-4 text-white animate-pulse" />
                ) : (
                  <Check className="h-4 w-4 text-emerald-400" />
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold tracking-wide">
                  {stage === 'printing'
                    ? `Printing KOT #${kot.token}…`
                    : `KOT #${kot.token} Printed!`}
                </div>
                <div className="text-[10px] text-white/65">
                  {stage === 'printing' ? 'Thermal slip feeding' : 'Closing automatically'}
                </div>
              </div>
            </div>

            <span
              className={`h-2.5 w-2.5 rounded-full ${
                stage === 'printing'
                  ? 'bg-[#C8102E] animate-ping'
                  : 'bg-emerald-400'
              }`}
            />
          </div>

          {/* Paper exit slot */}
          <div className="mt-3 h-2 w-full rounded-full bg-black/70 border-b border-white/15" />
        </div>

        {/* Slip emerging from printer slot */}
        <div className="w-[92%] overflow-hidden -mt-1 pt-1 relative z-10">
          <motion.div
            key={kot.id}
            initial={{ y: '-100%' }}
            animate={{ y: '0%' }}
            transition={{ duration: 1.45, ease: [0.22, 1, 0.36, 1] }}
            className="bg-white text-black px-4 py-4 rounded-b-[10px] shadow-[0_18px_40px_rgba(0,0,0,0.35)] border-x border-b border-neutral-200 text-[12px] leading-snug"
          >
            <div className="text-center mb-2.5">
              <img
                src="/images/sarveshwari-logo.png"
                alt="Sarveshwari"
                className="h-14 w-14 mx-auto object-contain mb-1"
              />
              <div className="text-sm font-extrabold tracking-wide uppercase">
                SARVESHWARI
              </div>
              <div className="text-[10px] font-semibold tracking-wider uppercase">
                WINTER CARNIVAL
              </div>
              <div className="text-[10px] font-semibold tracking-wide uppercase mt-1">
                KITCHEN ORDER TICKET (KOT)
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] mb-2">
              <div>
                <span className="font-medium">Date:</span> {dateStr}
              </div>
              <div className="text-right">
                <span className="font-medium">Time:</span> {timeStr}
              </div>
              <div>
                <span className="font-medium">KOT No:</span> #{kot.token}
              </div>
              <div className="text-right truncate">
                <span className="font-medium">Counter:</span> {kot.counterName ?? 'Counter 1'}
              </div>
            </div>

            <div className="border-t border-b border-black py-1">
              <div className="flex justify-between font-semibold text-[11px] pb-0.5 border-b border-black">
                <span>Item</span>
                <span>Qty</span>
              </div>
              <div className="py-1 space-y-0.5">
                {kot.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`} className="flex justify-between gap-2">
                    <span className="font-medium truncate">{item.name}</span>
                    <span className="tabular-nums font-semibold shrink-0">{item.qty}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2 space-y-0.5 text-[11px]">
              <div>
                <span className="font-semibold">Notes:</span> {combinedNotes || '—'}
              </div>
              <div>
                <span className="font-semibold">Prepared by:</span> {user?.name ?? 'Kitchen'}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
