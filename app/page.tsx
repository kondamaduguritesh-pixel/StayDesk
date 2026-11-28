'use client';

import { useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

type Hostel = {
  id: string;
  name: string;
  area: string;
  owner_phone: string;
};

type Room = {
  id: string;
  room_number: string;
  floor: string;
  total_beds: number;
  monthly_rent: number;
  is_ac: boolean;
};

type Tenant = {
  id: string;
  room_id: string | null;
  full_name: string;
  phone: string;
  college_or_work: string;
  rent_paid_this_month: boolean;
};

type Ticket = {
  id: string;
  room_number: string;
  tenant_name: string;
  category: string;
  description: string;
  status: string;
  created_at: string;
};

export default function StayDeskOwnerPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Auth Form State
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  // Hostel Data State
  const [hostel, setHostel] = useState<Hostel | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Onboarding Form (New Hostel)
  const [newHostelName, setNewHostelName] = useState('');
  const [newHostelArea, setNewHostelArea] = useState('Dilsukhnagar, Hyderabad');
  const [newOwnerPhone, setNewOwnerPhone] = useState('');

  // Add Room Form
  const [showRoomForm, setShowRoomForm] = useState(false);
  const [roomNumber, setRoomNumber] = useState('');
  const [roomFloor, setRoomFloor] = useState('1st Floor');
  const [roomTotalBeds, setRoomTotalBeds] = useState(3);
  const [monthlyRent, setMonthlyRent] = useState(6500);
  const [isAc, setIsAc] = useState(false);

  // Add Tenant Form
  const [tenantName, setTenantName] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [tenantCollege, setTenantCollege] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) loadHostelAndData(user.id);
    else {
      setHostel(null);
      setRooms([]);
      setTenants([]);
      setTickets([]);
    }
  }, [user]);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const { error } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) setAuthError(error.message);
  }

  async function loadHostelAndData(userId: string) {
    setDataLoading(true);
    const { data: hostelData } = await supabase
      .from('hostels')
      .select('*')
      .eq('owner_id', userId)
      .limit(1)
      .maybeSingle();

    if (!hostelData) {
      setHostel(null);
      setDataLoading(false);
      return;
    }

    setHostel(hostelData);

    const [roomsRes, tenantsRes, ticketsRes] = await Promise.all([
      supabase.from('rooms').select('*').eq('hostel_id', hostelData.id).order('room_number'),
      supabase.from('tenants').select('*').eq('hostel_id', hostelData.id).order('created_at', { ascending: false }),
      supabase.from('tickets').select('*').eq('hostel_id', hostelData.id).order('created_at', { ascending: false }),
    ]);

    if (roomsRes.data) {
      setRooms(roomsRes.data);
      if (roomsRes.data.length > 0 && !selectedRoomId) {
        setSelectedRoomId(roomsRes.data[0].id);
      }
    }
    if (tenantsRes.data) setTenants(tenantsRes.data);
    if (ticketsRes.data) setTickets(ticketsRes.data);
    setDataLoading(false);
  }

  async function handleCreateHostel(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !newHostelName.trim()) return;

    const { error } = await supabase.from('hostels').insert({
      owner_id: user.id,
      name: newHostelName.trim(),
      area: newHostelArea.trim(),
      owner_phone: newOwnerPhone.trim(),
    });

    if (!error) loadHostelAndData(user.id);
    else alert(error.message);
  }

  async function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!hostel || !user || !roomNumber.trim()) return;

    const { error } = await supabase.from('rooms').insert({
      hostel_id: hostel.id,
      room_number: roomNumber.trim(),
      floor: roomFloor.trim(),
      total_beds: Number(roomTotalBeds),
      monthly_rent: Number(monthlyRent),
      is_ac: isAc,
    });

    if (!error) {
      setRoomNumber('');
      setShowRoomForm(false);
      loadHostelAndData(user.id);
    } else {
      alert(error.message);
    }
  }

  async function handleAddTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!hostel || !user || !tenantName.trim() || !tenantPhone.trim() || !selectedRoomId) return;

    const { error } = await supabase.from('tenants').insert({
      hostel_id: hostel.id,
      room_id: selectedRoomId,
      full_name: tenantName.trim(),
      phone: tenantPhone.trim(),
      college_or_work: tenantCollege.trim() || 'Student',
      rent_paid_this_month: false,
    });

    if (!error) {
      setTenantName('');
      setTenantPhone('');
      setTenantCollege('');
      loadHostelAndData(user.id);
    } else {
      alert(error.message);
    }
  }

  async function toggleRentStatus(tenant: Tenant) {
    if (!user) return;
    const { error } = await supabase
      .from('tenants')
      .update({ rent_paid_this_month: !tenant.rent_paid_this_month })
      .eq('id', tenant.id);

    if (!error) loadHostelAndData(user.id);
  }

  async function resolveTicket(id: string) {
    if (!user) return;
    const { error } = await supabase
      .from('tickets')
      .update({ status: 'Resolved' })
      .eq('id', id);

    if (!error) loadHostelAndData(user.id);
  }

  function sendWhatsAppReminder(tenant: Tenant, room?: Room) {
    const cleanPhone = tenant.phone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const rentAmount = room ? `₹${room.monthly_rent}` : 'your monthly rent';
    const message = encodeURIComponent(
      `Hi ${tenant.full_name}, gentle reminder from ${hostel?.name}: your hostel rent of ${rentAmount} (Room ${room?.room_number || ''}) is pending for this month. Please pay via UPI/Cash at your earliest convenience. Thank you!`
    );
    window.open(`https://wa.me/${phoneWithCountry}?text=${message}`, '_blank');
  }

  function copyStudentQRLink() {
    if (!hostel) return;
    const url = `${window.location.origin}/report/${hostel.id}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  }

  // 1. Loading Auth
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">
        Loading StayDesk...
      </div>
    );
  }

  // 2. Login / Sign Up Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            StayDesk SaaS
          </span>
          <h1 className="text-2xl font-bold text-white mt-1">
            {isSignUp ? 'Create Owner Account' : 'Hostel Owner Login'}
          </h1>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Manage rooms, rent payments, and student complaints from one dashboard.
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-3.5">
            <input
              type="email"
              placeholder="Owner Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              required
            />
            <input
              type="password"
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              required
            />
            <button
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-lg text-sm transition"
            >
              {isSignUp ? 'Create Account' : 'Sign In to Dashboard'}
            </button>
          </form>

          <button
            onClick={() => {
              setIsSignUp(!isSignUp);
              setAuthError('');
            }}
            className="w-full text-center text-xs text-slate-400 hover:text-emerald-400 mt-4"
          >
            {isSignUp
              ? 'Already registered? Sign In here'
              : 'New hostel owner? Register your PG here'}
          </button>
        </div>
      </div>
    );
  }

  // 3. First-Time Hostel Setup Screen
  if (!dataLoading && !hostel) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Step 1 of 1 • Property Setup
          </span>
          <h1 className="text-xl font-bold text-white mt-1">Register Your Hostel / PG</h1>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Enter your hostel details to generate your live management dashboard and student QR link.
          </p>

          <form onSubmit={handleCreateHostel} className="space-y-3.5">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Hostel / PG Name</label>
              <input
                type="text"
                placeholder="e.g., Sri Venkateshwara Luxury PG"
                value={newHostelName}
                onChange={(e) => setNewHostelName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Area / Location</label>
              <input
                type="text"
                placeholder="e.g., Dilsukhnagar, Hyderabad"
                value={newHostelArea}
                onChange={(e) => setNewHostelArea(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Owner WhatsApp Number</label>
              <input
                type="tel"
                placeholder="e.g., 9876543210"
                value={newOwnerPhone}
                onChange={(e) => setNewOwnerPhone(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-lg text-sm transition"
            >
              Launch My Hostel Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Live Stats
  const totalBeds = rooms.reduce((sum, r) => sum + r.total_beds, 0);
  const occupiedBeds = tenants.length;
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
  const paidCount = tenants.filter((t) => t.rent_paid_this_month).length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  // 4. Main Owner Dashboard
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <header className="sticky top-0 z-10 bg-slate-900/90 backdrop-blur border-b border-slate-800 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              StayDesk • {hostel?.area}
            </span>
            <h1 className="text-lg font-bold text-white leading-tight">{hostel?.name}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={copyStudentQRLink}
              className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 px-3 py-1.5 rounded-lg text-xs font-semibold transition"
            >
              {copiedLink ? '✓ QR Link Copied!' : 'Copy Student QR Link'}
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg text-xs transition"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-6">
        {/* Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <p className="text-xs text-slate-400">Occupied Beds</p>
            <p className="text-2xl font-bold text-white mt-1">
              {occupiedBeds} <span className="text-sm font-normal text-slate-500">/ {totalBeds}</span>
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <p className="text-xs text-slate-400">Vacant Beds</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{vacantBeds}</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <p className="text-xs text-slate-400">Rent Paid</p>
            <p className="text-2xl font-bold text-sky-400 mt-1">
              {paidCount} <span className="text-sm font-normal text-slate-500">/ {occupiedBeds}</span>
            </p>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
            <p className="text-xs text-slate-400">Open Issues</p>
            <p className="text-2xl font-bold text-amber-400 mt-1">{openTicketsCount}</p>
          </div>
        </div>

        {/* Rooms & Add Room UI */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-200">Rooms & Bed Availability</h2>
            <button
              onClick={() => setShowRoomForm(!showRoomForm)}
              className="text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3 py-1.5 rounded-lg transition"
            >
              {showRoomForm ? 'Cancel' : '+ Add Room'}
            </button>
          </div>

          {showRoomForm && (
            <form
              onSubmit={handleAddRoom}
              className="mb-4 p-3.5 bg-slate-950 border border-slate-800 rounded-xl grid grid-cols-2 sm:grid-cols-5 gap-2.5"
            >
              <input
                type="text"
                placeholder="Room # (101)"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white"
                required
              />
              <input
                type="text"
                placeholder="Floor (1st)"
                value={roomFloor}
                onChange={(e) => setRoomFloor(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                max={10}
                placeholder="Beds"
                value={roomTotalBeds}
                onChange={(e) => setRoomTotalBeds(Number(e.target.value))}
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white"
                required
              />
              <input
                type="number"
                step={100}
                placeholder="Rent ₹"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Number(e.target.value))}
                className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white"
                required
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 bg-emerald-500 text-slate-950 font-semibold rounded-lg py-2 text-xs"
              >
                Save Room
              </button>
              <label className="col-span-2 flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={isAc}
                  onChange={(e) => setIsAc(e.target.checked)}
                />
                AC Room
              </label>
            </form>
          )}

          {rooms.length === 0 ? (
            <p className="text-xs text-slate-400">
              No rooms added yet. Click <strong>+ Add Room</strong> above to create your first room.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {rooms.map((room) => {
                const roomTenants = tenants.filter((t) => t.room_id === room.id).length;
                const free = Math.max(0, room.total_beds - roomTenants);
                return (
                  <div
                    key={room.id}
                    className="bg-slate-950 border border-slate-800/80 p-3 rounded-lg flex justify-between items-center"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        Room {room.room_number}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          ({room.is_ac ? 'AC' : 'Non-AC'})
                        </span>
                      </p>
                      <p className="text-xs text-slate-400">
                        ₹{room.monthly_rent}/mo • {room.floor}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        free > 0
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {free > 0 ? `${free} Free` : 'Full'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Check-In Tenant */}
        {rooms.length > 0 && (
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <h2 className="text-sm font-semibold text-slate-200 mb-3">+ Check-In New Student</h2>
            <form onSubmit={handleAddTenant} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Student Full Name"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                required
              />
              <input
                type="tel"
                placeholder="WhatsApp Number (10 digits)"
                value={tenantPhone}
                onChange={(e) => setTenantPhone(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                required
              />
              <input
                type="text"
                placeholder="College / Coaching (e.g., Vignan / GATE)"
                value={tenantCollege}
                onChange={(e) => setTenantCollege(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
              />
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.room_number} (₹{r.monthly_rent})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2 rounded-lg text-sm transition"
              >
                Assign Bed & Save Tenant
              </button>
            </form>
          </section>
        )}

        {/* Tenants & One-Tap WhatsApp Reminders */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Tenants & Monthly Rent ({tenants.length})
          </h2>
          {tenants.length === 0 ? (
            <p className="text-xs text-slate-400">No tenants checked in yet.</p>
          ) : (
            <div className="space-y-2.5">
              {tenants.map((tenant) => {
                const room = rooms.find((r) => r.id === tenant.room_id);
                return (
                  <div
                    key={tenant.id}
                    className="bg-slate-950 border border-slate-800/80 p-3 rounded-lg flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-white text-sm">{tenant.full_name}</p>
                      <p className="text-xs text-slate-400">
                        Room {room?.room_number || 'N/A'} • {tenant.phone} • {tenant.college_or_work}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!tenant.rent_paid_this_month && (
                        <button
                          onClick={() => sendWhatsAppReminder(tenant, room)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600/30 transition"
                        >
                          WhatsApp Remind
                        </button>
                      )}
                      <button
                        onClick={() => toggleRentStatus(tenant)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          tenant.rent_paid_this_month
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {tenant.rent_paid_this_month ? '✓ Paid' : 'Mark Paid'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Student Tickets Feed */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Student Complaints & Dinner Updates ({openTicketsCount} Open)
          </h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-400">
              No student requests yet. Click <strong>Copy Student QR Link</strong> at the top and open it in a new tab to test!
            </p>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-slate-950 border border-slate-800/80 p-3 rounded-lg flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-sky-400">
                        {t.category}
                      </span>
                      <span className="text-xs text-slate-400">
                        Room {t.room_number} • {t.tenant_name}
                      </span>
                    </div>
                    {t.description && (
                      <p className="text-sm text-slate-300 mt-1.5">{t.description}</p>
                    )}
                  </div>
                  {t.status === 'Open' ? (
                    <button
                      onClick={() => resolveTicket(t.id)}
                      className="text-xs bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-200 px-2.5 py-1.5 rounded-md shrink-0 transition"
                    >
                      Resolve
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-500 font-medium shrink-0">✓ Done</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}