'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { replaceDrawerId } from '@/lib/drawer-query';
import { RightDrawer } from '@/components/RightDrawer';
import { 
  Search, 
  AlertCircle, 
  CheckCircle2, 
  Save, 
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react';

interface ClientVehicle {
  id: string;
  model: string;
  plate: string;
  notes?: string;
}

interface CustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  rides_count: number;
  last_ride_at: string | null;
  preferred_driver: string | null;
  home_address: string | null;
  notes: string | null;
  cash_venmo_approved: boolean;
  payment_label: string;
  lifetime_spend: number;
  agreement_signed: boolean;
  client_vehicles: ClientVehicle[];
}

interface CustomerRide {
  id: string;
  reference: string;
  request_type: string | null;
  service_type: string;
  status: string;
  ride_date: string | null;
  ride_time: string | null;
  pickup_location: string | null;
  dropoff_location: string | null;
  vehicle: string | null;
  driver_tier: string;
  driver: string | null;
  fare_amount?: number;
  created_at: string | null;
}

interface CustomerDetail extends CustomerRow {
  rides: CustomerRide[];
  assistant_profiles?: Array<{
    id: string;
    reference: string;
    company: string | null;
    mobile: string;
  }>;
}

interface DriverOption {
  id: string;
  name: string;
}

