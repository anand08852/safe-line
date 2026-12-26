'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { ACT, fmt } from '@/lib/checklist';

export function SsoHome() {
  const { user } = useAuth();
  const [k, setK] = useState({ pending: 0, restore: 0, verified: 0, rejected: 0 });
  const [rows, setRows] = useState([]);
  const [names, setNames] = useState({});
  const [fn, setFn] = useState({});

  const load = useCallback(async () => {
    if (!user) return;
    const head = { count: 'exact', head: true };
    const [pend, ver, rej, f, p, a, pr] = await Promise.all([
      supabase.from('permits').select('id', head).eq('status', 'verify'),
      supabase.from('permits').select('id', head).eq('sso_id', user.id),
      supabase.from('audit_log').select('id', head).eq('action', 'permit_returned').eq('actor', user.id),
      supabase.from('feeders').select('id,name,state'),
      supabase.from('permits').select('feeder_id,status').not('status', 'in', '(closed,rejected)'),
      supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(8),
      supabase.from('profiles').select('id,full_name'),
    ]);
    const open = p.data ?? [];
    const restore = (f.data ?? []).filter((x) => x.state !== 'charged' && !open.some((o) => o.feeder_id === x.id && o.status !== 'done')).length;
    setK({ pending: pend.count ?? 0, restore, verified: ver.count ?? 0, rejected: rej.count ?? 0 });
    setRows(a.data ?? []);
    setNames(Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name])));
    setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
  }, [user]);

  useEffect(() => {
    load();
    const ch = supabase.channel('sso-home').on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  const cards = [
    ['--amber', 'सत्यापन लंबित', k.pending, 'मेरी समीक्षा बाकी'],
    ['--orange', 'फीडर बंद, चार्ज की प्रतीक्षा', k.restore, 'काम पूरा, चार्ज बाकी'],
    ['--green', 'मेरे द्वारा सत्यापित', k.verified, 'अब तक'],
    ['--red', 'मेरे द्वारा लौटाए गए', k.rejected, 'अब तक'],
  ];
  return (
    <>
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
