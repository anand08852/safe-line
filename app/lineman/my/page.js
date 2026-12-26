'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { statusText, fmt } from '@/lib/checklist';
import { tr } from '@/lib/lang';
import { SafetyBadges } from '@/components/SafetyBadges';

export default function MyShutdowns() {
  const [rows, setRows] = useState([]);
  const [fn, setFn] = useState({});
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const [p, f] = await Promise.all([
      supabase.from('permits').select('id,permit_no,feeder_id,status,form,sso_remark,created_at,closed_at,feeders(state)').order('created_at', { ascending: false }),
      supabase.from('feeders').select('id,name'),
    ]);
    if (p.error) return setErr(p.error.message);
    setRows(p.data ?? []); setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
  }, []);
  async function removeDraft(id) {
    if (!confirm(tr('इस ड्राफ़्ट को हटाएं?'))) return;
    const { error } = await supabase.rpc('cancel_draft', { pid: id });
    if (error) setErr(error.message); else load();
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('my-shutdowns')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feeders' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  const live = (r) => !['closed', 'rejected'].includes(r.status) && r.status !== 'requested';
  return (
    <>
      <div className="head"><h1>मेरे शटडाउन</h1><Link className="btn" href="/shutdown/">+ नया शटडाउन</Link></div>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <section className="panel scroll">
        <table>
          <thead><tr><th>Permit ID</th><th className="l">फीडर</th><th className="l">कारण</th><th>स्थिति</th><th>सुरक्षा संकेत</th><th>बना</th><th>बंद हुआ</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8} className="z">अभी कोई शटडाउन नहीं। ऊपर से नया बनाएं।</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.permit_no || '—'}</td>
                <td className="n">{fn[r.feeder_id]}</td><td className="l">{r.form?.reason || '—'}</td>
                <td>
                  {r.status === 'requested' && r.permit_no ? <b style={{ color: 'var(--red)' }}>सुधार चाहिए (लौटाया गया)</b> : statusText(r)}
                  {['requested', 'rejected'].includes(r.status) && r.permit_no && r.sso_remark && <div className="note">एस०एस०ओ० की टिप्पणी: {r.sso_remark}</div>}
                </td>
                <td>{live(r) || r.status === 'closed' ? <SafetyBadges state={r.feeders?.state} compact /> : <span className="z">—</span>}</td>
                <td>{fmt(r.created_at)}</td><td>{fmt(r.closed_at)}</td>
                <td>{r.status === 'requested' && !r.permit_no
                  ? <><Link className="btn sm" href={`/shutdown/?id=${r.id}`}>जारी रखें</Link><button className="btn sm alt" onClick={() => removeDraft(r.id)}>ड्राफ़्ट हटाएं</button></>
                  : r.status === 'requested'
                    ? <Link className="btn sm" href={`/shutdown/?id=${r.id}`}>सुधारें</Link>
                    : <Link className="btn sm alt" href={`/permit/?id=${r.id}`}>खोलें</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