export default function CustomersPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  /** Last id opened from the URL (or closed while still present) — prevents reopen loops. */
  const deepLinkOpenedRef = useRef<string | null>(null);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Selected customer & drawer details
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<CustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form edit states
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPreferredDriver, setEditPreferredDriver] = useState<string>('');
  const [editHomeAddress, setEditHomeAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editCashApproved, setEditCashApproved] = useState(false);
  const [editAgreementSigned, setEditAgreementSigned] = useState(false);
  const [clientVehicles, setClientVehicles] = useState<ClientVehicle[]>([]);

  // Add car modal/inline state
  const [isAddingCar, setIsAddingCar] = useState(false);
  const [newCarModel, setNewCarModel] = useState('');
  const [newCarPlate, setNewCarPlate] = useState('');
  const [newCarNotes, setNewCarNotes] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [resettingCreds, setResettingCreds] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  // Initial load: Fetch customers and drivers list
  const fetchCustomers = async (searchTerm = '') => {
    try {
      setLoading(true);
      const q = searchTerm.trim() ? `?search=${encodeURIComponent(searchTerm.trim())}` : '';
      // Backend also accepts ?q=
      const res = await api<{ customers: CustomerRow[] }>(`/admin/customers${q}`, { auth: true });
      const list = (res as any)?.customers ?? (res as any)?.data?.customers ?? (Array.isArray(res) ? res : []);
      setCustomers(list);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load clients directory.');
    } finally {
      setLoading(false);
    }
  };

  const fetchDrivers = async () => {
    try {
      const res = await api<{ drivers: Array<{ id: string; name: string }> }>('/admin/drivers', { auth: true });
      setDrivers(res.drivers);
    } catch {
      // Driver list fallback
      setDrivers([
        { id: '1', name: 'Paul Malesky' },
        { id: '2', name: 'Joseph Klein' },
        { id: '3', name: 'Matthew Krywinski' },
        { id: '4', name: 'Chris Jaeger' },
      ]);
    }
  };

  useEffect(() => {
    fetchDrivers();
  }, []);

  const syncCustomerIdInUrl = useCallback(
    (id: string | null) => {
      replaceDrawerId(router, pathname, searchParams, id);
    },
    [router, pathname, searchParams],
  );

  // Seed search from URL; id deep-links are handled separately.
  useEffect(() => {
    const q = searchParams.get('q') ?? searchParams.get('search');
    if (q) setSearch(q);
  }, [searchParams]);

  // Search debounce
  useEffect(() => {
    const t = setTimeout(() => {
      fetchCustomers(search);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  // Open & load single customer detail
  const openCustomer = async (id: number) => {
    const idKey = String(id);
    deepLinkOpenedRef.current = idKey;
    setSelectedCustomerId(id);
    setDetailLoading(true);
    setSuccessNotice(null);
    setNewPassword('');
    setShowNewPassword(false);
    syncCustomerIdInUrl(idKey);
    try {
      const res = await api<any>(`/admin/customers/${id}`, { auth: true });
      const c = res?.customer ?? res?.data?.customer ?? res;
      setSelectedDetail(c);
      setEditName(c.name || '');
      setEditPhone(c.phone || '');
      setEditEmail(c.email || '');
      setEditPreferredDriver(c.preferred_driver || '');
      setEditHomeAddress(c.home_address || '');
      setEditNotes(c.notes || '');
      setEditCashApproved(Boolean(c.cash_venmo_approved));
      setEditAgreementSigned(Boolean(c.agreement_signed));
      setClientVehicles(c.client_vehicles || []);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load client details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeCustomerDrawer = () => {
    const currentId = searchParams.get('id');
    if (currentId) deepLinkOpenedRef.current = currentId;
    setSelectedCustomerId(null);
    setSelectedDetail(null);
    setIsAddingCar(false);
    syncCustomerIdInUrl(null);
  };

  // Deep-link / URL sync: open once per id; closing clears ?id= so this does not loop.
  useEffect(() => {
    const id = searchParams.get('id');
    if (!id) {
      deepLinkOpenedRef.current = null;
      return;
    }
    if (deepLinkOpenedRef.current === id) return;
    const num = Number(id);
    if (Number.isNaN(num)) return;
    deepLinkOpenedRef.current = id;
    void openCustomer(num);
  }, [searchParams]);

  // Save client profile changes
  const handleSaveClient = async (overrideVehicles?: ClientVehicle[], overrideAgreement?: boolean) => {
    if (!selectedCustomerId) return;
    setSaving(true);
    setError(null);
    setSuccessNotice(null);

    const vehiclesToSave = overrideVehicles !== undefined ? overrideVehicles : clientVehicles;
    const agreementToSave = overrideAgreement !== undefined ? overrideAgreement : editAgreementSigned;

    try {
      const res = await api<{ customer: CustomerRow }>(`/admin/customers/${selectedCustomerId}`, {
        method: 'PUT',
        auth: true,
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          email: editEmail,
          preferred_driver: editPreferredDriver || null,
          home_address: editHomeAddress,
          notes: editNotes,
          cash_venmo_approved: editCashApproved,
          agreement_signed: agreementToSave,
          client_vehicles: vehiclesToSave,
        }),
      });

      setSuccessNotice('Client profile saved successfully.');
      if (overrideAgreement !== undefined) {
        setEditAgreementSigned(overrideAgreement);
      }
      if (overrideVehicles !== undefined) {
        setClientVehicles(overrideVehicles);
      }

      // Update in table list
      setCustomers((prev) =>
        prev.map((c) => (c.id === selectedCustomerId ? { ...c, ...res.customer } : c))
      );
      setTimeout(() => setSuccessNotice(null), 3500);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to update client profile.');
    } finally {
      setSaving(false);
    }
  };

  // Client car operations
  const handleAddCar = () => {
    if (!newCarModel.trim()) return;
    const newCar: ClientVehicle = {
      id: `cv-${Date.now()}`,
      model: newCarModel.trim(),
      plate: newCarPlate.trim(),
      notes: newCarNotes.trim() || undefined,
    };
    const updated = [...clientVehicles, newCar];
    setClientVehicles(updated);
    setNewCarModel('');
    setNewCarPlate('');
    setNewCarNotes('');
    setIsAddingCar(false);
    handleSaveClient(updated);
  };

  const handleRemoveCar = (carId: string) => {
    const updated = clientVehicles.filter((c) => c.id !== carId);
    setClientVehicles(updated);
    handleSaveClient(updated);
  };

  const handleRecordAgreement = () => {
    const nextVal = !editAgreementSigned;
    setEditAgreementSigned(nextVal);
    handleSaveClient(clientVehicles, nextVal);
  };

  const handleResetCredentials = async () => {
    if (!selectedCustomerId || !confirm('Reset this client’s sign-in credentials? They will receive an email.')) return;
    setResettingCreds(true);
    setError(null);
    try {
      await api(`/admin/customers/${selectedCustomerId}/reset-credentials`, { method: 'POST', auth: true });
      setSuccessNotice('Credentials reset. Client was emailed a fresh sign-in code flow.');
      setTimeout(() => setSuccessNotice(null), 4000);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to reset credentials.');
    } finally {
      setResettingCreds(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) return;
    if (newPassword.trim().length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setResettingPassword(true);
    setError(null);
    setSuccessNotice(null);
    try {
      const res = await api<{ message?: string }>(`/admin/customers/${selectedCustomerId}/reset-password`, {
        method: 'POST',
        auth: true,
        body: JSON.stringify({ password: newPassword }),
      });
      setNewPassword('');
      setShowNewPassword(false);
      setSuccessNotice(res?.message || 'Client password has been reset. Active sessions were signed out.');
      setTimeout(() => setSuccessNotice(null), 4000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reset client password.');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim() || !newClientEmail.trim()) return;
    setSaving(true);
    try {
      const res = await api<{ customer: CustomerRow }>('/admin/customers', {
        method: 'POST',
        auth: true,
        body: { name: newClientName.trim(), email: newClientEmail.trim(), phone: newClientPhone.trim() || null },
      });
      setCreateOpen(false);
      setNewClientName('');
      setNewClientEmail('');
      setNewClientPhone('');
      await fetchCustomers(search);
      openCustomer(res.customer.id);
      setSuccessNotice('Client account created.');
      setTimeout(() => setSuccessNotice(null), 3500);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to create client.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto p-2">
      {/* Page Title & Context */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/20 mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            <span>Client Directory & VIP Profiles</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground font-serif">Clients</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Client directory, VIP chauffeur preferences, client-car registry, and payment authorization.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-lg text-xs font-semibold bg-gradient-to-r from-amber-600 to-amber-700 text-white shadow-sm hover:from-amber-500 hover:to-amber-600 transition flex items-center gap-1.5"
          >
            <span>+ Create client</span>
          </button>
        </div>

        {/* Global search */}
        <div className="w-full md:w-80 relative">
          <Search size={14} className="absolute left-3 top-2.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search name, phone, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-8 pl-9 pr-3 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Alert Notices */}
      {error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-xs hover:underline">Dismiss</button>
        </div>
      )}

      {successNotice && (
        <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 rounded text-xs flex items-center gap-2">
          <CheckCircle2 size={15} className="text-emerald-700 dark:text-emerald-400" />
          <span>{successNotice}</span>
        </div>
      )}

      <div className="rounded-lg border border-border bg-card overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 px-3">Client</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-2 text-center">Rides</th>
                  <th className="py-2.5 px-3 text-right">Lifetime</th>
                  <th className="py-2.5 px-3">Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading && customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                      Loading client accounts...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      No clients found matching &ldquo;{search}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => {
                    const isSelected = selectedCustomerId === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => openCustomer(c.id)}
                        className={`cursor-pointer transition hover:bg-muted/40 ${
                          isSelected ? 'bg-amber-500/10 border-l-4 border-amber-600 font-medium' : ''
                        }`}
                      >
                        {/* Client Column */}
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-foreground text-xs leading-tight">
                            {c.name}
                          </div>
                          {c.preferred_driver ? (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              Prefers {c.preferred_driver}
                            </div>
                          ) : (
                            <div className="text-[10px] text-muted-foreground/70 mt-0.5">
                              No driver preference
                            </div>
                          )}
                        </td>

                        {/* Phone Column */}
                        <td className="py-2.5 px-3 text-foreground font-mono text-[11px] whitespace-nowrap">
                          {c.phone || '—'}
                        </td>

                        {/* Rides Count */}
                        <td className="py-2.5 px-2 text-center text-foreground font-semibold">
                          {c.rides_count}
                        </td>

                        {/* Lifetime Spend */}
                        <td className="py-2.5 px-3 text-right font-medium text-foreground whitespace-nowrap">
                          ${Number(c.lifetime_spend || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>

                        {/* Payment Method Badge */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {c.cash_venmo_approved ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                              Cash/Venmo OK
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-[11px]">
                              Card
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
      </div>

      <RightDrawer
        open={selectedCustomerId !== null}
        onClose={closeCustomerDrawer}
        title={selectedDetail?.name ?? 'Client profile'}
        width={560}
      >
        {detailLoading ? (
          <div className="p-12 text-center text-muted-foreground">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            Loading client details...
          </div>
        ) : !selectedDetail ? (
          <div className="p-8 text-center text-muted-foreground text-xs">Unable to load client details.</div>
        ) : (
          <div className="space-y-6">
              <div className="space-y-4">
                {/* Row 1: Name, Phone, Email */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full h-8 px-2.5 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full h-8 px-2.5 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full h-8 px-2.5 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                    />
                  </div>
                </div>

                {/* Row 2: Preferred Driver */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Preferred Driver
                  </label>
                  <select
                    value={editPreferredDriver}
                    onChange={(e) => setEditPreferredDriver(e.target.value)}
                    className="w-full md:w-1/2 h-8 px-2.5 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                  >
                    <option value="">None</option>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Row 3: Home Address */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Home Address
                  </label>
                  <input
                    type="text"
                    value={editHomeAddress}
                    onChange={(e) => setEditHomeAddress(e.target.value)}
                    placeholder="e.g. 14 Riverside Dr, Rumson, NJ 07760"
                    className="w-full h-8 px-2.5 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </div>

                {/* Row 4: Notes */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="VIP passenger preferences, luggage needs, gate codes..."
                    className="w-full p-2 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </div>

                {/* Checkbox: Approved for cash or Venmo */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="cashApproval"
                    checked={editCashApproved}
                    onChange={(e) => setEditCashApproved(e.target.checked)}
                    className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <label htmlFor="cashApproval" className="text-xs text-foreground cursor-pointer select-none">
                    Approved for cash or Venmo (admin approval only)
                  </label>
                </div>

                {/* Action: Save Client */}
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveClient()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs shadow-xs transition disabled:opacity-50"
                  >
                    <Save size={13} />
                    <span>{saving ? 'Saving...' : 'Save client'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={resettingCreds}
                    onClick={handleResetCredentials}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-border text-xs font-medium hover:bg-muted disabled:opacity-50"
                  >
                    {resettingCreds ? 'Resetting…' : 'Reset sign-in credentials'}
                  </button>
                </div>

                {/* Direct Client Portal Password Reset */}
                <form onSubmit={handleResetPassword} className="mt-2 p-3.5 rounded-lg border border-border bg-card space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <KeyRound size={12} />
                      <span>Client Portal Password</span>
                    </label>
                    <span className="text-[10px] text-muted-foreground">Signs out active client sessions</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 8 characters)"
                        minLength={8}
                        autoComplete="new-password"
                        className="w-full h-8 pl-2.5 pr-8 rounded border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showNewPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={resettingPassword || newPassword.trim().length < 8}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded border border-border bg-background hover:bg-muted text-foreground font-medium text-xs transition disabled:opacity-50"
                    >
                      <KeyRound size={12} />
                      <span>{resettingPassword ? 'Resetting...' : 'Reset password'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* CLIENT CAR SERVICE Box (Screenshot 3 Middle Section) */}
              <div className={`p-4 rounded-lg border ${
                editAgreementSigned 
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20' 
                  : 'border-red-200 dark:border-red-950 bg-red-50/40 dark:bg-red-950/20'
              } space-y-3`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-foreground">
                    Client Car Service
                  </span>
                  {editAgreementSigned ? (
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 flex items-center gap-1">
                      <ShieldCheck size={13} />
                      Agreement signed
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-red-600 dark:text-red-400">
                      Agreement not signed
                    </span>
                  )}
                </div>

                {/* Stored Vehicles List */}
                <div className="space-y-2">
                  {clientVehicles.length === 0 ? (
                    <div className="text-xs text-muted-foreground italic py-1">
                      No client vehicles registered yet.
                    </div>
                  ) : (
                    clientVehicles.map((car) => (
                      <div key={car.id} className="bg-background/80 p-2.5 rounded border border-border flex items-start justify-between">
                        <div>
                          <div className="text-xs font-bold text-foreground">
                            {car.model} <span className="font-mono text-muted-foreground font-normal ml-1">({car.plate})</span>
                          </div>
                          {car.notes && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              {car.notes}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCar(car.id)}
                          className="text-[11px] text-red-500 hover:text-red-700 ml-3 transition"
                        >
                          Remove
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Car Form (collapsible) */}
                {isAddingCar && (
                  <div className="p-3 bg-background rounded border border-border space-y-2.5 mt-2 text-xs">
                    <div className="font-bold text-[11px]">Add Client Vehicle</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Year, Make, Model (e.g. 2023 Mercedes S 580)"
                        value={newCarModel}
                        onChange={(e) => setNewCarModel(e.target.value)}
                        className="h-7 px-2 rounded border border-border bg-background text-foreground text-xs"
                      />
                      <input
                        type="text"
                        placeholder="License Plate (e.g. NJ M41-HLE)"
                        value={newCarPlate}
                        onChange={(e) => setNewCarPlate(e.target.value)}
                        className="h-7 px-2 rounded border border-border bg-background text-foreground text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Fob / garage notes (e.g. Fob in lockbox code 1234)"
                      value={newCarNotes}
                      onChange={(e) => setNewCarNotes(e.target.value)}
                      className="w-full h-7 px-2 rounded border border-border bg-background text-foreground text-xs"
                    />
                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setIsAddingCar(false)}
                        className="px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleAddCar}
                        className="px-3 py-1 text-xs rounded bg-primary text-primary-foreground font-medium"
                      >
                        Save Car
                      </button>
                    </div>
                  </div>
                )}

                {/* Car Box Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!isAddingCar && (
                    <button
                      type="button"
                      onClick={() => setIsAddingCar(true)}
                      className="px-2.5 py-1 text-xs rounded border border-border bg-background hover:bg-muted text-foreground transition font-medium"
                    >
                      + Add a car
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRecordAgreement}
                    className="px-2.5 py-1 text-xs rounded border border-border bg-background hover:bg-muted text-foreground transition font-medium"
                  >
                    {editAgreementSigned ? 'Mark as unsigned' : 'Record signed agreement'}
                  </button>
                </div>

                {/* Explanatory text matching Screenshot 3 */}
                <p className="text-[10px] text-muted-foreground leading-relaxed pt-1">
                  The Client Service Agreement and the Driver/Client Responsibility Agreement go out by DocuSign. In the real build, the signed copy attaches here automatically.
                </p>
              </div>

              {/* RIDE HISTORY (Screenshot 3 Bottom Section) */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Ride History
                  </span>
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-muted text-[10px] font-bold text-foreground">
                    {selectedDetail.rides?.length || 0}
                  </span>
                </div>

                <div className="space-y-2">
                  {!selectedDetail.rides || selectedDetail.rides.length === 0 ? (
                    <div className="text-xs text-muted-foreground italic py-2">
                      No rides on file for this client.
                    </div>
                  ) : (
                    selectedDetail.rides.map((ride) => {
                      // Formatting ride label: "Mon, Nov 23 · Hourly · AR-1054"
                      const dateStr = ride.ride_date 
                        ? new Date(ride.ride_date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
                        : 'Scheduled';
                      const serviceStr = ride.service_type === 'hourly' 
                        ? 'Hourly' 
                        : ride.service_type === 'airport_transfer'
                        ? 'Airport transfer'
                        : 'Point to point';
                      
                      const fare = ride.fare_amount != null
                        ? (ride.fare_amount === 0 ? '$0' : `$${Number(ride.fare_amount).toFixed(2)}`)
                        : '—';

                      // Status pill color
                      const isCompleted = ride.status === 'completed';
                      const isNew = ride.status === 'pending' || ride.status === 'new';
                      const isOffered = ride.status === 'broadcast';

                      return (
                        <div
                          key={ride.id}
                          className="flex items-center justify-between p-2.5 rounded bg-muted/20 hover:bg-muted/40 transition border border-border/60 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {dateStr}
                            </span>
                            <span className="text-muted-foreground">·</span>
                            <span className="text-muted-foreground">
                              {serviceStr}
                            </span>
                            <span className="text-muted-foreground">·</span>
                            <Link href={`/rides?q=${encodeURIComponent(ride.reference)}`} className="font-mono text-primary hover:underline">
                              {ride.reference}
                            </Link>
                          </div>

                          <div className="flex items-center gap-3">
                            {isCompleted ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Completed
                              </span>
                            ) : isNew ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                New request
                              </span>
                            ) : isOffered ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                                Offered to preferred driver
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                                Driver assigned
                              </span>
                            )}

                            <span className="font-bold text-foreground min-w-[55px] text-right">
                              {fare}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
          </div>
        )}
      </RightDrawer>

      <RightDrawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create client account"
        width={480}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-3 py-1.5 rounded border border-border text-xs">
              Close
            </button>
            <button
              type="submit"
              form="create-client-form"
              disabled={saving}
              className="px-4 py-1.5 rounded bg-amber-600 text-white font-semibold text-xs disabled:opacity-50"
            >
              {saving ? 'Creating…' : 'Create'}
            </button>
          </div>
        }
      >
        <form id="create-client-form" onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
            <input
              className="w-full h-8 px-2.5 rounded border border-border bg-background"
              placeholder="Full name"
              required
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
            />
            <input
              className="w-full h-8 px-2.5 rounded border border-border bg-background"
              type="email"
              placeholder="Email"
              required
              value={newClientEmail}
              onChange={(e) => setNewClientEmail(e.target.value)}
            />
            <input
              className="w-full h-8 px-2.5 rounded border border-border bg-background"
              placeholder="Phone (optional)"
              value={newClientPhone}
              onChange={(e) => setNewClientPhone(e.target.value)}
            />
        </form>
      </RightDrawer>
    </div>
  );
}