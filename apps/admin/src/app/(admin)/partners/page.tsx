'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { RightDrawer } from '@/components/RightDrawer';
import { AlertCircle, Building2, CheckCircle2, Save, Search } from 'lucide-react';

interface PartnerRow {
  id: string;
  reference: string;
  property_type: string;
  property_name: string;
  brand: string | null;
  city: string;
  phone: string;
  desk_email: string | null;
  airports: string | null;
  staging_notes: string | null;
  contact_name: string;
  email: string;
  mobile: string;
  house_account_approved: boolean;
  hotel_commission_bp: number;
  hotel_commission_flat_cents: number;
  driver_commission_bp: number;
  driver_commission_flat_cents: number;
  status: 'active' | 'pending_review' | 'suspended';
  team_members_count: number;
  rides_count: number;
  hotel_commission_sum_cents: number;
  driver_commission_sum_cents: number;
  created_at: string | null;
}

interface PartnerRide {
  id: string;
  reference: string;
  guest_name: string | null;
  ride_date: string | null;
  ride_time: string | null;
  pickup_location: string | null;
  dropoff_location: string | null;
  payer_type: string | null;
  service_charge_cents: number;
  hotel_commission_cents: number;
  driver_commission_cents: number;
  commission_status: 'pending' | 'earned' | 'paid' | 'void';
  status: string;
}

interface PartnerDetail extends PartnerRow {
  team_members?: { id: string; name: string; role: string | null; email: string | null; mobile: string | null; shift: string; notify: string }[];
  ride_requests?: PartnerRide[];
  data?: { standards?: Record<string, string>; billing?: Record<string, string> };
}

