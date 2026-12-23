'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { ChefHat, KeyRound, ShieldCheck, ShoppingBag } from 'lucide-react';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import type { Role } from '@shared/types';

const ROLE_CARDS: Array<{
  role: Role;
  title: string;
  desc: string;
  samplePin: string;
  icon: React.ReactNode;
}> = [
  {
    role: 'counter',
    title: 'Counter Volunteer',
    desc: 'Take orders, record Cash/UPI, create KOTs',
    samplePin: '1111',
    icon: <ShoppingBag className="h-4 w-4" />,
  },
  {
    role: 'kitchen',
    title: 'Kitchen Volunteer',
    desc: 'Verify tickets, cook, call out done tokens',
    samplePin: '2222',
    icon: <ChefHat className="h-4 w-4" />,
  },
  {
    role: 'organiser',
    title: 'Organiser',
    desc: 'Overview, sales, menu & volunteer PINs',
    samplePin: '0000',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
];

export default function LoginPage() {
  const { user, authLoading, loginSession, enableSound } = useApp();
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role | undefined>(undefined);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectForRole = useCallback(
    (role: Role) => {
      if (role === 'counter') router.replace('/counter');
      else if (role === 'kitchen') router.replace('/kitchen');
      else router.replace('/overview');
    },
    [router]
  );

  useEffect(() => {
    if (!authLoading && user) {
      redirectForRole(user.role);
    }
  }, [authLoading, user, redirectForRole]);

  const submitPin = useCallback(
    async (targetPin: string, roleFilter?: Role) => {
      if (targetPin.length < 4 || submitting) return;
      setSubmitting(true);
      setError('');
      try {
        const auth = await api.loginWithPin(targetPin, roleFilter);
        loginSession(auth.token, auth.user);
        await enableSound();
        redirectForRole(auth.user.role);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid PIN');
        setPin('');
      } finally {
        setSubmitting(false);
      }
    },
    [submitting, loginSession, enableSound, redirectForRole]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (submitting) return;
      setError('');
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          submitPin(next, selectedRole);
        }
        return next;
      });
    },
    [submitting, selectedRole, submitPin]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        setPin((p) => p.slice(0, -1));
      } else if (e.key === 'Escape') {
        setPin('');
        setError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit]);

  return (
    <div className="min-h-screen bg-[#FBE3E6] flex items-center justify-center p-4 sm:p-8">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-[980px] rounded-[24px] bg-[#FFF9F8] p-5 sm:p-8 shadow-[0_24px_70px_rgba(92,10,23,0.14)] border border-white/80 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center"
      >
        {/* Left: Festive Brand + Role Selection */}
        <div className="lg:col-span-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="h-14 w-14 rounded-2xl bg-white border border-[#F5C2C9] p-1 flex items-center justify-center shadow-md overflow-hidden">
                <img
                  src="/images/sarveshwari-logo.png"
                  alt="Sarveshwari — No Onion No Garlic"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="text-xl font-extrabold tracking-tight text-[#24090D]">
                  SARVESHWARI
                </div>
                <div className="text-xs font-medium text-[#7D6A6D]">
                  Winter Carnival · Live Kitchen &amp; Billing
                </div>
              </div>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#24090D] leading-tight">
              Volunteer Sign In
            </h1>
            <p className="text-sm text-[#7D6A6D] mt-1.5 mb-6">
              Select your station or enter your 4-digit PIN to start your shift.
            </p>

            {/* Role Cards */}
            <div className="space-y-2.5 mb-6">
              {ROLE_CARDS.map((card) => {
                const active = selectedRole === card.role;
                return (
                  <button
                    key={card.role}
                    type="button"
                    onClick={() => {
                      setSelectedRole((prev) => (prev === card.role ? undefined : card.role));
                      setError('');
                    }}
                    className={`w-full text-left rounded-[16px] p-4 border transition flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? 'bg-[#FBE3E6] border-[#C8102E] shadow-xs'
                        : 'bg-white border-[#F5C2C9]/60 hover:bg-[#FBE3E6]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                          active ? 'bg-[#C8102E] text-white' : 'bg-[#FBE3E6] text-[#C8102E]'
                        }`}
                      >
                        {card.icon}
                      </div>
                      <div>
                        <div className="text-sm font-extrabold text-[#24090D]">{card.title}</div>
                        <div className="text-xs text-[#7D6A6D]">{card.desc}</div>
                      </div>
                    </div>

                    <span className="text-xs font-bold tabular-nums px-3 py-1 rounded-full bg-[#FFF9F8] border border-[#F5C2C9] text-[#5C0A17]">
                      PIN {card.samplePin}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Demo Sign-in Pills */}
          <div className="rounded-[16px] bg-[#FBE3E6]/60 border border-[#F5C2C9]/70 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#5C0A17] mb-2.5">
              <KeyRound className="h-3.5 w-3.5" />
              1-Tap Carnival Demo Login
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => submitPin('1111')}
                disabled={submitting}
                className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#F5C2C9] text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] transition cursor-pointer"
              >
                Counter 1 · 1111
              </button>
              <button
                type="button"
                onClick={() => submitPin('1212')}
                disabled={submitting}
                className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#F5C2C9] text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] transition cursor-pointer"
              >
                Counter 2 · 1212
              </button>
              <button
                type="button"
                onClick={() => submitPin('2222')}
                disabled={submitting}
                className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#F5C2C9] text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] transition cursor-pointer"
              >
                Kitchen · 2222
              </button>
              <button
                type="button"
                onClick={() => submitPin('0000')}
                disabled={submitting}
                className="min-h-[38px] px-3.5 rounded-full bg-[#5C0A17] text-xs font-bold text-white hover:bg-[#701020] transition cursor-pointer"
              >
                Organiser · 0000
              </button>
            </div>
          </div>
        </div>

        {/* Right: Wine Keypad Panel */}
        <div className="lg:col-span-5 rounded-[24px] bg-[#5C0A17] p-6 text-white shadow-xl">
          <div className="text-center mb-4">
            <div className="text-xs uppercase tracking-widest text-white/75 font-bold">
              {selectedRole ? `${selectedRole} PIN` : 'Enter 4-Digit PIN'}
            </div>

            {/* PIN Dots */}
            <div className="flex justify-center gap-3.5 my-5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`h-4 w-4 rounded-full transition-all ${
                    i < pin.length
                      ? 'bg-white scale-125 shadow-sm'
                      : 'bg-white/20 border border-white/40'
                  }`}
                />
              ))}
            </div>

            {error && (
              <div className="mb-3 rounded-2xl bg-[#C8102E] px-3.5 py-2 text-xs font-bold text-white">
                {error}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                disabled={submitting}
                className="min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-xl font-extrabold text-white transition cursor-pointer"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
              }}
              className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/15 text-xs font-bold text-white/80 transition cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              disabled={submitting}
              className="min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-xl font-extrabold text-white transition cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              className="min-h-[52px] rounded-2xl bg-white/5 hover:bg-white/15 text-xs font-bold text-white/80 transition cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
