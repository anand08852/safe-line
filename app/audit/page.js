'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ACT } from '@/lib/checklist';
import { loc } from '@/lib/lang';

export default function Audit() {
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [feeders, setFeeders] = useState({});
  const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      const [a, p, f] = await Promise.all([
        supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('profiles').select('id,full_name'),
        supabase.from('feeders').select('id,name'),
      ]);
      if (a.error) return setErr(a.error.message);
      setRows(a.data ?? []);
      setNames(Object.fromEntries((p.data ?? []).map((x) => [x.id, x.full_name])));
      setFeeders(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
    })();
  }, []);
  return (
    <>
      <h1>ऑडिट लॉग</h1>
      <p className="note">हर बदलाव का स्थायी रिकॉर्ड (पिछले 100)। इसे कोई बदल या मिटा नहीं सकता।</p>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <section className="panel scroll">
        <table>
          <thead><tr><th>समय</th><th className="l">कार्रवाई</th><th className="l">फीडर</th><th className="l">किसने</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString(loc())}</td>
                <td className="l">{ACT[r.action] || r.action}</td>
                <td className="l">{feeders[r.details?.feeder] || '—'}</td>
                <td className="l">{names[r.actor] || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