const fmtMoney = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default function PartnersPage() {
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selected, setSelected] = useState<PartnerDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [status, setStatus] = useState<'active' | 'pending_review' | 'suspended'>('active');
  const [houseApproved, setHouseApproved] = useState(false);
  const [hotelBp, setHotelBp] = useState('0');
  const [hotelFlat, setHotelFlat] = useState('0');
  const [driverBp, setDriverBp] = useState('0');
  const [driverFlat, setDriverFlat] = useState('0');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await api<{ partners: PartnerRow[] }>(`/admin/partner-profiles${qs}`, { auth: true });
      setPartners(res.partners);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load FBO & Hotel partners.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (row: PartnerRow) => {
    setDrawerOpen(true);
    setNotice(null);
    try {
      const res = await api<{ partner: PartnerDetail }>(`/admin/partner-profiles/${row.id}`, { auth: true });
      const p = res.partner;
      setSelected(p);
      setStatus(p.status);
      setHouseApproved(Boolean(p.house_account_approved));
      setHotelBp(String(p.hotel_commission_bp ?? 0));
      setHotelFlat(String(((p.hotel_commission_flat_cents ?? 0) / 100).toFixed(2)));
      setDriverBp(String(p.driver_commission_bp ?? 0));
      setDriverFlat(String(((p.driver_commission_flat_cents ?? 0) / 100).toFixed(2)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to load partner details.');
    }
  };

  const savePartner = async () => {
    if (!selected) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await api(`/admin/partner-profiles/${selected.id}`, {
        method: 'PATCH',
        auth: true,
        body: {
          status,
          house_account_approved: houseApproved,
          hotel_commission_bp: Math.max(0, Math.round(Number(hotelBp) || 0)),
          hotel_commission_flat_cents: Math.max(0, Math.round((Number(hotelFlat) || 0) * 100)),
          driver_commission_bp: Math.max(0, Math.round(Number(driverBp) || 0)),
          driver_commission_flat_cents: Math.max(0, Math.round((Number(driverFlat) || 0) * 100)),
        },
      });
      setNotice('Partner billing and commission settings saved.');
      await load();
      await openDetail(selected);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to save partner settings.');
    } finally {
      setSaving(false);
    }
  };

  const setRideCommissionStatus = async (rideId: string, commission_status: string) => {
    if (!selected) return;
    try {
      await api(`/admin/partner-rides/${rideId}/commission-status`, {
        method: 'PATCH',
        auth: true,
        body: { commission_status },
      });
      await openDetail(selected);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to update commission status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white flex items-center gap-2">
            <Building2 className="h-6 w-6 text-[#E87722]" />
            FBO &amp; Hotel Partners
          </h1>
          <p className="text-sm text-zinc-400">
            Manage FBO &amp; hotel concierge partner profiles, house-account approvals, and hotel/driver commission rules.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search property, PTR-, city…"
            className="w-full rounded border border-zinc-700 bg-zinc-900 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="overflow-x-auto rounded border border-zinc-800 bg-zinc-900/70">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
            <tr>
              <th className="px-4 py-3">Partner</th>
              <th className="px-4 py-3">Type &amp; City</th>
              <th className="px-4 py-3">House Account</th>
              <th className="px-4 py-3">Rides</th>
              <th className="px-4 py-3">Hotel Comm.</th>
              <th className="px-4 py-3">Driver Comm.</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">Loading partners…</td>
              </tr>
            )}
            {!loading && partners.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-zinc-400">No FBO or hotel partners registered yet.</td>
              </tr>
            )}
            {partners.map((p) => (
              <tr
                key={p.id}
                onClick={() => void openDetail(p)}
                className="cursor-pointer transition hover:bg-zinc-800/60"
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-white">{p.property_name}</div>
                  <div className="text-xs text-zinc-400">{p.reference} · {p.contact_name}</div>
                </td>
                <td className="px-4 py-3 text-zinc-300">
                  <div>{p.property_type}</div>
                  <div className="text-xs text-zinc-400">{p.city}</div>
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${p.house_account_approved ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800 text-zinc-400'}`}>
                    {p.house_account_approved ? 'Approved' : 'Pending'}
                  </span>
                </td>
                <td className="px-4 py-3 text-zinc-200">{p.rides_count}</td>
                <td className="px-4 py-3 text-zinc-200">{fmtMoney(p.hotel_commission_sum_cents)}</td>
                <td className="px-4 py-3 text-zinc-200">{fmtMoney(p.driver_commission_sum_cents)}</td>
                <td className="px-4 py-3">
                  <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs capitalize text-zinc-200">{p.status.replace('_', ' ')}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <RightDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={selected?.property_name ?? 'Partner details'}>
        {selected && (
          <div className="space-y-6 text-sm">
            {notice && (
              <div className="flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            <div className="space-y-1 rounded border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="text-xs text-[#E87722]">{selected.reference} · {selected.property_type}</div>
              <div className="text-base font-semibold text-white">{selected.property_name}</div>
              <div className="text-zinc-400">{selected.city} · {selected.phone}</div>
              {selected.staging_notes && (
                <div className="pt-2 text-xs text-zinc-300"><strong>Staging:</strong> {selected.staging_notes}</div>
              )}
            </div>

            <div className="space-y-3 rounded border border-zinc-800 bg-zinc-900/70 p-4">
              <h3 className="font-semibold text-white">Billing &amp; Commission Rules</h3>
              <label className="flex items-center gap-2 text-zinc-200">
                <input type="checkbox" checked={houseApproved} onChange={(e) => setHouseApproved(e.target.checked)} />
                <span>Approve house-account invoicing</span>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">Account Status</span>
                <select value={status} onChange={(e) => setStatus(e.target.value as PartnerRow['status'])} className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-white">
                  <option value="active">Active</option>
                  <option value="pending_review">Pending review</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">Hotel Comm. (bp, 1000=10%)</span>
                  <input type="number" min={0} max={5000} value={hotelBp} onChange={(e) => setHotelBp(e.target.value)} className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">Hotel Flat ($/booking)</span>
                  <input type="number" min={0} step="0.01" value={hotelFlat} onChange={(e) => setHotelFlat(e.target.value)} className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">Driver Comm. (bp, 1000=10%)</span>
                  <input type="number" min={0} max={5000} value={driverBp} onChange={(e) => setDriverBp(e.target.value)} className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">Driver Flat ($/booking)</span>
                  <input type="number" min={0} step="0.01" value={driverFlat} onChange={(e) => setDriverFlat(e.target.value)} className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-white" />
                </label>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePartner()}
                className="inline-flex items-center gap-2 rounded bg-[#E87722] px-4 py-2 font-semibold text-black hover:bg-[#f59a52] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving…' : 'Save partner settings'}
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-white">Booking Team ({selected.team_members?.length ?? 0})</h3>
              {selected.team_members?.map((m) => (
                <div key={m.id} className="rounded border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-300">
                  <div className="font-medium text-white">{m.name} {m.role ? `· ${m.role}` : ''}</div>
                  <div>{m.email ?? 'No email'} · {m.shift} shift · Updates: {m.notify}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h3 className="font-semibold text-white">Recent Guest Rides ({selected.ride_requests?.length ?? 0})</h3>
              {selected.ride_requests?.map((r) => (
                <div key={r.id} className="space-y-1 rounded border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-300">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-white">{r.reference} · {r.guest_name ?? 'Guest'}</span>
                    <select
                      value={r.commission_status}
                      onChange={(e) => void setRideCommissionStatus(r.id, e.target.value)}
                      className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs text-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="earned">Earned</option>
                      <option value="paid">Paid</option>
                      <option value="void">Void</option>
                    </select>
                  </div>
                  <div>{r.ride_date ?? ''} {r.ride_time ?? ''} · {r.pickup_location ?? ''} → {r.dropoff_location ?? ''}</div>
                  <div>Service fee: {fmtMoney(r.service_charge_cents)} · Hotel: {fmtMoney(r.hotel_commission_cents)} · Driver: {fmtMoney(r.driver_commission_cents)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </RightDrawer>
    </div>
  );
}
