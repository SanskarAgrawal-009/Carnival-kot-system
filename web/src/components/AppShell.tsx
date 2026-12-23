'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { KeyRound, Lock, LogOut, Users, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PinLoginModal } from '@/components/PinLoginModal';
import { VolunteerManagerModal } from '@/components/VolunteerManagerModal';
import type { Role } from '@shared/types';

const NAV_ITEMS: Array<{ href: string; label: string; roles: Role[] }> = [
  { href: '/overview', label: 'Overview', roles: ['organiser'] },
  { href: '/counter', label: 'Counter', roles: ['organiser', 'counter'] },
  { href: '/kitchen', label: 'Kitchen', roles: ['organiser', 'kitchen'] },
  { href: '/menu', label: 'Menu', roles: ['organiser'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading, logout, reconnecting, soundEnabled, enableSound } = useApp();
  const [switchPinOpen, setSwitchPinOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [volunteersOpen, setVolunteersOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[#FBE3E6] flex items-center justify-center p-6">
        <div className="rounded-[24px] bg-[#FFF9F8] px-8 py-6 shadow-lg border border-white flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white border border-[#F5C2C9] p-0.5 flex items-center justify-center animate-pulse overflow-hidden">
            <img
              src="/images/sarveshwari-logo.png"
              alt="Sarveshwari"
              className="h-full w-full object-contain"
            />
          </div>
          <span className="text-sm font-bold text-[#24090D]">Checking Carnival session…</span>
        </div>
      </div>
    );
  }

  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentRule = NAV_ITEMS.find((item) => pathname.startsWith(item.href));
  const hasAccess = !currentRule || currentRule.roles.includes(user.role);

  async function handleSignOut() {
    setMenuOpen(false);
    await logout();
    router.replace('/login');
  }

  return (
    <div className="min-h-screen bg-[#FBE3E6] px-3 py-4 sm:px-6 sm:py-7">
      {/* Reconnecting Banner */}
      {reconnecting && (
        <div className="mx-auto mb-3 max-w-[1280px] rounded-full bg-[#C8102E] px-4 py-2 text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md">
          <WifiOff className="h-4 w-4 animate-pulse" />
          Reconnecting to Carnival Server… orders will reload automatically on return.
        </div>
      )}

      {/* Floating Rounded Panel */}
      <div className="mx-auto max-w-[1280px] rounded-[24px] bg-[#FFF9F8] p-4 sm:p-7 shadow-[0_20px_60px_rgba(92,10,23,0.10)] border border-white/80">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          {/* Brand */}
          <Link
            href={user.role === 'counter' ? '/counter' : user.role === 'kitchen' ? '/kitchen' : '/overview'}
            className="flex items-center gap-3 group"
          >
            <div className="h-12 w-12 rounded-2xl bg-white border border-[#F5C2C9] p-0.5 flex items-center justify-center shadow-sm group-hover:scale-105 transition overflow-hidden">
              <img
                src="/images/sarveshwari-logo.png"
                alt="Sarveshwari"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-lg font-extrabold tracking-tight text-[#24090D] leading-tight">
                SARVESHWARI
              </div>
              <div className="text-xs text-[#7D6A6D] font-medium">
                Winter Carnival · KOT &amp; Billing
              </div>
            </div>
          </Link>

          {/* Wine Pill Navigation Bar */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center rounded-full bg-[#5C0A17] p-1.5 shadow-inner overflow-x-auto max-w-full"
          >
            {allowedNav.map((item) => {
              const active = pathname === item.href || (pathname === '/' && item.href === '/overview');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-[38px] px-4 sm:px-5 rounded-full text-sm font-semibold flex items-center justify-center whitespace-nowrap transition ${
                    active
                      ? 'bg-white text-[#24090D] font-bold shadow-xs'
                      : 'text-white/90 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right controls: Sound toggle + User Profile Dropdown */}
          <div className="relative flex items-center gap-2">
            <button
              onClick={enableSound}
              title={soundEnabled ? 'Order chime enabled' : 'Enable new-order chime'}
              className={`h-10 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                soundEnabled
                  ? 'bg-[#FBE3E6] border-[#F5C2C9] text-[#C8102E]'
                  : 'bg-white border-[#F5C2C9] text-[#7D6A6D] hover:bg-[#FBE3E6]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Start Shift'}</span>
            </button>

            <button
              onClick={() => setMenuOpen((o) => !o)}
              title={`${user.name} (${user.role})`}
              className="h-10 min-w-[40px] px-3 rounded-full bg-[#FBE3E6] hover:bg-[#F5C2C9] text-[#24090D] text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <span>{user.initials}</span>
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-12 z-40 w-60 rounded-[20px] bg-white p-2 shadow-xl border border-[#F5C2C9]">
                  <div className="px-3 py-2.5 border-b border-[#FBE3E6]">
                    <div className="text-sm font-extrabold text-[#24090D]">{user.name}</div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#C8102E] mt-0.5">
                      {user.role}
                    </div>
                  </div>

                  <div className="py-1 space-y-0.5">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setSwitchPinOpen(true);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] flex items-center gap-2 cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#5C0A17]" />
                      Switch Volunteer PIN
                    </button>

                    {user.role === 'organiser' && (
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          setVolunteersOpen(true);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#24090D] hover:bg-[#FBE3E6] flex items-center gap-2 cursor-pointer"
                      >
                        <Users className="h-3.5 w-3.5 text-[#5C0A17]" />
                        Manage Volunteer PINs
                      </button>
                    )}

                    <button
                      onClick={handleSignOut}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#C8102E] hover:bg-[#FBE3E6] flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <main>
          {hasAccess ? (
            children
          ) : (
            <div className="py-16 text-center max-w-md mx-auto">
              <div className="h-14 w-14 rounded-2xl bg-[#FBE3E6] text-[#C8102E] flex items-center justify-center mx-auto mb-4">
                <Lock className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-extrabold text-[#24090D]">Organiser PIN Required</h2>
              <p className="text-xs text-[#7D6A6D] mt-1.5 mb-5">
                You are currently signed in as <strong>{user.name}</strong> ({user.role}). Switch to an Organiser PIN to view this screen.
              </p>
              <button
                onClick={() => setSwitchPinOpen(true)}
                className="min-h-[44px] px-6 rounded-full bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-bold cursor-pointer"
              >
                Switch PIN
              </button>
            </div>
          )}
        </main>
      </div>

      <PinLoginModal open={switchPinOpen} onClose={() => setSwitchPinOpen(false)} dismissible />
      <VolunteerManagerModal open={volunteersOpen} onClose={() => setVolunteersOpen(false)} />
    </div>
  );
}
