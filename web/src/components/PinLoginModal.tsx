'use client';

import React, { useState } from 'react';
import { Gift, KeyRound, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';

interface PinLoginModalProps {
  open: boolean;
  onClose?: () => void;
  dismissible?: boolean;
}

export function PinLoginModal({ open, onClose, dismissible = true }: PinLoginModalProps) {
  const { loginSession, enableSound } = useApp();
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleLogin(targetPin: string) {
    if (targetPin.length < 4 || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const auth = await api.loginWithPin(targetPin);
      loginSession(auth.token, auth.user);
      await enableSound();
      setPin('');
      onClose?.();
      if (auth.user.role === 'counter') router.push('/counter');
      else if (auth.user.role === 'kitchen') router.push('/kitchen');
      else router.push('/overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid PIN');
      setPin('');
    } finally {
      setSubmitting(false);
    }
  }

  function handleDigit(d: string) {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError('');
    if (next.length === 4) {
      handleLogin(next);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#24090D]/45 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-[24px] bg-[#FFF9F8] p-7 shadow-2xl border border-[#F5C2C9]">
        {dismissible && onClose && (
          <button
            onClick={onClose}
            className="absolute right-5 top-5 h-10 w-10 rounded-full flex items-center justify-center hover:bg-[#FBE3E6] text-[#7D6A6D]"
            aria-label="Close login"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        <div className="flex items-center gap-3 mb-5">
          <div className="h-12 w-12 rounded-2xl bg-[#C8102E] text-white flex items-center justify-center shadow-md">
            <Gift className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[#24090D]">Switch Volunteer PIN</h2>
            <p className="text-xs text-[#7D6A6D]">Enter a 4-digit volunteer or organiser PIN</p>
          </div>
        </div>

        {/* PIN Dots */}
        <div className="flex justify-center gap-3 my-5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-4 w-4 rounded-full transition-all ${
                i < pin.length
                  ? 'bg-[#C8102E] scale-110'
                  : 'bg-[#FBE3E6] border border-[#F5C2C9]'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-2xl bg-[#FBE3E6] border border-[#C8102E]/30 px-4 py-2.5 text-xs font-semibold text-[#C8102E] text-center">
            {error}
          </div>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 mb-5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              onClick={() => handleDigit(digit)}
              disabled={submitting}
              className="min-h-[48px] rounded-2xl bg-white border border-[#F5C2C9]/70 text-lg font-bold text-[#24090D] hover:bg-[#FBE3E6] active:scale-95 transition cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <button
            onClick={() => {
              setPin('');
              setError('');
            }}
            className="min-h-[48px] rounded-2xl bg-white border border-[#F5C2C9]/70 text-xs font-bold text-[#7D6A6D] hover:bg-[#FBE3E6] transition cursor-pointer"
          >
            Clear
          </button>
          <button
            onClick={() => handleDigit('0')}
            disabled={submitting}
            className="min-h-[48px] rounded-2xl bg-white border border-[#F5C2C9]/70 text-lg font-bold text-[#24090D] hover:bg-[#FBE3E6] active:scale-95 transition cursor-pointer"
          >
            0
          </button>
          <button
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="min-h-[48px] rounded-2xl bg-white border border-[#F5C2C9]/70 text-xs font-bold text-[#7D6A6D] hover:bg-[#FBE3E6] transition cursor-pointer"
          >
            Back
          </button>
        </div>

        {/* Quick Role Switch Pills */}
        <div className="border-t border-[#F5C2C9]/60 pt-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#7D6A6D] mb-2">
            <KeyRound className="h-3.5 w-3.5" />
            Quick PINs for Carnival Volunteers:
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleLogin('1111')}
              className="min-h-[40px] rounded-full bg-white border border-[#F5C2C9] px-2 text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] transition cursor-pointer"
            >
              Counter · 1111
            </button>
            <button
              onClick={() => handleLogin('2222')}
              className="min-h-[40px] rounded-full bg-white border border-[#F5C2C9] px-2 text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] transition cursor-pointer"
            >
              Kitchen · 2222
            </button>
            <button
              onClick={() => handleLogin('0000')}
              className="min-h-[40px] rounded-full bg-[#5C0A17] px-2 text-xs font-bold text-white hover:bg-[#701020] transition cursor-pointer"
            >
              Organiser · 0000
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
