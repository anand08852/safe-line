'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { STATUS_ALL, statusKey, statusText, fmt } from '@/lib/checklist';

export default function History() {
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [fn, setFn] = useState({});
  const [err, setErr] = useState('');
  const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');

  useEffect(() => {
    (async () => {
      const [p, pr, f] = await Promise.all([
        supabase.from('permits').select('id,permit_no,feeder_id,requested_by,sso_id,status,form,shutdown_at,closed_at,created_at').order('created_at', { ascending: false }).limit(300),
        supabase.from('profiles').select('id,full_name'), supabase.from('feeders').select('id,name'),
      ]);
      if (p.error) return setErr(p.error.message);
      setRows(p.data ?? []);
      setNames(Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name])));
      setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
    })();
  }, []);

  const list = rows.filter((r) => {
    const d = r.created_at.slice(0, 10);
    const hay = `${r.permit_no || ''} ${fn[r.feeder_id]} ${names[r.requested_by] || ''} ${r.form?.sub || ''}`.toLowerCase();
    return (!st || statusKey(r) === st) && (!from || d >= from) && (!to || d <= to) && (!q || hay.includes(q.toLowerCase()));
  });
  return (
    <>
      <h1>शटडाउन इतिहास</h1>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <div className="filters">
        <label>खोजें<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="फीडर, लाइनमैन, उपकेंद्र" /></label>
        <label>स्थिति<select value={st} onChange={(e) => setSt(e.target.value)}><option value="">सभी</option>
          {Object.entries(STATUS_ALL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>से<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>तक<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <section className="panel scroll">
        <table>
          <thead><tr><th>Permit ID</th><th className="l">फीडर</th><th className="l">उपकेंद्र</th><th className="l">लाइनमैन</th><th>स्थिति</th><th>शटडाउन का समय</th><th>बंद हुआ</th><th className="l">एस०एस०ओ०</th><th /></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={9} className="z">वर्तमान फ़िल्टर से कोई शटडाउन रिकॉर्ड नहीं मिला।</td></tr>}
            {list.map((r) => (
              <tr key={r.id}><td>{r.permit_no || '—'}</td><td className="n">{fn[r.feeder_id]}</td><td className="l">{r.form?.sub || '—'}</td><td className="l">{names[r.requested_by] || '—'}</td>
                <td>{statusText(r)}</td><td>{fmt(r.shutdown_at)}</td><td>{fmt(r.closed_at)}</td><td className="l">{names[r.sso_id] || '—'}</td>
                <td><Link className="btn sm alt" href={`/permit/?id=${r.id}`}>खोलें</Link></td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
