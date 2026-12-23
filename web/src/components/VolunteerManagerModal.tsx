'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Shield, UserCheck, UserX, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { Role, UserAccount } from '@shared/types';

interface VolunteerManagerModalProps {
  open: boolean;
  onClose: () => void;
}

export function VolunteerManagerModal({ open, onClose }: VolunteerManagerModalProps) {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('counter');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const list = await api.getUsers();
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load volunteers');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      loadUsers();
    }
  }, [open]);

  if (!open) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !/^\d{4}$/.test(pin) || saving) {
      setError('Enter a name and a 4-digit numeric PIN.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.createUser({ name: name.trim(), role, pin });
      setName('');
      setPin('');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add volunteer');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: UserAccount) {
    try {
      await api.updateUser(u.id, { active: !u.active });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update volunteer');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-[24px] bg-[#FFF9F8] p-6 shadow-2xl border border-[#F5C2C9] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[#5C0A17] text-white flex items-center justify-center">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-[#24090D]">Volunteer PINs</h3>
              <p className="text-xs text-[#7D6A6D]">Add or deactivate carnival volunteer access</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-9 w-9 rounded-full hover:bg-[#FBE3E6] flex items-center justify-center text-[#7D6A6D]"
            aria-label="Close volunteer manager"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-2xl bg-[#FBE3E6] border border-[#C8102E]/30 px-3.5 py-2 text-xs font-bold text-[#C8102E]">
            {error}
          </div>
        )}

        {/* Add Volunteer Form */}
        <form onSubmit={handleCreate} className="rounded-[16px] bg-white border border-[#F5C2C9]/60 p-4 mb-4">
          <div className="text-xs font-extrabold text-[#24090D] mb-2.5">Add New Volunteer</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (e.g. Riya)"
              required
              className="min-h-[42px] px-3 rounded-xl bg-[#FFF9F8] border border-[#F5C2C9] text-xs font-semibold text-[#24090D] focus:outline-none focus:border-[#C8102E]"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="min-h-[42px] px-3 rounded-xl bg-[#FFF9F8] border border-[#F5C2C9] text-xs font-semibold text-[#24090D] focus:outline-none focus:border-[#C8102E]"
            >
              <option value="counter">Counter</option>
              <option value="kitchen">Kitchen</option>
              <option value="organiser">Organiser</option>
            </select>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4-digit PIN"
              required
              className="min-h-[42px] px-3 rounded-xl bg-[#FFF9F8] border border-[#F5C2C9] text-xs font-bold tabular-nums text-[#24090D] focus:outline-none focus:border-[#C8102E]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="mt-3 min-h-[40px] px-4 rounded-full bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? 'Adding…' : 'Create Volunteer PIN'}
          </button>
        </form>

        {/* List */}
        <div className="space-y-2">
          {loading ? (
            <div className="text-center py-6 text-xs text-[#7D6A6D]">Loading volunteers…</div>
          ) : (
            users.map((u) => (
              <div
                key={u.id}
                className="rounded-[16px] bg-white border border-[#F5C2C9]/50 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-[#FBE3E6] text-[#24090D] text-xs font-extrabold flex items-center justify-center">
                    {u.initials}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#24090D]">{u.name}</div>
                    <div className="text-xs text-[#7D6A6D] capitalize">
                      {u.role} · PIN <span className="font-bold tabular-nums">{u.pin}</span>
                    </div>
                  </div>
                </div>

                {u.id !== 'user-organiser' && (
                  <button
                    onClick={() => toggleActive(u)}
                    className={`min-h-[36px] px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                      u.active
                        ? 'bg-[#FBE3E6] text-[#5C0A17] hover:bg-[#F5C2C9]'
                        : 'bg-[#ECE7E8] text-[#7D6A6D] hover:bg-[#E0DADB]'
                    }`}
                  >
                    {u.active ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5" /> Active
                      </>
                    ) : (
                      <>
                        <UserX className="h-3.5 w-3.5" /> Disabled
                      </>
                    )}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
