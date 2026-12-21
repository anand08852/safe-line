'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { fmt } from '@/lib/checklist';

const LATE_MIN = 30;

export default function Exceptions() {
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    (async () => {
      const [a, s, w, f, pr] = await Promise.all([
        supabase.from('audit_log').select('*').eq('action', 'permit_returned').order('created_at', { ascending: false }).limit(50),
        supabase.from('sos_alerts').select('id,permit_id,lineman_id,created_at,resolved_at,permits(feeder_id)').order('created_at', { ascending: false }).limit(30),
        supabase.from('permits').select('id,feeder_id,last_checkin_at').eq('status', 'work'),
        supabase.from('feeders').select('id,name'), supabase.from('profiles').select('id,full_name'),
      ]);
      const e = a.error || s.error || w.error; if (e) return setErr(e.message);
      const fn = Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name]));
      const nm = Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name]));
      const out = [
        ...(a.data ?? []).map((r) => ({ id: 'a' + r.id, t: r.created_at, type: 'घोषणा लौटाई गई', feeder: fn[r.details?.feeder], who: nm[r.actor], note: 'एस०एस०ओ० ने सुधार के लिए लौटाया', pid: r.details?.permit })),
        ...(s.data ?? []).map((r) => ({ id: 's' + r.id, t: r.created_at, type: 'SOS', feeder: fn[r.permits?.feeder_id], who: nm[r.lineman_id], note: r.resolved_at ? 'निपटाया गया' : 'सक्रिय', pid: r.permit_id })),
        ...(w.data ?? []).filter((r) => r.last_checkin_at && Date.now() - new Date(r.last_checkin_at) > LATE_MIN * 60000)
          .map((r) => ({ id: 'w' + r.id, t: r.last_checkin_at, type: 'चेक-इन देर', feeder: fn[r.feeder_id], who: '—', note: `${LATE_MIN} मिनट से ज़्यादा देर`, pid: r.id })),
      ].sort((x, y) => new Date(y.t) - new Date(x.t));
      setRows(out);
    })();
  }, []);
  return (
    <>
      <h1>अपवाद</h1>
      <p className="note">लौटाई गई घोषणाएं, SOS अलर्ट और देर से आने वाले चेक-इन एक जगह।</p>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <section className="panel scroll">
        <table>
          <thead><tr><th>समय</th><th className="l">प्रकार</th><th className="l">फीडर</th><th className="l">लाइनमैन / किसने</th><th className="l">विवरण</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="z">कोई अपवाद दर्ज नहीं।</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}><td>{fmt(r.t)}</td><td className="l"><b>{r.type}</b></td><td className="l">{r.feeder || '—'}</td><td className="l">{r.who || '—'}</td><td className="l">{r.note}</td>
                <td>{r.pid && <Link className="btn sm alt" href={`/permit/?id=${r.pid}`}>Permit</Link>}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
