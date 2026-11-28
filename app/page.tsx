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

type ImportRow = {
  room: string;
  name: string;
  phone: string;
  rent: string;
  paid: boolean;
};

export default function StayDeskOwnerPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Mobile / Email Auth State
  const [isSignUp, setIsSignUp] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Hostel Data State
  const [hostel, setHostel] = useState<Hostel | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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

  // Handwritten Register Scanner & Grid Importer
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([
    { room: '101', name: '', phone: '', rent: '6500', paid: false },
  ]);
  const [scanningPhoto, setScanningPhoto] = useState(false);
  const [importing, setImporting] = useState(false);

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

  // Converts 10-digit mobile number to synthetic email for zero-cost Supabase auth, or keeps email as-is
  function formatAuthEmail(input: string) {
    const trimmed = input.trim();
    if (trimmed.includes('@')) return trimmed;
    const digits = trimmed.replace(/\D/g, '');
    const tenDigits = digits.length > 10 ? digits.slice(-10) : digits;
    return `${tenDigits}@staydesk.app`;
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');

    const trimmed = loginIdentifier.trim();
    if (!trimmed.includes('@')) {
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length < 10) {
        setAuthError('Please enter a valid 10-digit mobile number.');
        return;
      }
    }

    setAuthSubmitting(true);
    const authEmail = formatAuthEmail(trimmed);

    const { error } = isSignUp
      ? await supabase.auth.signUp({ email: authEmail, password })
      : await supabase.auth.signInWithPassword({ email: authEmail, password });

    setAuthSubmitting(false);

    if (error) {
      setAuthError(error.message);
    } else if (!trimmed.includes('@')) {
      const digits = trimmed.replace(/\D/g, '');
      setNewOwnerPhone(digits.slice(-10));
    }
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
      supabase
        .from('tenants')
        .select('*')
        .eq('hostel_id', hostelData.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('tickets')
        .select('*')
        .eq('hostel_id', hostelData.id)
        .order('created_at', { ascending: false }),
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
      college_or_work: tenantCollege.trim() || 'Resident',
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

  async function handlePhotoScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanningPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        const res = await fetch('/api/scan-register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType: file.type }),
        });
        const data = await res.json();
        if (data.error) {
          alert(data.error);
        } else if (Array.isArray(data.rows) && data.rows.length > 0) {
          setImportRows(data.rows);
        } else {
          alert('Could not detect rows clearly. Try a brighter photo or enter rows below.');
        }
      } catch {
        alert('Photo scan failed. Check internet connection.');
      } finally {
        setScanningPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  }

  function updateImportRow(index: number, field: keyof ImportRow, value: string | boolean) {
    setImportRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    if (!hostel || !user) return;

    const validRows = importRows.filter((r) => r.room.trim() && r.name.trim());
    if (validRows.length === 0) {
      alert('Please enter at least one room number and student name.');
      return;
    }

    setImporting(true);
    const roomMap = new Map<string, string>();
    rooms.forEach((r) => roomMap.set(r.room_number.toLowerCase(), r.id));

    const uniqueNewRooms = new Map<string, { rent: number; count: number }>();
    for (const row of validRows) {
      const rNum = row.room.trim();
      const key = rNum.toLowerCase();
      if (!roomMap.has(key)) {
        const existing = uniqueNewRooms.get(rNum);
        const parsedRent = Number(row.rent.replace(/\D/g, '')) || 6500;
        uniqueNewRooms.set(rNum, {
          rent: parsedRent,
          count: (existing?.count || 0) + 1,
        });
      }
    }

    if (uniqueNewRooms.size > 0) {
      const roomsToInsert = Array.from(uniqueNewRooms.entries()).map(([rNum, info]) => ({
        hostel_id: hostel.id,
        room_number: rNum,
        floor: 'Main Floor',
        total_beds: Math.max(3, info.count),
        monthly_rent: info.rent,
        is_ac: false,
      }));

      const { data: createdRooms, error: roomErr } = await supabase
        .from('rooms')
        .insert(roomsToInsert)
        .select();

      if (roomErr) {
        setImporting(false);
        alert('Error creating rooms: ' + roomErr.message);
        return;
      }
      createdRooms?.forEach((r) => roomMap.set(r.room_number.toLowerCase(), r.id));
    }

    const tenantsToInsert = validRows.map((row) => ({
      hostel_id: hostel.id,
      room_id: roomMap.get(row.room.trim().toLowerCase()) || null,
      full_name: row.name.trim(),
      phone: row.phone.trim() || 'Not Provided',
      college_or_work: 'Register Book',
      rent_paid_this_month: row.paid,
    }));

    const { error: tenantErr } = await supabase.from('tenants').insert(tenantsToInsert);
    setImporting(false);

    if (tenantErr) {
      alert('Error importing residents: ' + tenantErr.message);
    } else {
      setShowImportModal(false);
      setImportRows([{ room: '101', name: '', phone: '', rent: '6500', paid: false }]);
      loadHostelAndData(user.id);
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
      `Hi ${tenant.full_name}, gentle reminder from ${hostel?.name}: your hostel rent of ${rentAmount} (Room ${
        room?.room_number || ''
      }) is pending for this month. Please pay via UPI/Cash at your earliest convenience. Thank you!`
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

  // 1. Loading Screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-400 flex items-center justify-center text-sm">
        Loading StayDesk...
      </div>
    );
  }

  // 2. Clean Mobile / Email Login Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0E1525] border border-slate-800/80 rounded-3xl p-7 shadow-2xl">
          <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              StayDesk • Free PG Manager
            </span>
          </div>

          <h1 className="text-2xl font-extrabold text-white mt-4 tracking-tight">
            {isSignUp ? 'Register Your Hostel' : 'Hostel Owner Sign In'}
          </h1>
          <p className="text-xs text-slate-400 mt-1.5 mb-6 leading-relaxed">
            Replace paper registers with instant room tracking, WhatsApp rent reminders, and QR resident complaints.
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Mobile Number (or Email)
              </label>
              <input
                type="text"
                placeholder="e.g., 9876543210"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                className="w-full bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                6-Digit PIN or Password
              </label>
              <input
                type="password"
                placeholder="Enter at least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
                required
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-emerald-500/10"
            >
              {authSubmitting
                ? 'Please wait...'
                : isSignUp
                ? 'Create Free Hostel Account'
                : 'Sign In to Dashboard'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800/80 text-center">
            <button
              onClick={() => {
                setIsSignUp(!isSignUp);
                setAuthError('');
              }}
              className="text-xs font-medium text-slate-400 hover:text-emerald-400 transition"
            >
              {isSignUp
                ? 'Already have an account? Sign In here'
                : 'New PG Owner? Create your free account →'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. First-Time Hostel Setup Screen
  if (!dataLoading && !hostel) {
    return (
      <div className="min-h-screen bg-[#070B14] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0E1525] border border-slate-800/80 rounded-3xl p-7 shadow-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Quick Setup • Takes 30 Seconds
          </span>
          <h1 className="text-2xl font-extrabold text-white mt-1.5">Setup Your Hostel / PG</h1>
          <p className="text-xs text-slate-400 mt-1 mb-6">
            We will automatically generate your digital register and printable resident QR poster.
          </p>

          <form onSubmit={handleCreateHostel} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Hostel / PG Name
              </label>
              <input
                type="text"
                placeholder="e.g., Sri Venkateshwara Luxury PG"
                value={newHostelName}
                onChange={(e) => setNewHostelName(e.target.value)}
                className="w-full bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Area / Locality
              </label>
              <input
                type="text"
                placeholder="e.g., Dilsukhnagar, Hyderabad"
                value={newHostelArea}
                onChange={(e) => setNewHostelArea(e.target.value)}
                className="w-full bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Owner WhatsApp Number
              </label>
              <input
                type="tel"
                placeholder="e.g., 9876543210"
                value={newOwnerPhone}
                onChange={(e) => setNewOwnerPhone(e.target.value)}
                className="w-full bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl text-sm transition"
            >
              Launch My Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Live Stats & Filtered Tenants
  const totalBeds = rooms.reduce((sum, r) => sum + r.total_beds, 0);
  const occupiedBeds = tenants.length;
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
  const paidCount = tenants.filter((t) => t.rent_paid_this_month).length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  const filteredTenants = tenants.filter((t) => {
    const q = searchQuery.toLowerCase();
    const room = rooms.find((r) => r.id === t.room_id);
    return (
      t.full_name.toLowerCase().includes(q) ||
      t.phone.includes(q) ||
      (room?.room_number || '').toLowerCase().includes(q)
    );
  });

  // 4. Main Owner Dashboard
  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-[#0E1525]/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-3.5">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              StayDesk • {hostel?.area}
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
              {hostel?.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/poster/${hostel?.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-sm"
            >
              🖨️ Print QR Poster
            </a>
            <button
              onClick={() => setShowImportModal(true)}
              className="bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 px-3 py-2 rounded-xl text-xs font-semibold transition"
            >
              📒 Import Register
            </button>
            <button
              onClick={copyStudentQRLink}
              className="bg-slate-800/90 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl text-xs font-medium transition"
            >
              {copiedLink ? '✓ Copied!' : 'Copy QR Link'}
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 px-3 py-2 rounded-xl text-xs transition"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="bg-[#0E1525] border border-slate-800/80 p-4 rounded-2xl">
            <p className="text-xs font-medium text-slate-400">Occupied Beds</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {occupiedBeds}{' '}
              <span className="text-sm font-normal text-slate-500">/ {totalBeds}</span>
            </p>
          </div>
          <div className="bg-[#0E1525] border border-slate-800/80 p-4 rounded-2xl">
            <p className="text-xs font-medium text-slate-400">Vacant Beds</p>
            <p className="text-2xl font-extrabold text-emerald-400 mt-1">{vacantBeds}</p>
          </div>
          <div className="bg-[#0E1525] border border-slate-800/80 p-4 rounded-2xl">
            <p className="text-xs font-medium text-slate-400">Rent Collected</p>
            <p className="text-2xl font-extrabold text-sky-400 mt-1">
              {paidCount}{' '}
              <span className="text-sm font-normal text-slate-500">/ {occupiedBeds}</span>
            </p>
          </div>
          <div className="bg-[#0E1525] border border-slate-800/80 p-4 rounded-2xl">
            <p className="text-xs font-medium text-slate-400">Open Issues</p>
            <p className="text-2xl font-extrabold text-amber-400 mt-1">{openTicketsCount}</p>
          </div>
        </div>

        {/* Rooms & Bed Availability */}
        <section className="bg-[#0E1525] border border-slate-800/80 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">Rooms & Bed Availability</h2>
              <p className="text-xs text-slate-400">Manage room capacities and monthly tariff</p>
            </div>
            <button
              onClick={() => setShowRoomForm(!showRoomForm)}
              className="text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3.5 py-2 rounded-xl transition"
            >
              {showRoomForm ? 'Cancel' : '+ Add Room'}
            </button>
          </div>

          {showRoomForm && (
            <form
              onSubmit={handleAddRoom}
              className="mb-4 p-4 bg-[#070B14] border border-slate-800 rounded-xl grid grid-cols-2 sm:grid-cols-5 gap-3"
            >
              <input
                type="text"
                placeholder="Room # (101)"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="bg-[#0E1525] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                required
              />
              <input
                type="text"
                placeholder="Floor (1st)"
                value={roomFloor}
                onChange={(e) => setRoomFloor(e.target.value)}
                className="bg-[#0E1525] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                max={12}
                placeholder="Beds"
                value={roomTotalBeds}
                onChange={(e) => setRoomTotalBeds(Number(e.target.value))}
                className="bg-[#0E1525] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                required
              />
              <input
                type="number"
                step={100}
                placeholder="Rent ₹"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Number(e.target.value))}
                className="bg-[#0E1525] border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                required
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 bg-emerald-500 text-slate-950 font-bold rounded-lg py-2 text-xs"
              >
                Save Room
              </button>
              <label className="col-span-2 flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={isAc}
                  onChange={(e) => setIsAc(e.target.checked)}
                />
                Air Conditioned (AC) Room
              </label>
            </form>
          )}

          {rooms.length === 0 ? (
            <div className="p-6 text-center bg-[#070B14] rounded-xl border border-dashed border-slate-800">
              <p className="text-xs text-slate-400">
                No rooms yet. Click <strong>+ Add Room</strong> or use{' '}
                <strong>📒 Import Register</strong> at the top to scan your handwritten book.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {rooms.map((room) => {
                const roomTenants = tenants.filter((t) => t.room_id === room.id).length;
                const free = Math.max(0, room.total_beds - roomTenants);
                return (
                  <div
                    key={room.id}
                    className="bg-[#070B14] border border-slate-800/90 p-3.5 rounded-xl flex justify-between items-center"
                  >
                    <div>
                      <p className="font-bold text-white text-sm">
                        Room {room.room_number}{' '}
                        <span className="text-[11px] font-normal text-slate-400">
                          • {room.is_ac ? 'AC' : 'Non-AC'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        ₹{room.monthly_rent}/mo • {roomTenants}/{room.total_beds} Beds
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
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
          <section className="bg-[#0E1525] border border-slate-800/80 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-white mb-3">+ Quick Check-In Resident</h2>
            <form onSubmit={handleAddTenant} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Resident Full Name"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                className="bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
                required
              />
              <input
                type="tel"
                placeholder="WhatsApp Number (10 digits)"
                value={tenantPhone}
                onChange={(e) => setTenantPhone(e.target.value)}
                className="bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
                required
              />
              <input
                type="text"
                placeholder="College / Coaching / Office"
                value={tenantCollege}
                onChange={(e) => setTenantCollege(e.target.value)}
                className="bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <select
                value={selectedRoomId}
                onChange={(e) => setSelectedRoomId(e.target.value)}
                className="bg-[#070B14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.room_number} (₹{r.monthly_rent}/mo)
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl text-sm transition"
              >
                Assign Bed & Save Resident
              </button>
            </form>
          </section>
        )}

        {/* Digital Register (Tenants & Rent) */}
        <section className="bg-[#0E1525] border border-slate-800/80 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-white">
                Digital Resident Register ({tenants.length})
              </h2>
              <p className="text-xs text-slate-400">
                Tap status to mark rent paid or send a 1-click WhatsApp reminder
              </p>
            </div>
            {tenants.length > 0 && (
              <input
                type="text"
                placeholder="Search name, room, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[#070B14] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            )}
          </div>

          {tenants.length === 0 ? (
            <p className="text-xs text-slate-400">
              No residents in your register yet. Add one above or click{' '}
              <strong>📒 Import Register</strong> to scan your handwritten notebook.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredTenants.map((tenant) => {
                const room = rooms.find((r) => r.id === tenant.room_id);
                return (
                  <div
                    key={tenant.id}
                    className="bg-[#070B14] border border-slate-800/90 p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-white text-sm">{tenant.full_name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Room {room?.room_number || 'N/A'} • {tenant.phone} •{' '}
                        {tenant.college_or_work}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!tenant.rent_paid_this_month && (
                        <button
                          onClick={() => sendWhatsAppReminder(tenant, room)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition"
                        >
                          WhatsApp Remind
                        </button>
                      )}
                      <button
                        onClick={() => toggleRentStatus(tenant)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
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
        <section className="bg-[#0E1525] border border-slate-800/80 rounded-2xl p-5">
          <h2 className="text-sm font-bold text-white mb-3">
            Resident QR Requests & Dinner Updates ({openTicketsCount} Open)
          </h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-slate-400">
              No student requests yet. Click <strong>🖨️ Print QR Poster</strong> at the top to print
              and stick your hostel QR poster!
            </p>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#070B14] border border-slate-800/90 p-3.5 rounded-xl flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-sky-500/15 text-sky-400">
                        {t.category}
                      </span>
                      <span className="text-xs font-medium text-slate-300">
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
                      className="text-xs bg-slate-800 hover:bg-emerald-600 hover:text-white text-slate-200 font-semibold px-3 py-1.5 rounded-lg shrink-0 transition"
                    >
                      Resolve
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-400 font-bold shrink-0">✓ Done</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Handwritten Register Scanner & Grid Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-2xl bg-[#0E1525] border border-slate-700 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  📒 Digitize Handwritten Register
                </h3>
                <p className="text-xs text-slate-400">
                  Snap a photo of the register book page or fill rows directly—rooms auto-create!
                </p>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-slate-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            {/* Camera / Photo Upload Banner */}
            <label className="mb-4 flex items-center justify-center gap-2.5 bg-emerald-500/15 hover:bg-emerald-500/25 border-2 border-dashed border-emerald-500/40 rounded-2xl py-3.5 px-4 cursor-pointer transition">
              <span className="text-lg">📷</span>
              <span className="text-xs sm:text-sm font-bold text-emerald-300">
                {scanningPhoto
                  ? 'Reading handwriting with AI... please wait...'
                  : 'Take Photo / Upload Handwritten Register Page'}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoScan}
                disabled={scanningPhoto}
                className="hidden"
              />
            </label>

            {/* Editable Table Grid */}
            <form onSubmit={handleBulkImport} className="flex-1 overflow-y-auto space-y-2 pr-1">
              <div className="grid grid-cols-12 gap-1.5 text-[11px] font-bold text-slate-400 px-1">
                <span className="col-span-2">Room</span>
                <span className="col-span-4">Student Name</span>
                <span className="col-span-3">Phone</span>
                <span className="col-span-2">Rent ₹</span>
                <span className="col-span-1 text-center">Paid</span>
              </div>

              {importRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    placeholder="101"
                    value={row.room}
                    onChange={(e) => updateImportRow(idx, 'room', e.target.value)}
                    className="col-span-2 bg-[#070B14] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={row.name}
                    onChange={(e) => updateImportRow(idx, 'name', e.target.value)}
                    className="col-span-4 bg-[#070B14] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                    required
                  />
                  <input
                    type="tel"
                    placeholder="10-digit #"
                    value={row.phone}
                    onChange={(e) => updateImportRow(idx, 'phone', e.target.value)}
                    className="col-span-3 bg-[#070B14] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="6500"
                    value={row.rent}
                    onChange={(e) => updateImportRow(idx, 'rent', e.target.value)}
                    className="col-span-2 bg-[#070B14] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                  />
                  <input
                    type="checkbox"
                    checked={row.paid}
                    onChange={(e) => updateImportRow(idx, 'paid', e.target.checked)}
                    className="col-span-1 h-4 w-4 accent-emerald-500 mx-auto"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setImportRows((prev) => [
                    ...prev,
                    {
                      room: prev[prev.length - 1]?.room || '101',
                      name: '',
                      phone: '',
                      rent: prev[prev.length - 1]?.rent || '6500',
                      paid: false,
                    },
                  ])
                }
                className="w-full py-2 rounded-xl border border-slate-800 bg-[#070B14] hover:bg-slate-900 text-xs font-semibold text-sky-400 transition"
              >
                + Add Another Student Row
              </button>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50"
                >
                  {importing ? 'Saving to Dashboard...' : `Save ${importRows.length} Residents`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}