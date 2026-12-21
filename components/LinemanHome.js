'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { ACT, fmt } from '@/lib/checklist';

export function LinemanHome() {
  const { user, profile } = useAuth();
  const [k, setK] = useState({ total: 0, pending: 0, confirm: 0, action: 0 });
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [fn, setFn] = useState({});

  const load = useCallback(async () => {
    if (!user) return;
    const head = { count: 'exact', head: true };
    const [tot, pend, conf, ret, req, a, pr, f] = await Promise.all([
      supabase.from('permits').select('id', head),
      supabase.from('permits').select('id', head).eq('status', 'verify'),
      supabase.from('permit_crew').select('permit_id,permits!inner(status)').eq('lineman_id', user.id).is('safe_confirmed_at', null).eq('permits.status', 'done'),
      supabase.from('audit_log').select('details').eq('action', 'permit_returned'),
      supabase.from('permits').select('id').eq('status', 'requested'),
      supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(8),
      supabase.from('profiles').select('id,full_name'), supabase.from('feeders').select('id,name'),
    ]);
    const returned = new Set((ret.data ?? []).map((r) => r.details?.permit));
    setK({ total: tot.count ?? 0, pending: pend.count ?? 0, confirm: (conf.data ?? []).length, action: (req.data ?? []).filter((x) => returned.has(x.id)).length });
    setRows(a.data ?? []);
    setNames(Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name])));
    setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
  }, [user]);

  useEffect(() => {
    load();
    const ch = supabase.channel('lineman-home').on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permit_crew' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  const cards = [
    ['--blue', 'मेरे कुल शटडाउन', k.total, 'अब तक'],
    ['--amber', 'एस०एस०ओ० सत्यापन लंबित', k.pending, 'एस०एस०ओ० की प्रतीक्षा'],
    ['--orange', 'फीडर बंद, मेरी पुष्टि बाकी', k.confirm, 'क्लोज़र में "सुरक्षित हूं" बाकी'],
    ['--red', 'मेरी कार्रवाई चाहिए', k.action, 'लौटाया गया, सुधार ज़रूरी'],
  ];
  return (
    <>
      <div className="welcome">
        <div><b>वापसी पर स्वागत है, {profile?.full_name}</b>
          <p className="note" style={{ margin: 0 }}>नई डिजिटल शटडाउन जॉच सूची बनाएं या सहेजा हुआ ड्राफ़्ट जारी रखें।</p></div>
        <Link className="btn" href="/shutdown/">+ नया शटडाउन बनाएं</Link>
      </div>
      <div className="kpis">
        {cards.map(([c, t, n, s]) => (
          <div key={t} className="kpi" style={{ '--c': `var(${c})` }}><span>{t}</span><strong>{n}</strong><small>{s}</small></div>
        ))}
      </div>
      <section className="panel">
        <h2>हाल की गतिविधि</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>समय</th><th className="l">कार्रवाई</th><th className="l">फीडर</th><th className="l">किसने</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={4} className="z">वर्तमान फ़िल्टर से कोई शटडाउन रिकॉर्ड नहीं मिला।</td></tr>}
              {rows.map((r) => (
                <tr key={r.id}><td>{fmt(r.created_at)}</td><td className="l">{ACT[r.action] || r.action}</td>
                  <td className="l">{fn[r.details?.feeder] || '—'}</td><td className="l">{names[r.actor] || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
