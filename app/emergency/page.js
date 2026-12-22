'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { loc } from '@/lib/lang';

export default function Emergency() {
  const { profile } = useAuth();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('sos_alerts')
      .select('*, profiles(full_name), permits(id, feeders(name))').order('created_at', { ascending: false }).limit(40);
    if (error) setErr(error.message); else setRows(data ?? []);
  }, []);
  useEffect(() => {
    load();
    const ch = supabase.channel('emergency').on('postgres_changes', { event: '*', schema: 'public', table: 'sos_alerts' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  const canResolve = ['je', 'sso', 'control_room', 'admin'].includes(profile?.role);
  async function resolve(id) {
    const { error } = await supabase.from('sos_alerts').update({ resolved_at: new Date().toISOString() }).eq('id', id);
    if (error) setErr(error.message); else load();
  }
  const open = rows.filter((r) => !r.resolved_at);

  return (
    <>
      <h1>आपातकाल (SOS)</h1>
      <p className="note">{open.length} सक्रिय अलर्ट</p>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <section className="panel scroll">
        <table>
          <thead><tr><th>समय</th><th className="l">फीडर</th><th className="l">लाइनमैन</th><th>लोकेशन</th><th>स्थिति</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="z">अभी कोई SOS नहीं।</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString(loc())}</td>
                <td className="n">{r.permits?.feeders?.name}</td>
                <td className="l">{r.profiles?.full_name || '—'}</td>
                <td>{r.lat ? <a href={`https://maps.google.com/?q=${r.lat},${r.lng}`} target="_blank" rel="noreferrer">नक्शे में देखें</a> : <span className="z">—</span>}</td>
                <td>{r.resolved_at ? <span className="z">निपटाया</span> : <b style={{ color: 'var(--red)' }}>सक्रिय</b>}</td>
                <td>
                  {r.permits?.id && <Link className="btn sm alt" href={`/permit/?id=${r.permits.id}`}>Permit</Link>}
                  {canResolve && !r.resolved_at && <button className="btn sm" onClick={() => resolve(r.id)}>निपटाया</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
