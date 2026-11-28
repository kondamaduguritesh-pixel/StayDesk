'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const SAMPLE_HOSTEL_ID = '11111111-1111-1111-1111-111111111111';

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

export default function StayDeskApp() {
  const [activeTab, setActiveTab] = useState<'owner' | 'student'>('owner');
  const [hostelName, setHostelName] = useState('StayDesk Hostel');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Tenant Form State
  const [tenantName, setTenantName] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [tenantCollege, setTenantCollege] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');

  // Student Ticket Form State
  const [ticketRoom, setTicketRoom] = useState('');
  const [ticketStudent, setTicketStudent] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Wi-Fi');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketSent, setTicketSent] = useState(false);

  async function loadAllData() {
    setLoading(true);
    const [hostelRes, roomsRes, tenantsRes, ticketsRes] = await Promise.all([
      supabase.from('hostels').select('name').eq('id', SAMPLE_HOSTEL_ID).single(),
      supabase.from('rooms').select('*').eq('hostel_id', SAMPLE_HOSTEL_ID).order('room_number'),
      supabase.from('tenants').select('*').eq('hostel_id', SAMPLE_HOSTEL_ID).order('created_at', { ascending: false }),
      supabase.from('tickets').select('*').eq('hostel_id', SAMPLE_HOSTEL_ID).order('created_at', { ascending: false }),
    ]);

    if (hostelRes.data) setHostelName(hostelRes.data.name);
    if (roomsRes.data) {
      setRooms(roomsRes.data);
      if (roomsRes.data.length > 0 && !selectedRoomId) {
        setSelectedRoomId(roomsRes.data[0].id);
      }
    }
    if (tenantsRes.data) setTenants(tenantsRes.data);
    if (ticketsRes.data) setTickets(ticketsRes.data);
    setLoading(false);
  }

  useEffect(() => {
    loadAllData();
  }, []);

  async function handleAddTenant(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantName.trim() || !tenantPhone.trim() || !selectedRoomId) return;

    const { error } = await supabase.from('tenants').insert({
      hostel_id: SAMPLE_HOSTEL_ID,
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
      loadAllData();
    } else {
      alert('Error adding tenant: ' + error.message);
    }
  }

  async function toggleRentStatus(tenant: Tenant) {
    const { error } = await supabase
      .from('tenants')
      .update({ rent_paid_this_month: !tenant.rent_paid_this_month })
      .eq('id', tenant.id);

    if (!error) loadAllData();
  }

  async function handleRaiseTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!ticketRoom.trim() || !ticketStudent.trim()) return;

    const { error } = await supabase.from('tickets').insert({
      hostel_id: SAMPLE_HOSTEL_ID,
      room_number: ticketRoom.trim(),
      tenant_name: ticketStudent.trim(),
      category: ticketCategory,
      description: ticketDesc.trim(),
    });

    if (!error) {
      setTicketRoom('');
      setTicketStudent('');
      setTicketDesc('');
      setTicketSent(true);
      setTimeout(() => setTicketSent(false), 3000);
      loadAllData();
    } else {
      alert('Error submitting ticket: ' + error.message);
    }
  }

  async function resolveTicket(id: string) {
    const { error } = await supabase
      .from('tickets')
      .update({ status: 'Resolved' })
      .eq('id', id);

    if (!error) loadAllData();
  }

  // Live Stats Calculations
  const totalBeds = rooms.reduce((sum, r) => sum + r.total_beds, 0);
  const occupiedBeds = tenants.length;
  const vacantBeds = Math.max(0, totalBeds - occupiedBeds);
  const paidCount = tenants.filter((t) => t.rent_paid_this_month).length;
  const openTicketsCount = tickets.filter((t) => t.status === 'Open').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Top Navbar */}
      <header className="sticky top-0 z-10 bg-slate-900/90 backdrop-blur border-b border-slate-800 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              StayDesk
            </span>
            <h1 className="text-lg font-bold text-white leading-tight">{hostelName}</h1>
          </div>

          {/* Role Switcher (Demo both portals easily) */}
          <div className="flex bg-slate-800 p-1 rounded-lg text-xs font-medium">
            <button
              onClick={() => setActiveTab('owner')}
              className={`px-3 py-1.5 rounded-md transition ${
                activeTab === 'owner'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Owner View
            </button>
            <button
              onClick={() => setActiveTab('student')}
              className={`px-3 py-1.5 rounded-md transition ${
                activeTab === 'student'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Student QR
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-6">
        {loading ? (
          <div className="text-center py-20 text-slate-400">Loading hostel data...</div>
        ) : activeTab === 'owner' ? (
          <>
            {/* Key Metrics Row */}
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

            {/* Rooms & Vacancy Overview */}
            <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-slate-200 mb-3">Rooms & Bed Availability</h2>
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
                        <p className="text-xs text-slate-400">₹{room.monthly_rent}/mo • {room.floor}</p>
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
            </section>

            {/* Quick Add Tenant Form */}
            <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-slate-200 mb-3">+ Check-In New Student</h2>
              <form onSubmit={handleAddTenant} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Student Full Name"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
                <input
                  type="tel"
                  placeholder="Phone Number (WhatsApp)"
                  value={tenantPhone}
                  onChange={(e) => setTenantPhone(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
                <input
                  type="text"
                  placeholder="College / Coaching (e.g., Vignan / GATE)"
                  value={tenantCollege}
                  onChange={(e) => setTenantCollege(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <select
                  value={selectedRoomId}
                  onChange={(e) => setSelectedRoomId(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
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

            {/* Tenant Rent Tracker */}
            <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-slate-200 mb-3">
                Tenants & Monthly Rent Status ({tenants.length})
              </h2>
              {tenants.length === 0 ? (
                <p className="text-xs text-slate-400">No tenants added yet. Add one above to test.</p>
              ) : (
                <div className="space-y-2.5">
                  {tenants.map((tenant) => {
                    const room = rooms.find((r) => r.id === tenant.room_id);
                    return (
                      <div
                        key={tenant.id}
                        className="bg-slate-950 border border-slate-800/80 p-3 rounded-lg flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-medium text-white text-sm">{tenant.full_name}</p>
                          <p className="text-xs text-slate-400">
                            Room {room?.room_number || 'N/A'} • {tenant.phone} • {tenant.college_or_work}
                          </p>
                        </div>
                        <button
                          onClick={() => toggleRentStatus(tenant)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition ${
                            tenant.rent_paid_this_month
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          {tenant.rent_paid_this_month ? '✓ Paid' : 'Mark Paid'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Student Issues & Food Skip Feed */}
            <section className="bg-slate-900 border border-slate-800 rounded-xl p-4">
              <h2 className="text-sm font-semibold text-slate-200 mb-3">
                Student Complaints & Dinner Updates ({openTicketsCount} Open)
              </h2>
              {tickets.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No requests yet. Switch to &quot;Student QR&quot; at the top to test submitting one.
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
          </>
        ) : (
          /* Student QR Portal View */
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-md mx-auto">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              Resident Quick Desk
            </span>
            <h2 className="text-lg font-bold text-white mt-1">Report Issue or Skip Meal</h2>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              No login needed. Sent directly to the hostel warden dashboard.
            </p>

            {ticketSent && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium">
                ✓ Request sent to the warden!
              </div>
            )}

            <form onSubmit={handleRaiseTicket} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Room Number</label>
                <input
                  type="text"
                  placeholder="e.g., 101"
                  value={ticketRoom}
                  onChange={(e) => setTicketRoom(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Your Name</label>
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={ticketStudent}
                  onChange={(e) => setTicketStudent(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Request Type</label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Wi-Fi">Wi-Fi Not Working</option>
                  <option value="Plumbing / Water">Plumbing / Water Issue</option>
                  <option value="Electrical / Geyser">Electrical / Geyser Issue</option>
                  <option value="Skipping Dinner">Skipping Dinner Tonight</option>
                  <option value="Going Home (Weekend)">Going Home for Weekend</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Extra Details (Optional)</label>
                <textarea
                  rows={3}
                  placeholder="Describe the issue briefly..."
                  value={ticketDesc}
                  onChange={(e) => setTicketDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-lg text-sm transition"
              >
                Send to Hostel Warden
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}