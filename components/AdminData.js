'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { failed, compliance, volt } from '@/lib/analytics';
import { STATUS_ALL, statusKey } from '@/lib/checklist';

const F0 = { from: '', to: '', zone: '', circle: '', division: '', subdivision: '', substation: '', feeder: '', voltage: '', lineman: '', sso: '', status: '' };

export function useAdminData() {
  const [raw, setRaw] = useState(null);
  const [err, setErr] = useState('');
  const [f, setF] = useState(F0);
  useEffect(() => {
    (async () => {
      const [p, fd, ss, pr, a, s] = await Promise.all([
        supabase.from('permits').select('id,permit_no,sso_remark,feeder_id,requested_by,sso_id,status,form,decl,ver,created_at,shutdown_at,closed_at').order('created_at', { ascending: false }).limit(3000),
        supabase.from('feeders').select('id,name,state,substation_id,voltage,active'),
        supabase.from('substations').select('*'),
        supabase.from('profiles').select('id,full_name,role,phone,substation_id,active'),
        supabase.from('audit_log').select('actor,action,details,created_at').order('created_at', { ascending: true }).limit(5000),
        supabase.from('sos_alerts').select('id,permit_id,created_at').limit(1000),
      ]);
      const e = [p, fd, ss, pr, a, s].find((x) => x.error);
      if (e) return setErr(e.error.message);
      setRaw({ p: p.data, fd: fd.data, ss: ss.data, pr: pr.data, a: a.data, s: s.data });
    })();
  }, []);
  const data = useMemo(() => {
    if (!raw) return null;
    const by = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
    const fm = by(raw.fd), sm = by(raw.ss), pm = by(raw.pr);
    const permits = raw.p.map((p) => {
      const fe = fm[p.feeder_id]; const su = fe && sm[fe.substation_id];
      return { ...p, fe, su, lm: pm[p.requested_by]?.full_name || '—', sso: pm[p.sso_id]?.full_name || '', vol: volt(p), fails: failed(p), comp: compliance(p) };
    });
    return { ...raw, fm, sm, pm, permits };
  }, [raw]);
  const list = useMemo(() => !data ? [] : data.permits.filter((p) => {
    const d = p.created_at.slice(0, 10);
    return (!f.from || d >= f.from) && (!f.to || d <= f.to) && (!f.zone || p.su?.zone === f.zone) && (!f.circle || p.su?.circle === f.circle)
      && (!f.division || p.su?.division === f.division) && (!f.subdivision || p.su?.subdivision === f.subdivision) && (!f.substation || p.su?.id === f.substation)
      && (!f.feeder || p.feeder_id === f.feeder) && (!f.voltage || p.vol.split('/').includes(f.voltage)) && (!f.lineman || p.requested_by === f.lineman)
      && (!f.sso || p.sso_id === f.sso) && (!f.status || statusKey(p) === f.status);
  }), [data, f]);
  return { data, list, err, f, setF, reset: () => setF(F0) };
}

export function Filters({ data, f, setF, reset }) {
  const u = (k) => [...new Set((data?.ss || []).map((s) => s[k]).filter(Boolean))].sort();
  const people = (role) => (data?.pr || []).filter((x) => x.role === role).map((x) => [x.id, x.full_name]);
  const sel = (k, label, opts) => (
    <label>{label}<select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
      <option value="">सभी</option>
      {opts.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
    </select></label>
  );
  return (
    <section className="panel filters2">
      <label>तारीख से<input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
      <label>तारीख तक<input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
      {sel('zone', 'ज़ोन', u('zone'))}{sel('circle', 'सर्कल', u('circle'))}{sel('division', 'डिवीजन', u('division'))}{sel('subdivision', 'उपखंड', u('subdivision'))}
      {sel('substation', 'उपकेंद्र', (data?.ss || []).map((s) => [s.id, s.name]))}{sel('feeder', 'फीडर', (data?.fd || []).map((x) => [x.id, x.name]))}
      {sel('voltage', 'वोल्टेज', ['33KV', '11KV', 'LT'])}{sel('lineman', 'लाइनमैन', people('lineman'))}{sel('sso', 'एस०एस०ओ०', people('sso'))}
      {sel('status', 'स्थिति', Object.entries(STATUS_ALL))}
      <button className="btn alt sm" onClick={reset}>फ़िल्टर हटाएं</button>
    </section>
  );
}
