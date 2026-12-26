'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { fmt } from '@/lib/checklist';

export default function Pending() {
  const [rows, setRows] = useState([]);
  const [fn, setFn] = useState({});
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const [p, f] = await Promise.all([
      supabase.from('permits').select('id,permit_no,feeder_id,form,created_at').eq('status', 'verify').order('created_at'),
      supabase.from('feeders').select('id,name'),
    ]);
    if (p.error) return setErr(p.error.message);
    setRows(p.data ?? []); setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
  }, []);
  useEffect(() => {
    load();
    const ch = supabase.channel('pending').on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  return (
    <>
      <h1>सत्यापन लंबित</h1>
      <p className="note">लाइनमैन की जमा की हुई घोषणाएं, जिनकी आपको मौके पर जांच करनी है।</p>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <section className="panel scroll">
        <table>
          <thead><tr><th>Permit ID</th><th className="l">फीडर</th><th className="l">उपकेंद्र</th><th className="l">लाइनमैन</th><th className="l">कारण</th><th>Permit बना</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="z">कोई घोषणा सत्यापन के लिए लंबित नहीं।</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}><td>{r.permit_no || '—'}</td><td className="n">{fn[r.feeder_id]}</td><td className="l">{r.form?.sub}</td><td className="l">{r.form?.lm}</td>
                <td className="l">{r.form?.reason}</td><td>{fmt(r.created_at)}</td>
                <td><Link className="btn sm" href={`/permit/?id=${r.id}`}>समीक्षा करें</Link></td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
