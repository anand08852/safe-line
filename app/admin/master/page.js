'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { EQUIP, itemName } from '@/lib/analytics';

export default function Master() {
  const [tab, setTab] = useState('org');
  const [ss, setSs] = useState([]); const [fd, setFd] = useState([]); const [pr, setPr] = useState([]);
  const [q, setQ] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const [ns, setNs] = useState({ name: '', discom: '', zone: '', circle: '', division: '', subdivision: '' });
  const [nf, setNf] = useState({ name: '', area: '', voltage: '11KV', substation_id: '' });

  const load = useCallback(async () => {
    const [s, f, p] = await Promise.all([
      supabase.from('substations').select('*').order('name'), supabase.from('feeders').select('*').order('name'),
      supabase.from('profiles').select('id,full_name,role,substation_id'),
    ]);
    const e = s.error || f.error || p.error; if (e) return setErr(e.message);
    setSs(s.data ?? []); setFd(f.data ?? []); setPr(p.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const u = (k) => [...new Set(ss.map((x) => x[k]).filter(Boolean))].sort();
  async function addSub() {
    setErr(''); setOk('');
    if (!ns.name.trim()) return setErr('उपकेंद्र का नाम लिखें।');
    const { error } = await supabase.from('substations').insert({ ...ns, name: ns.name.trim() });
    if (error) return setErr(error.message); setOk('उपकेंद्र जोड़ दिया गया।'); setNs({ ...ns, name: '' }); load();
  }
  async function addFeeder() {
    setErr(''); setOk('');
    if (!nf.name.trim() || !nf.substation_id) return setErr('फीडर का नाम और उपकेंद्र चुनें।');
    const { error } = await supabase.from('feeders').insert({ ...nf, name: nf.name.trim() });
    if (error) return setErr(error.message); setOk('फीडर जोड़ दिया गया।'); setNf({ ...nf, name: '', area: '' }); load();
  }
  async function toggle(table, row) {
    const { error } = await supabase.from(table).update({ active: !row.active }).eq('id', row.id);
    if (error) setErr(error.message); else load();
  }
  const subName = Object.fromEntries(ss.map((s) => [s.id, s.name]));
  const shown = ss.filter((s) => !q || Object.values(s).join(' ').toLowerCase().includes(q.toLowerCase()));
  const dl = (id, k) => <datalist id={id}>{u(k).map((v) => <option key={v} value={v} />)}</datalist>;
  const inp = (k, l, id) => <label>{l}<input list={id} value={ns[k]} onChange={(e) => setNs({ ...ns, [k]: e.target.value })} /></label>;

  return (
    <>
      <h1>मास्टर डेटा</h1>
      <div className="tabs">{[['org', 'संगठन का ढांचा'], ['feeders', 'फीडर'], ['equip', 'सुरक्षा उपकरण']].map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      {ok && <div className="msg ok">{ok}</div>}

      {tab === 'org' && (<>
        <div className="kpis">{[['ज़ोन', u('zone').length], ['सर्कल', u('circle').length], ['डिवीजन / उपखंड', `${u('division').length} / ${u('subdivision').length}`], ['उपकेंद्र', ss.length]].map(([t, n]) => <div key={t} className="kpi" style={{ '--c': 'var(--sand)' }}><span>{t}</span><strong>{n}</strong></div>)}</div>
        <section className="panel"><h2>उपकेंद्र जोड़ें</h2>
          {['zone', 'circle', 'division', 'subdivision'].map((k) => dl('dl-' + k, k))}{dl('dl-discom', 'discom')}
          <div className="inl">{inp('discom', 'DISCOM', 'dl-discom')}{inp('zone', 'ज़ोन', 'dl-zone')}{inp('circle', 'सर्कल', 'dl-circle')}{inp('division', 'डिवीजन', 'dl-division')}{inp('subdivision', 'उपखंड', 'dl-subdivision')}
            <label>उपकेंद्र का नाम<input value={ns.name} onChange={(e) => setNs({ ...ns, name: e.target.value })} placeholder="जैसे 33/11kV S/S उदाहरण" /></label></div>
          <button className="btn" onClick={addSub}>+ उपकेंद्र जोड़ें</button></section>
        <section className="panel scroll"><h2>उपकेंद्र <span className="note">{shown.length} / {ss.length}</span></h2>
          <label>खोजें<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="उपकेंद्र, उपखंड, डिवीजन, सर्कल, ज़ोन" /></label>
          <table><thead><tr><th className="l">उपकेंद्र</th><th className="l">उपखंड</th><th className="l">डिवीजन</th><th className="l">सर्कल</th><th className="l">ज़ोन</th><th className="l">जेई</th><th className="l">एस०एस०ओ० टीम</th><th>फीडर</th><th>स्थिति</th><th /></tr></thead>
            <tbody>{shown.map((s) => {
              const je = pr.find((p) => p.role === 'je' && p.substation_id === s.id), ssos = pr.filter((p) => p.role === 'sso' && p.substation_id === s.id);
              return <tr key={s.id}><td className="n">{s.name}</td><td className="l">{s.subdivision}</td><td className="l">{s.division}</td><td className="l">{s.circle}</td><td className="l">{s.zone}</td>
                <td className="l">{je?.full_name || '—'}</td><td className="l">{ssos[0] ? `${ssos[0].full_name}${ssos.length > 1 ? ` +${ssos.length - 1} और` : ''}` : '—'}</td>
                <td>{fd.filter((x) => x.substation_id === s.id).length}</td><td>{s.active ? <b style={{ color: 'var(--green)' }}>सक्रिय</b> : <b style={{ color: 'var(--red)' }}>बंद</b>}</td>
                <td><button className="btn sm alt" onClick={() => toggle('substations', s)}>{s.active ? 'बंद करें' : 'चालू करें'}</button></td></tr>;
            })}</tbody></table></section>
      </>)}

      {tab === 'feeders' && (<>
        <section className="panel"><h2>फीडर जोड़ें</h2>
          <div className="inl">
            <label>फीडर का नाम<input value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} /></label>
            <label>क्षेत्र<input value={nf.area} onChange={(e) => setNf({ ...nf, area: e.target.value })} /></label>
            <label>वोल्टेज<select value={nf.voltage} onChange={(e) => setNf({ ...nf, voltage: e.target.value })} style={{ width: '100%' }}>{['33KV', '11KV', 'LT'].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label>उपकेंद्र<select value={nf.substation_id} onChange={(e) => setNf({ ...nf, substation_id: e.target.value })} style={{ width: '100%' }}><option value="">— चुनें —</option>{ss.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          </div><button className="btn" onClick={addFeeder}>+ फीडर जोड़ें</button></section>
        <section className="panel scroll"><h2>फीडर <span className="note">{fd.length}</span></h2>
          <table><thead><tr><th className="l">फीडर</th><th className="l">उपकेंद्र</th><th>वोल्टेज</th><th className="l">क्षेत्र</th><th>स्थिति</th><th>सक्रिय</th><th /></tr></thead>
            <tbody>{fd.map((x) => <tr key={x.id}><td className="n">{x.name}</td><td className="l">{subName[x.substation_id] || '—'}</td><td>{x.voltage}</td><td className="l">{x.area}</td><td>{x.state}</td>
              <td>{x.active ? <b style={{ color: 'var(--green)' }}>सक्रिय</b> : <b style={{ color: 'var(--red)' }}>बंद</b>}</td><td><button className="btn sm alt" onClick={() => toggle('feeders', x)}>{x.active ? 'बंद करें' : 'चालू करें'}</button></td></tr>)}</tbody></table></section>
      </>)}

      {tab === 'equip' && (
        <section className="panel scroll"><h2>सुरक्षा उपकरण</h2>
          <p className="note">ये छह उपकरण हर शटडाउन की जॉच सूची (प्रश्न 3) में हैं और डेटाबेस के सुरक्षा नियम से जुड़े हैं, इसलिए यहां से बदले नहीं जा सकते। सूची बदलनी हो तो मुझसे कहें।</p>
          <table><thead><tr><th className="l">उपकरण</th><th>कुंजी</th><th>जॉच सूची में अनिवार्य</th></tr></thead>
            <tbody>{EQUIP.map((k) => <tr key={k}><td className="n">{itemName(k)}</td><td>{k}</td><td>हाँ</td></tr>)}</tbody></table></section>
      )}
    </>
  );
}
