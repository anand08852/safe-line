'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ROLE_LABEL } from '@/lib/checklist';
import { tr } from '@/lib/lang';

async function api(body) {
  const { data: { session } } = await supabase.auth.getSession();
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-users`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'त्रुटि');
  return j;
}
const ROLES = Object.keys(ROLE_LABEL);

export default function Users() {
  const [users, setUsers] = useState([]);
  const [subs, setSubs] = useState([]);
  const [q, setQ] = useState(''); const [rf, setRf] = useState('');
  const [nu, setNu] = useState({ name: '', mobile: '', password: 'Safeline@123', role: 'lineman', substation_id: '' });
  const [edit, setEdit] = useState(null);
  const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [u, s] = await Promise.all([
      supabase.from('profiles').select('id,full_name,phone,role,active,substation_id,substations(name)').order('full_name').limit(1000),
      supabase.from('substations').select('id,name').eq('active', true).order('name'),
    ]);
    if (u.error) return setErr(u.error.message);
    setUsers(u.data ?? []); setSubs(s.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(body, msg) {
    setErr(''); setOk(''); setBusy(true);
    try { await api(body); setOk(msg); await load(); return true; } catch (e) { setErr(e.message); return false; } finally { setBusy(false); }
  }
  async function add() { if (await run({ action: 'create', ...nu }, 'यूज़र जोड़ दिया गया।')) setNu({ ...nu, name: '', mobile: '' }); }
  async function reset(u) {
    if (!nu.password) return setErr('ऊपर "अस्थायी पासवर्ड" भरें, वही नया पासवर्ड बनेगा।');
    if (confirm(`${tr('पासवर्ड रीसेट')}: ${u.full_name} → "${nu.password}"?`)) run({ action: 'password', id: u.id, password: nu.password }, 'पासवर्ड बदल दिया गया।');
  }
  const list = users.filter((u) => (!rf || u.role === rf) && (!q || `${u.full_name} ${u.phone}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <h1>प्रशासन</h1>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      {ok && <div className="msg ok">{ok}</div>}
      <section className="panel">
        <h2>यूज़र जोड़ें</h2>
        <div className="inl">
          <label>नाम<input value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} placeholder="पूरा नाम" /></label>
          <label>मोबाइल (लॉगिन ID)<input value={nu.mobile} inputMode="numeric" maxLength={10} onChange={(e) => setNu({ ...nu, mobile: e.target.value.replace(/\D/g, '') })} placeholder="10 अंक" /></label>
          <label>अस्थायी पासवर्ड<input value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} /></label>
          <label>भूमिका<select value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })} style={{ width: '100%' }}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
          <label>उपकेंद्र<select value={nu.substation_id} onChange={(e) => setNu({ ...nu, substation_id: e.target.value })} style={{ width: '100%' }}><option value="">— तय नहीं —</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        </div>
        <button className="btn" disabled={busy} onClick={add}>+ यूज़र जोड़ें</button>
        <p className="note">नया यूज़र इसी मोबाइल नंबर और पासवर्ड से लॉगिन करेगा। अधिकार खाते की भूमिका से आते हैं।</p>
      </section>
      <section className="panel scroll">
        <h2>यूज़र <span className="note">{list.length} / {users.length}</span></h2>
        <div className="filters"><label style={{ flex: 1 }}>खोजें<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="नाम या मोबाइल" /></label>
          <label>भूमिका<select value={rf} onChange={(e) => setRf(e.target.value)}><option value="">सभी</option>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label></div>
        <table>
          <thead><tr><th className="l">नाम</th><th>भूमिका</th><th>मोबाइल</th><th className="l">उपकेंद्र</th><th>स्थिति</th><th /></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td className="n">{u.full_name || '—'}</td>
                <td>{edit?.id === u.id ? <select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select> : <span className="rb">{ROLE_LABEL[u.role]}</span>}</td>
                <td>{u.phone || '—'}</td>
                <td className="l">{edit?.id === u.id ? <select value={edit.substation_id || ''} onChange={(e) => setEdit({ ...edit, substation_id: e.target.value })}><option value="">— तय नहीं —</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select> : (u.substations?.name || '—')}</td>
                <td>{u.active ? <b style={{ color: 'var(--green)' }}>सक्रिय</b> : <b style={{ color: 'var(--red)' }}>बंद</b>}</td>
                <td>
                  {edit?.id === u.id
                    ? <><button className="btn sm" disabled={busy} onClick={async () => { if (await run({ action: 'update', id: u.id, role: edit.role, substation_id: edit.substation_id }, 'बदलाव सहेजा गया।')) setEdit(null); }}>सहेजें</button><button className="btn sm alt" onClick={() => setEdit(null)}>रद्द</button></>
                    : <button className="btn sm alt" onClick={() => setEdit({ id: u.id, role: u.role, substation_id: u.substation_id })}>बदलें</button>}
                  <button className="btn sm alt" disabled={busy} onClick={() => run({ action: 'active', id: u.id, active: !u.active }, u.active ? 'खाता बंद किया गया।' : 'खाता चालू किया गया।')}>{u.active ? 'बंद करें' : 'चालू करें'}</button>
                  <button className="btn sm alt" disabled={busy} onClick={() => reset(u)}>पासवर्ड रीसेट</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
