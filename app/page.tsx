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

type ActiveTab = 'overview' | 'rooms' | 'residents' | 'tickets';

export default function StayDeskOwnerPortal() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Mobile / Email Auth State
  const [isSignUp, setIsSignUp] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [rentFilter, setRentFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [showCheckInModal, setShowCheckInModal] = useState(false);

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
      setShowCheckInModal(false);
      loadHostelAndData(user.id);
    } else {
      alert(error.message);
    }
  }

  async function handleCheckoutTenant(tenant: Tenant, room?: Room) {
    if (!user) return;
    const roomLabel = room ? `Room ${room.room_number}` : 'their room';
    const confirmed = window.confirm(
      `Check out ${tenant.full_name} from ${roomLabel}?\n\nThis will vacate their bed and remove them from the active resident register.`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('tenants')
      .delete()
      .eq('id', tenant.id);

    if (!error) {
      loadHostelAndData(user.id);
    } else {
      alert('Failed to check out resident: ' + error.message);
    }
  }

  async function handlePhotoScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanningPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const maxDim = 1200;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);

          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          const base64 = compressedDataUrl.split(',')[1];

          const res = await fetch('/api/scan-register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageBase64: base64, mimeType: 'image/jpeg' }),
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
          e.target.value = '';
        }
      };
      img.src = reader.result as string;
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

  async function resetMonthlyRent() {
    if (!hostel || !user || tenants.length === 0) return;

    const confirmed = window.confirm(
      `Start a new rent cycle for ${hostel.name}?\n\nThis will reset all ${tenants.length} residents from "Paid" to "Pending" for the new month.`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('tenants')
      .update({ rent_paid_this_month: false })
      .eq('hostel_id', hostel.id);

    if (!error) {
      loadHostelAndData(user.id);
    } else {
      alert('Failed to reset rent status: ' + error.message);
    }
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

  function getInitials(name: string) {
    return name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  // 1. Loading Screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#060911] text-slate-400 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-sm animate-pulse">
          S
        </div>
        <p className="text-xs tracking-wide">Loading StayDesk...</p>
      </div>
    );
  }

  // 2. Clean Mobile / Email Login Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-[#060911] text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md bg-[#0C1220]/95 backdrop-blur-xl border border-slate-800/90 rounded-3xl p-8 shadow-2xl relative z-10">
          <div className="flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 font-black text-lg shadow-lg shadow-emerald-500/20">
              S
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-white block leading-none">
                StayDesk
              </span>
              <span className="text-[11px] text-emerald-400 font-medium">
                Smart PG & Hostel OS
              </span>
            </div>
          </div>

          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            {isSignUp ? 'Create Hostel Account' : 'Welcome Back'}
          </h1>
          <p className="text-xs text-slate-400 mt-1.5 mb-6 leading-relaxed">
            {isSignUp
              ? 'Digitize rooms, rent collection, and resident requests in 2 minutes—100% free.'
              : 'Sign in with your 10-digit mobile number or registered email.'}
          </p>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Mobile Number or Email
              </label>
              <input
                type="text"
                placeholder="e.g., 9876543210"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                className="w-full bg-[#060911] border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                6-Digit PIN or Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#060911] border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition"
                required
              />
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-emerald-500/20"
            >
              {authSubmitting
                ? 'Signing in...'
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
                ? 'Already registered? Sign In here'
                : 'New PG Owner? Create free account →'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. First-Time Hostel Setup Screen
  if (!dataLoading && !hostel) {
    return (
      <div className="min-h-screen bg-[#060911] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#0C1220] border border-slate-800/90 rounded-3xl p-8 shadow-2xl">
          <span className="inline-block bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full">
            Step 1 of 1 • Quick Setup
          </span>
          <h1 className="text-2xl font-extrabold text-white mt-3">Setup Your Hostel / PG</h1>
          <p className="text-xs text-slate-400 mt-1 mb-6">
            We will generate your digital register and printable resident QR poster automatically.
          </p>

          <form onSubmit={handleCreateHostel} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Hostel / PG Name
              </label>
              <input
                type="text"
                placeholder="e.g., Sri Venkateshwara Luxury PG"
                value={newHostelName}
                onChange={(e) => setNewHostelName(e.target.value)}
                className="w-full bg-[#060911] border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Area / Locality
              </label>
              <input
                type="text"
                placeholder="e.g., Dilsukhnagar, Hyderabad"
                value={newHostelArea}
                onChange={(e) => setNewHostelArea(e.target.value)}
                className="w-full bg-[#060911] border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Owner WhatsApp Number
              </label>
              <input
                type="tel"
                placeholder="e.g., 9876543210"
                value={newOwnerPhone}
                onChange={(e) => setNewOwnerPhone(e.target.value)}
                className="w-full bg-[#060911] border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl text-sm transition shadow-lg shadow-emerald-500/20"
            >
              Launch My Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Computed Stats & Metrics
  const totalBeds = rooms.reduce((sum, r) => sum + r.total_beds, 0);
  const occupiedBeds = tenants.length;
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
  const paidCount = tenants.filter((t) => t.rent_paid_this_month).length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;
  const rentPct = occupiedBeds > 0 ? Math.round((paidCount / occupiedBeds) * 100) : 0;

  const expectedMonthlyRevenue = tenants.reduce((sum, t) => {
    const r = rooms.find((rm) => rm.id === t.room_id);
    return sum + (r?.monthly_rent || 0);
  }, 0);

  const collectedRevenue = tenants
    .filter((t) => t.rent_paid_this_month)
    .reduce((sum, t) => {
      const r = rooms.find((rm) => rm.id === t.room_id);
      return sum + (r?.monthly_rent || 0);
    }, 0);

  const filteredTenants = tenants.filter((t) => {
    if (rentFilter === 'paid' && !t.rent_paid_this_month) return false;
    if (rentFilter === 'pending' && t.rent_paid_this_month) return false;

    const q = searchQuery.toLowerCase();
    const room = rooms.find((r) => r.id === t.room_id);
    return (
      t.full_name.toLowerCase().includes(q) ||
      t.phone.includes(q) ||
      (room?.room_number || '').toLowerCase().includes(q)
    );
  });

  // 4. Main SaaS Dashboard
  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 pb-24">
      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 bg-[#0A0F1C]/90 backdrop-blur-xl border-b border-slate-800/80">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-slate-950 font-black text-base shadow-md shadow-emerald-500/15 shrink-0">
              {hostel?.name?.charAt(0)?.toUpperCase() || 'S'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                  {hostel?.name}
                </h1>
                <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-400">{hostel?.area}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {rooms.length > 0 && (
              <button
                onClick={() => setShowCheckInModal(true)}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-md shadow-emerald-500/15"
              >
                + Check-In
              </button>
            )}
            <a
              href={`/poster/${hostel?.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-white px-3 py-2 rounded-xl text-xs font-semibold transition"
            >
              🖨️ QR Poster
            </a>
            <button
              onClick={() => setShowImportModal(true)}
              className="bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 px-3 py-2 rounded-xl text-xs font-semibold transition"
            >
              📒 Import Book
            </button>
            <button
              onClick={copyStudentQRLink}
              className="hidden sm:inline-flex bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 px-3 py-2 rounded-xl text-xs font-medium transition"
            >
              {copiedLink ? '✓ Copied' : 'Copy QR Link'}
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              className="bg-slate-900/70 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30 border border-slate-800 text-slate-400 px-3 py-2 rounded-xl text-xs transition"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Clean Section Navigation Tabs */}
        <div className="max-w-5xl mx-auto px-4 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'rooms', label: `Rooms (${rooms.length})` },
            { id: 'residents', label: `Residents (${tenants.length})` },
            { id: 'tickets', label: `QR Helpdesk`, badge: openTicketsCount },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 ${
                  isActive
                    ? 'border-emerald-400 text-emerald-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {/* KPI Summary Cards */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-[#0C1220] border border-slate-800/90 p-4 rounded-2xl">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-400">Occupancy</p>
                <span className="text-[11px] font-bold text-emerald-400">{occupancyPct}%</span>
              </div>
              <p className="text-2xl font-extrabold text-white mt-1">
                {occupiedBeds}{' '}
                <span className="text-sm font-normal text-slate-500">/ {totalBeds} beds</span>
              </p>
              <div className="w-full h-1.5 bg-slate-800/90 rounded-full mt-3 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>
            </div>

            <div className="bg-[#0C1220] border border-slate-800/90 p-4 rounded-2xl">
              <p className="text-xs font-medium text-slate-400">Vacant Beds</p>
              <p className="text-2xl font-extrabold text-emerald-400 mt-1">{vacantBeds}</p>
              <p className="text-[11px] text-slate-500 mt-2.5">
                {vacantBeds > 0 ? 'Available for check-in' : '100% Full House'}
              </p>
            </div>

            <div className="bg-[#0C1220] border border-slate-800/90 p-4 rounded-2xl">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-400">Rent Collected</p>
                <span className="text-[11px] font-bold text-sky-400">{rentPct}%</span>
              </div>
              <p className="text-2xl font-extrabold text-sky-400 mt-1">
                ₹{collectedRevenue.toLocaleString('en-IN')}
              </p>
              <div className="w-full h-1.5 bg-slate-800/90 rounded-full mt-3 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 rounded-full transition-all duration-500"
                  style={{ width: `${rentPct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                of ₹{expectedMonthlyRevenue.toLocaleString('en-IN')} expected ({paidCount}/{occupiedBeds} paid)
              </p>
            </div>

            <div className="bg-[#0C1220] border border-slate-800/90 p-4 rounded-2xl">
              <p className="text-xs font-medium text-slate-400">Open QR Issues</p>
              <p className="text-2xl font-extrabold text-amber-400 mt-1">{openTicketsCount}</p>
              <p className="text-[11px] text-slate-500 mt-2.5">
                {openTicketsCount === 0 ? 'All issues resolved' : 'Needs warden attention'}
              </p>
            </div>
          </div>
        )}

        {/* ROOMS & BED AVAILABILITY SECTION */}
        {(activeTab === 'overview' || activeTab === 'rooms') && (
          <section className="bg-[#0C1220] border border-slate-800/90 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-white">Rooms & Bed Availability</h2>
                <p className="text-xs text-slate-400">
                  Live bed occupancy and monthly tariff per room
                </p>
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
                className="mb-5 p-4 bg-[#060911] border border-slate-800 rounded-2xl grid grid-cols-2 sm:grid-cols-5 gap-3"
              >
                <input
                  type="text"
                  placeholder="Room # (101)"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className="bg-[#0C1220] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  required
                />
                <input
                  type="text"
                  placeholder="Floor (1st)"
                  value={roomFloor}
                  onChange={(e) => setRoomFloor(e.target.value)}
                  className="bg-[#0C1220] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  placeholder="Total Beds"
                  value={roomTotalBeds}
                  onChange={(e) => setRoomTotalBeds(Number(e.target.value))}
                  className="bg-[#0C1220] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  required
                />
                <input
                  type="number"
                  step={100}
                  placeholder="Rent ₹"
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(Number(e.target.value))}
                  className="bg-[#0C1220] border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  required
                />
                <button
                  type="submit"
                  className="col-span-2 sm:col-span-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl py-2.5 text-xs transition"
                >
                  Save Room
                </button>
                <label className="col-span-2 flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAc}
                    onChange={(e) => setIsAc(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Air Conditioned (AC) Room
                </label>
              </form>
            )}

            {rooms.length === 0 ? (
              <div className="p-8 text-center bg-[#060911] rounded-2xl border border-dashed border-slate-800">
                <p className="text-sm font-semibold text-slate-300">No rooms added yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Click <strong>+ Add Room</strong> above or tap <strong>📒 Import Book</strong> to digitize your register.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {rooms.map((room) => {
                  const roomTenants = tenants.filter((t) => t.room_id === room.id).length;
                  const free = Math.max(0, room.total_beds - roomTenants);
                  const fillPct =
                    room.total_beds > 0
                      ? Math.min(100, Math.round((roomTenants / room.total_beds) * 100))
                      : 0;

                  return (
                    <div
                      key={room.id}
                      className="bg-[#060911] border border-slate-800/90 hover:border-slate-700 p-4 rounded-2xl transition"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-extrabold text-white text-base">
                              Room {room.room_number}
                            </p>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                              {room.is_ac ? 'AC' : 'Non-AC'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            ₹{room.monthly_rent.toLocaleString('en-IN')}/mo • {room.floor}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                            free > 0
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                              : 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                          }`}
                        >
                          {free > 0 ? `${free} Free` : 'Full'}
                        </span>
                      </div>

                      <div className="mt-3.5">
                        <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                          <span>Occupancy</span>
                          <span className="font-semibold text-slate-200">
                            {roomTenants} / {room.total_beds} Beds
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              free > 0 ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* DIGITAL RESIDENT REGISTER SECTION */}
        {(activeTab === 'overview' || activeTab === 'residents') && (
          <section className="bg-[#0C1220] border border-slate-800/90 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Resident Register ({filteredTenants.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Track monthly rent status, send WhatsApp reminders, or check out residents
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {tenants.length > 0 && paidCount > 0 && (
                  <button
                    onClick={resetMonthlyRent}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition"
                  >
                    ↻ Start New Month
                  </button>
                )}

                {/* Paid / Pending Filter Pills */}
                <div className="flex bg-[#060911] p-1 rounded-xl border border-slate-800">
                  {(['all', 'pending', 'paid'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setRentFilter(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition ${
                        rentFilter === f
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  placeholder="Search name, room, phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-[#060911] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {tenants.length === 0 ? (
              <div className="p-8 text-center bg-[#060911] rounded-2xl border border-dashed border-slate-800">
                <p className="text-sm font-semibold text-slate-300">No residents checked in yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Tap <strong>+ Check-In</strong> in the top bar or <strong>📒 Import Book</strong> to add students.
                </p>
              </div>
            ) : filteredTenants.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No residents match your current filter.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredTenants.map((tenant) => {
                  const room = rooms.find((r) => r.id === tenant.room_id);
                  return (
                    <div
                      key={tenant.id}
                      className="bg-[#060911] border border-slate-800/90 hover:border-slate-700 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-emerald-400 shrink-0">
                          {getInitials(tenant.full_name)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-white text-sm">{tenant.full_name}</p>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300">
                              Room {room?.room_number || 'N/A'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {tenant.phone} • {tenant.college_or_work}
                            {room ? ` • ₹${room.monthly_rent.toLocaleString('en-IN')}/mo` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!tenant.rent_paid_this_month && (
                          <button
                            onClick={() => sendWhatsAppReminder(tenant, room)}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 transition"
                          >
                            WhatsApp Remind
                          </button>
                        )}
                        <button
                          onClick={() => toggleRentStatus(tenant)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                            tenant.rent_paid_this_month
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                          }`}
                        >
                          {tenant.rent_paid_this_month ? '✓ Paid' : 'Mark Paid'}
                        </button>
                        <button
                          onClick={() => handleCheckoutTenant(tenant, room)}
                          title="Vacate room & check out resident"
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/30 transition"
                        >
                          Checkout
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* QR HELPDESK & DINNER UPDATES SECTION */}
        {(activeTab === 'overview' || activeTab === 'tickets') && (
          <section className="bg-[#0C1220] border border-slate-800/90 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-sm font-bold text-white">
                  QR Helpdesk & Dinner Updates ({openTicketsCount} Open)
                </h2>
                <p className="text-xs text-slate-400">
                  Live issues and meal skips submitted from the wall QR code
                </p>
              </div>
              <a
                href={`/poster/${hostel?.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                Open QR Poster →
              </a>
            </div>

            {tickets.length === 0 ? (
              <div className="p-6 text-center bg-[#060911] rounded-2xl border border-dashed border-slate-800">
                <p className="text-xs text-slate-400">
                  No student requests yet. Print your <strong>QR Poster</strong> and stick it near the dining hall!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="bg-[#060911] border border-slate-800/90 p-3.5 rounded-2xl flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/25">
                          {t.category}
                        </span>
                        <span className="text-xs font-semibold text-slate-300">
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
                        className="text-xs bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-slate-200 font-bold px-3.5 py-1.5 rounded-xl shrink-0 transition"
                      >
                        Mark Done
                      </button>
                    ) : (
                      <span className="text-xs text-emerald-400 font-bold shrink-0 px-2 py-1">
                        ✓ Resolved
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Check-In Resident Modal */}
      {showCheckInModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0C1220] border border-slate-700 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">+ Check-In New Resident</h3>
                <p className="text-xs text-slate-400">Assign a bed and add to your digital register</p>
              </div>
              <button
                onClick={() => setShowCheckInModal(false)}
                className="text-slate-400 hover:text-white text-sm px-2 py-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddTenant} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Resident Full Name
                </label>
                <input
                  type="text"
                  placeholder="e.g., Sneha Reddy"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  className="w-full bg-[#060911] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  WhatsApp Mobile Number
                </label>
                <input
                  type="tel"
                  placeholder="10-digit number"
                  value={tenantPhone}
                  onChange={(e) => setTenantPhone(e.target.value)}
                  className="w-full bg-[#060911] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  College / Coaching / Office
                </label>
                <input
                  type="text"
                  placeholder="e.g., Vignan / GATE / IT"
                  value={tenantCollege}
                  onChange={(e) => setTenantCollege(e.target.value)}
                  className="w-full bg-[#060911] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Assign Room
                </label>
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="w-full bg-[#060911] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.room_number} (₹{r.monthly_rent}/mo)
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCheckInModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                >
                  Assign Bed & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Handwritten Register Scanner & Grid Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="w-full max-w-2xl bg-[#0C1220] border border-slate-700 rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col">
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
                    className="col-span-2 bg-[#060911] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={row.name}
                    onChange={(e) => updateImportRow(idx, 'name', e.target.value)}
                    className="col-span-4 bg-[#060911] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                    required
                  />
                  <input
                    type="tel"
                    placeholder="10-digit #"
                    value={row.phone}
                    onChange={(e) => updateImportRow(idx, 'phone', e.target.value)}
                    className="col-span-3 bg-[#060911] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="6500"
                    value={row.rent}
                    onChange={(e) => updateImportRow(idx, 'rent', e.target.value)}
                    className="col-span-2 bg-[#060911] border border-slate-800 rounded-lg px-2 py-2 text-xs text-white"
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
                className="w-full py-2 rounded-xl border border-slate-800 bg-[#060911] hover:bg-slate-900 text-xs font-semibold text-sky-400 transition"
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