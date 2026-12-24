'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { STATUS_LABEL, fmt } from '@/lib/checklist';
import { tr } from '@/lib/lang';

export default function MyShutdowns() {
  const [rows, setRows] = useState([]);
  const [fn, setFn] = useState({});
  const [ret, setRet] = useState(new Set());
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const [p, f, a] = await Promise.all([
      supabase.from('permits').select('id,feeder_id,status,form,created_at,closed_at').order('created_at', { ascending: false }),
      supabase.from('feeders').select('id,name'),
      supabase.from('audit_log').select('details').eq('action', 'permit_returned'),
    ]);
    if (p.error) return setErr(p.error.message);
    setRows(p.data ?? []); setFn(Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name])));
    setRet(new Set((a.data ?? []).map((r) => r.details?.permit)));
  }, []);
  async function removeDraft(id) {
    if (!confirm(tr('इस ड्राफ़्ट को हटाएं?'))) return;
    const { error } = await supabase.rpc('cancel_draft', { pid: id });
    if (error) setErr(error.message); else load();
  }
  useEffect(() => {
    load();
    const ch = supabase.channel('my-shutdowns').on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  return (
    <>
      <div className="head"><h1>मेरे शटडाउन</h1><Link className="btn" href="/shutdown/">+ नया शटडाउन</Link></div>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <section className="panel scroll">
        <table>
          <thead><tr><th className="l">फीडर</th><th className="l">कारण</th><th>स्थिति</th><th>बना</th><th>बंद हुआ</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="z">अभी कोई शटडाउन नहीं। ऊपर से नया बनाएं।</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}><td className="n">{fn[r.feeder_id]}</td><td className="l">{r.form?.reason || '—'}</td>
                <td>{r.status === 'requested' ? (ret.has(r.id) ? <b style={{ color: 'var(--red)' }}>सुधार चाहिए (लौटाया गया)</b> : 'ड्राफ़्ट') : STATUS_LABEL[r.status]}</td>
                <td>{fmt(r.created_at)}</td><td>{fmt(r.closed_at)}</td>
                <td>{r.status === 'requested'
                  ? <><Link className="btn sm" href={`/shutdown/?id=${r.id}`}>जारी रखें</Link><button className="btn sm alt" onClick={() => removeDraft(r.id)}>ड्राफ़्ट हटाएं</button></>
                  : <Link className="btn sm alt" href={`/permit/?id=${r.id}`}>खोलें</Link>}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
