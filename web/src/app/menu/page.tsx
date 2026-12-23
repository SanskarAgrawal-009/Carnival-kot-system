'use client';

import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import type { MenuCategory, MenuItem } from '@shared/types';

export default function MenuPage() {
  const { menu } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>('Snacks');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');

  async function toggleAvailability(item: MenuItem) {
    await api.updateMenuItem(item.id, { available: !item.available });
  }

  async function savePrice(item: MenuItem) {
    const num = Math.max(1, Math.round(Number(priceDraft) || item.price));
    setEditingPriceId(null);
    if (num !== item.price) {
      await api.updateMenuItem(item.id, { price: num });
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    const numPrice = Math.round(Number(price));
    if (!name.trim() || !numPrice || numPrice <= 0 || saving) return;
    setSaving(true);
    try {
      await api.addMenuItem({
        name: name.trim(),
        category,
        price: numPrice,
        available: true,
      });
      setName('');
      setPrice('');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#24090D]">Menu</h1>
          <p className="text-xs text-[#7D6A6D] mt-0.5">
            Toggle sold-out items or update prices live across all counters.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-5 rounded-full bg-[#C8102E] hover:bg-[#A90D26] text-white text-sm font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Add item
        </button>
      </div>

      {/* Menu Table */}
      <div className="overflow-x-auto rounded-[20px] bg-white border border-[#F5C2C9]/60 shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#FFF9F8] text-xs font-bold text-[#7D6A6D] border-b border-[#FBE3E6]">
            <tr>
              <th className="py-3.5 px-5">Item</th>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4">Price</th>
              <th className="py-3.5 px-5">Availability</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#FBE3E6]">
            {menu.map((item) => (
              <tr key={item.id} className="hover:bg-[#FFF9F8]/60 transition">
                <td className="py-3.5 px-5">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-[#FFF9F8] border border-[#FBE3E6] overflow-hidden flex items-center justify-center shrink-0">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-sm font-extrabold text-[#C8102E]">
                          {item.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className="font-bold text-[#24090D]">{item.name}</span>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-[#7D6A6D] font-medium">{item.category}</td>
                <td className="py-3.5 px-4 tabular-nums font-semibold text-[#24090D]">
                  {editingPriceId === item.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        savePrice(item);
                      }}
                      className="inline-flex items-center gap-1"
                    >
                      <span>₹</span>
                      <input
                        type="number"
                        min={1}
                        autoFocus
                        value={priceDraft}
                        onChange={(e) => setPriceDraft(e.target.value)}
                        onBlur={() => savePrice(item)}
                        className="w-16 rounded-lg border border-[#C8102E] px-2 py-1 text-sm font-bold"
                      />
                    </form>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingPriceId(item.id);
                        setPriceDraft(String(item.price));
                      }}
                      title="Click to edit price"
                      className="hover:text-[#C8102E] hover:underline cursor-pointer"
                    >
                      ₹{item.price}
                    </button>
                  )}
                </td>
                <td className="py-3.5 px-5">
                  <button
                    onClick={() => toggleAvailability(item)}
                    className="inline-flex items-center gap-2.5 min-h-[40px] cursor-pointer group"
                    role="switch"
                    aria-checked={item.available}
                  >
                    <span
                      className={`h-6 w-6 rounded-md flex items-center justify-center border transition ${
                        item.available
                          ? 'bg-[#C8102E] border-[#C8102E] text-white'
                          : 'bg-white border-[#7D6A6D]/50 text-transparent group-hover:border-[#C8102E]'
                      }`}
                    >
                      <Check className="h-4 w-4 stroke-[3]" />
                    </span>
                    <span
                      className={`text-sm font-bold ${
                        item.available ? 'text-[#24090D]' : 'text-[#C8102E]'
                      }`}
                    >
                      {item.available ? 'Available' : 'Sold out'}
                    </span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAddItem}
            className="w-full max-w-md rounded-[24px] bg-[#FFF9F8] p-6 shadow-2xl border border-[#F5C2C9]"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#24090D]">Add Menu Item</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 w-9 rounded-full hover:bg-[#FBE3E6] flex items-center justify-center text-[#7D6A6D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#7D6A6D] mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Hot Chocolate"
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-white border border-[#F5C2C9] text-sm text-[#24090D] focus:outline-none focus:border-[#C8102E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#7D6A6D] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MenuCategory)}
                    className="w-full min-h-[44px] px-3 rounded-2xl bg-white border border-[#F5C2C9] text-sm text-[#24090D] focus:outline-none focus:border-[#C8102E]"
                  >
                    <option value="Snacks">Snacks</option>
                    <option value="Meals">Meals</option>
                    <option value="Drinks">Drinks</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#7D6A6D] mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="50"
                    className="w-full min-h-[44px] px-4 rounded-2xl bg-white border border-[#F5C2C9] text-sm text-[#24090D] focus:outline-none focus:border-[#C8102E]"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-5 rounded-full border border-[#F5C2C9] bg-white text-xs font-bold text-[#24090D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-6 rounded-full bg-[#C8102E] hover:bg-[#A90D26] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'Adding…' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
