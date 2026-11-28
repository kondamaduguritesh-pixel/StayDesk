'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { supabase } from '../../../lib/supabase';

function PosterContent() {
  const params = useParams();
  const hostelId = params.hostelId as string;

  const [hostelName, setHostelName] = useState('Hostel Resident Desk');
  const [hostelArea, setHostelArea] = useState('');
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && hostelId) {
      setQrUrl(`${window.location.origin}/report/${hostelId}`);
    }

    async function fetchHostel() {
      if (!hostelId) return;
      const { data } = await supabase
        .from('hostels')
        .select('name, area')
        .eq('id', hostelId)
        .single();
      if (data) {
        setHostelName(data.name);
        setHostelArea(data.area || '');
      }
    }
    fetchHostel();
  }, [hostelId]);

  return (
    <div className="min-h-screen bg-slate-900 py-8 px-4 flex flex-col items-center print:bg-white print:p-0">
      <div className="w-full max-w-[210mm] mb-6 flex items-center justify-between bg-slate-800 border border-slate-700 px-5 py-3.5 rounded-2xl print:hidden">
        <div>
          <p className="text-sm font-semibold text-white">A4 Printable Wall Poster</p>
          <p className="text-xs text-slate-400">
            Print or save as PDF, laminate, and stick near the entrance & dining hall.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-sm transition shadow-lg"
        >
          Print / Save PDF
        </button>
      </div>

      <div className="w-full max-w-[210mm] bg-white text-slate-900 rounded-3xl shadow-2xl border-4 border-slate-900 p-10 sm:p-14 flex flex-col items-center text-center print:shadow-none print:rounded-none print:border-2 print:min-h-[290mm] print:justify-between">
        <div>
          <span className="inline-block bg-emerald-100 text-emerald-800 font-extrabold text-xs uppercase tracking-widest px-4 py-1.5 rounded-full">
            StayDesk • Smart Resident Helpdesk
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-950 mt-4 tracking-tight">
            {hostelName}
          </h1>
          {hostelArea && (
            <p className="text-sm font-medium text-slate-500 mt-1">{hostelArea}</p>
          )}
        </div>

        <div className="my-8 p-6 bg-slate-50 border-4 border-dashed border-slate-900 rounded-3xl flex flex-col items-center">
          {qrUrl ? (
            <QRCodeSVG value={qrUrl} size={250} level="H" includeMargin={true} />
          ) : (
            <div className="w-[250px] h-[250px] flex items-center justify-center text-slate-400 text-sm">
              Generating QR...
            </div>
          )}
          <p className="mt-3 text-base font-extrabold text-slate-900 uppercase tracking-wide">
            Scan with Phone Camera or Google Lens
          </p>
          <p className="text-xs text-slate-500 mt-0.5">No App Download Required</p>
        </div>

        <div className="w-full max-w-lg bg-slate-100 rounded-2xl p-6 text-left space-y-3 border border-slate-200">
          <p className="text-sm font-extrabold text-slate-900 uppercase tracking-wider text-center mb-2">
            Scan This QR Code To:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-semibold text-slate-800">
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              📶 Report Wi-Fi / Internet Issues
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              🚿 Report Water / Plumbing / Geyser
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              🍽️ Inform Kitchen: Skipping Dinner
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-200">
              🏠 Inform Warden: Going Home
            </div>
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-slate-200 w-full flex items-center justify-between text-xs text-slate-500">
          <span>Instant Digital Ticket to Hostel Warden</span>
          <span className="font-bold text-slate-700">Powered by StayDesk</span>
        </div>
      </div>
    </div>
  );
}

export default function PrintablePosterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center">
          Preparing Poster...
        </div>
      }
    >
      <PosterContent />
    </Suspense>
  );
}