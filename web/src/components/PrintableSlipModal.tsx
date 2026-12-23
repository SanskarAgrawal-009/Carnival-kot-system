'use client';

import React, { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { Kot } from '@shared/types';
import { useApp } from '@/context/AppContext';

export type SlipMode = 'kot' | 'receipt';

interface PrintableSlipModalProps {
  kot: Kot | null;
  onClose: () => void;
  defaultMode?: SlipMode;
}

export function PrintableSlipModal({
  kot,
  onClose,
  defaultMode = 'kot',
}: PrintableSlipModalProps) {
  const { user } = useApp();
  const [mode, setMode] = useState<SlipMode>(defaultMode);

  useEffect(() => {
    setMode(defaultMode);
  }, [defaultMode, kot?.id]);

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

  const subtotal = kot.total;
  const gst = subtotal * 0.05;
  const grandTotal = subtotal + gst;

  const paymentLabel =
    kot.payment === 'UPI' ? 'UPI' : kot.payment === 'CASH' ? 'Cash' : 'Unpaid';

  const combinedNotes = kot.items
    .filter((i) => i.note && i.note.trim().length > 0)
    .map((i) => `${i.name}: ${i.note}`)
    .join('; ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-sm rounded-[24px] bg-[#FFF9F8] p-5 sm:p-6 shadow-2xl border border-[#F5C2C9] my-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-extrabold text-[#24090D]">
            {mode === 'kot' ? 'KOT Slip Preview' : 'Receipt Preview'}
          </h3>
          <button
            onClick={onClose}
            className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-[#FBE3E6] text-[#7D6A6D] cursor-pointer"
            aria-label="Close slip preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* KOT / Receipt Switcher */}
        <div className="grid grid-cols-2 rounded-full bg-[#FBE3E6] p-1 mb-4">
          <button
            type="button"
            onClick={() => setMode('kot')}
            className={`min-h-[36px] rounded-full text-xs font-bold transition cursor-pointer ${
              mode === 'kot'
                ? 'bg-[#5C0A17] text-white shadow-xs'
                : 'text-[#5C0A17] hover:bg-white/60'
            }`}
          >
            KOT
          </button>
          <button
            type="button"
            onClick={() => setMode('receipt')}
            className={`min-h-[36px] rounded-full text-xs font-bold transition cursor-pointer ${
              mode === 'receipt'
                ? 'bg-[#5C0A17] text-white shadow-xs'
                : 'text-[#5C0A17] hover:bg-white/60'
            }`}
          >
            Receipt
          </button>
        </div>

        {/* Printable Paper Area */}
        <div
          id="printable-kot-slip"
          className="rounded-[12px] bg-white border border-neutral-200 p-5 text-[13px] text-black leading-snug shadow-xs"
        >
          {/* Logo & Title */}
          <div className="text-center mb-3">
            <img
              src="/images/sarveshwari-logo.png"
              alt="Sarveshwari — No Onion No Garlic"
              className="h-20 w-20 mx-auto object-contain mb-1.5"
            />
            <div className="text-base font-extrabold tracking-wide uppercase">
              SARVESHWARI
            </div>
            <div className="text-xs font-semibold tracking-wider uppercase">
              WINTER CARNIVAL
            </div>
            <div className="text-xs font-semibold tracking-wide uppercase mt-1.5">
              {mode === 'kot' ? 'KITCHEN ORDER TICKET (KOT)' : 'RECEIPT'}
            </div>
          </div>

          {/* Metadata */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs mb-2.5">
            <div>
              <span className="font-medium">Date:</span> {dateStr}
            </div>
            <div className="text-right">
              <span className="font-medium">Time:</span> {timeStr}
            </div>
            <div>
              <span className="font-medium">
                {mode === 'kot' ? 'KOT No:' : 'Receipt No:'}
              </span>{' '}
              #{kot.token}
            </div>
            <div className="text-right truncate">
              <span className="font-medium">Counter:</span>{' '}
              {kot.counterName ?? 'Counter 1'}
            </div>
          </div>

          {/* Items Table */}
          <div className="border-t border-b border-black py-1.5">
            <div className="flex justify-between font-semibold text-xs pb-1 border-b border-black">
              <span>Item</span>
              <span>{mode === 'kot' ? 'Qty' : 'Amount'}</span>
            </div>

            <div className="py-1.5 space-y-1">
              {kot.items.map((item, idx) => (
                <div key={`${item.menuItemId}-${idx}`}>
                  <div className="flex justify-between items-baseline gap-2">
                    <span className="font-medium">
                      {mode === 'kot' ? item.name : `${item.name} (${item.qty})`}
                    </span>
                    <span className="tabular-nums font-medium shrink-0">
                      {mode === 'kot'
                        ? item.qty
                        : (item.price * item.qty).toFixed(2)}
                    </span>
                  </div>
                  {mode === 'kot' && item.note && (
                    <div className="text-[11px] text-neutral-700 pl-2">
                      Note: {item.note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Footer by Mode */}
          {mode === 'kot' ? (
            <div className="mt-2.5 space-y-1.5 text-xs">
              <div>
                <span className="font-semibold">Notes:</span>{' '}
                <span>{combinedNotes || '—'}</span>
              </div>
              <div>
                <span className="font-semibold">Prepared by:</span>{' '}
                <span>{user?.name ?? 'Kitchen'}</span>
              </div>
            </div>
          ) : (
            <div className="mt-2 text-xs">
              <div className="space-y-1 pb-1.5 border-b border-black">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="tabular-nums">{gst.toFixed(2)}</span>
                </div>
              </div>

              <div className="flex justify-between items-baseline font-extrabold text-sm pt-1.5 pb-2">
                <span>Total</span>
                <span className="tabular-nums">₹{grandTotal.toFixed(2)}</span>
              </div>

              <div className="text-xs mb-3">
                <span className="font-medium">Payment:</span> {paymentLabel}
              </div>

              <div className="text-center font-medium text-xs pt-1">
                Thank you!
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-4 flex gap-3">
          <button
            onClick={() => window.print()}
            className="flex-1 min-h-[44px] rounded-full bg-[#C8102E] hover:bg-[#A90D26] text-white font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            {mode === 'kot' ? 'Print KOT' : 'Print Receipt'}
          </button>
          <button
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-full border border-[#F5C2C9] bg-white hover:bg-[#FBE3E6] text-[#24090D] font-semibold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
