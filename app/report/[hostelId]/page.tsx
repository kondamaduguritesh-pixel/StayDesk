'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '../../../lib/supabase';

function StudentQRForm() {
  const params = useParams();
  const hostelId = params.hostelId as string;

  const [hostelName, setHostelName] = useState('Loading Hostel...');
  const [roomNumber, setRoomNumber] = useState('');
  const [studentName, setStudentName] = useState('');
  const [category, setCategory] = useState('Wi-Fi');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchHostel() {
      if (!hostelId) return;
      const { data } = await supabase
        .from('hostels')
        .select('name')
        .eq('id', hostelId)
        .single();
      if (data) setHostelName(data.name);
      else setHostelName('Hostel Desk');
    }
    fetchHostel();
  }, [hostelId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!roomNumber.trim() || !studentName.trim() || !hostelId) return;

    setSubmitting(true);
    const { error } = await supabase.from('tickets').insert({
      hostel_id: hostelId,
      room_number: roomNumber.trim(),
      tenant_name: studentName.trim(),
      category,
      description: description.trim(),
    });
    setSubmitting(false);

    if (!error) {
      setRoomNumber('');
      setStudentName('');
      setDescription('');
      setSubmitted(true);
    } else {
      alert('Could not submit request: ' + error.message);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
          StayDesk • Resident Portal
        </span>
        <h1 className="text-xl font-bold text-white mt-1">{hostelName}</h1>
        <p className="text-xs text-slate-400 mt-1 mb-5">
          Report a room issue or inform the kitchen if you are skipping dinner.
        </p>

        {submitted ? (
          <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-5 text-center space-y-3">
            <p className="text-emerald-300 font-semibold text-sm">
              ✓ Sent directly to the hostel warden!
            </p>
            <button
              onClick={() => setSubmitted(false)}
              className="text-xs bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg"
            >
              Submit Another Request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Room Number</label>
              <input
                type="text"
                placeholder="e.g., 101"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Your Name</label>
              <input
                type="text"
                placeholder="Enter your full name"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Request Type</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Wi-Fi">Wi-Fi Not Working</option>
                <option value="Plumbing / Water">Plumbing / Water Issue</option>
                <option value="Electrical / Geyser">Electrical / Geyser Issue</option>
                <option value="Skipping Dinner">Skipping Dinner Tonight</option>
                <option value="Going Home (Weekend)">Going Home for Weekend</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Details (Optional)</label>
              <textarea
                rows={3}
                placeholder="Add any extra details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 rounded-lg text-sm transition"
            >
              {submitting ? 'Sending...' : 'Send to Hostel Warden'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function StudentQRPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">
          Loading Resident Portal...
        </div>
      }
    >
      <StudentQRForm />
    </Suspense>
  );
}