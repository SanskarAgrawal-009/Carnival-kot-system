'use client';

import React from 'react';
import { Check, Clock, Flame, XCircle } from 'lucide-react';
import type { KotStatus } from '@shared/types';

interface StatusBadgeProps {
  status: KotStatus;
  delayed?: boolean;
  paymentLabel?: string;
  compact?: boolean;
}

export function StatusBadge({ status, delayed, paymentLabel, compact }: StatusBadgeProps) {
  if (delayed && (status === 'NEW' || status === 'VERIFIED')) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FBE3E6] border border-[#C8102E]/30 px-3 py-1 text-xs font-bold text-[#C8102E]">
        <Clock className="h-3 w-3" />
        Delayed{paymentLabel ? ` · ${paymentLabel}` : ''}
      </span>
    );
  }

  switch (status) {
    case 'NEW':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-[#C8102E] bg-white font-bold text-[#C8102E] ${
            compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
          }`}
        >
          New{paymentLabel ? ` · ${paymentLabel}` : ''}
        </span>
      );
    case 'VERIFIED':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full bg-[#FBE3E6] font-bold text-[#C8102E] ${
            compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
          }`}
        >
          <Flame className="h-3 w-3" />
          Cooking{paymentLabel ? ` · ${paymentLabel}` : ''}
        </span>
      );
    case 'DONE':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full bg-[#5C0A17] font-bold text-white ${
            compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
          }`}
        >
          <Check className="h-3 w-3 stroke-[3]" />
          Done{paymentLabel ? ` · ${paymentLabel}` : ''}
        </span>
      );
    case 'CANCELLED':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full bg-[#ECE7E8] font-semibold text-[#7D6A6D] ${
            compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
          }`}
        >
          <XCircle className="h-3 w-3" />
          Cancelled
        </span>
      );
  }
}
