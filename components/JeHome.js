'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { ACT, fmt } from '@/lib/checklist';
import { failed, CRIT } from '@/lib/analytics';

export function JeHome() {
  const { profile } = useAuth();
  const [k, setK] = useState({ area: 0, off: 0, noinfo: 0, crit: 0 });
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [fn, setFn] = useState({});
  const sid = profile?.substation_id;

  const load = useCallback(async () => {
    const [f, p, a, pr] = await Promise.all([
      supabase.from('feeders').select('id,name,state,substation_id'),
      supabase.from('permits').select('feeder_id,status,decl,ver,permit_no'),
      supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(60),
      supabase.from('profiles').select('id,full_name'),
    ]);
    const mine = new Set((f.data ?? []).filter((x) => !sid || x.substation_id === sid).map((x) => x.id));
    const ps = (p.data ?? []).filter((x) => mine.has(x.feeder_id) && x.permit_no);
    setK({
      area: ps.length,
      off: (f.data ?? []).filter((x) => mine.has(x.id) && ['earthed', 'work'].includes(x.state)).length,
      noinfo: ps.filter((x) => x.decl?.q4 === 'n').length,
      crit: ps.filter((x) => failed(x).some((c) => CRIT.includes(c))).length,
    });
    setRows((a.data ?? []).filter((r) => mine.has(r.details?.feeder)).slice(0, 8));
    setNames(Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name])));
    setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
  }, [sid]);
  useEffect(() => {
    if (!profile) return;
    load();
    const ch = supabase.channel('je-home').on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [profile, load]);

  const cards = [
    ['--blue', 'मेरे क्षेत्र के शटडाउन', k.area, 'अब तक'],
    ['--red', 'फीडर अभी बंद', k.off, 'अभी काम के लिए अलग किए गए'],
    ['--amber', 'सूचित नहीं किया', k.noinfo, 'अपवाद: जेई को अवगत नहीं कराया'],
    ['--red', 'गंभीर विफलताएं', k.crit, 'ध्यान चाहिए'],
  ];
  return (
    <>
      {!sid && <div className="msg warn">आपका उपकेंद्र तय नहीं है, इसलिए सभी क्षेत्र दिख रहे हैं। एडमिन से तय करवाएं।</div>}
      <div className="kpis">{cards.map(([c, t, n, s]) => <div key={t} className="kpi" style={{ '--c': `var(${c})` }}><span>{t}</span><strong>{n}</strong><small>{s}</small></div>)}</div>
      <section className="panel">
        <h2>हाल की गतिविधि</h2>
        <div className="scroll"><table>
          <thead><tr><th>समय</th><th className="l">कार्रवाई</th><th className="l">फीडर</th><th className="l">किसने</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="z">वर्तमान फ़िल्टर से कोई शटडाउन रिकॉर्ड नहीं मिला।</td></tr>}
            {rows.map((r) => <tr key={r.id}><td>{fmt(r.created_at)}</td><td className="l">{ACT[r.action] || r.action}</td><td className="l">{fn[r.details?.feeder] || '—'}</td><td className="l">{names[r.actor] || '—'}</td></tr>)}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
