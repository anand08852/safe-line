'use client';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { ChecklistTable } from '@/components/Checklist';
import { gap } from '@/lib/checklist';

const STEPS = ['स्थान', 'शटडाउन का विवरण', 'सुरक्षा जॉच सूची', 'फोटो', 'समीक्षा और जमा'];
const LABELS = ['ब्रेकर रैकआउट पोजीशन', 'शटडाउन प्लेट', 'सुरक्षा उपकरण', 'अन्य'];
const BUCKET = 'earthing-photos';
const EMPTY = { reason: '', v33: false, v11: true, lt: false, photos: [] };

export default function ShutdownWizard({ id }) {
  const { user, profile } = useAuth();
  const router = useRouter();
  const pre = useSearchParams().get('feeder');
  const [step, setStep] = useState(1);
  const [pid, setPid] = useState(id || null);
  const [sub, setSub] = useState(null);
  const [je, setJe] = useState(null);
  const [feeders, setFeeders] = useState([]);
  const [mates, setMates] = useState([]);
  const [remark, setRemark] = useState(''); // एस०एस०ओ० की टिप्पणी (लौटाने पर)
  const [openMap, setOpenMap] = useState({}); // किन फीडरों पर permit खुला है (किसी का भी)
  const [crew, setCrew] = useState([]);
  const [feederId, setFeederId] = useState('');
  const [d, setD] = useState(EMPTY);
  const [decl, setDecl] = useState({});
  const [urls, setUrls] = useState({});
  const [label, setLabel] = useState(LABELS[0]);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!profile || !user) return;
    (async () => {
      const sid = profile.substation_id;
      const o = await supabase.rpc('open_permits_by_feeder');
      const om = Object.fromEntries((o.data ?? []).map((x) => [x.feeder_id, x]));
      setOpenMap(om);
      if (sid) {
        const [s, j, f, m] = await Promise.all([
          supabase.from('substations').select('*').eq('id', sid).single(),
          supabase.from('profiles').select('full_name,phone').eq('role', 'je').eq('substation_id', sid).limit(1),
          supabase.from('feeders').select('id,name,area,state').eq('substation_id', sid).eq('active', true).order('name'),
          supabase.from('profiles').select('id,full_name').eq('role', 'lineman').eq('substation_id', sid),
        ]);
        setSub(s.data); setJe(j.data?.[0] || null); setFeeders(f.data ?? []); setMates((m.data ?? []).filter((x) => x.id !== user.id));
      }
      if (id) {
        const p = await supabase.from('permits').select('feeder_id,status,form,decl,sso_remark,permit_no').eq('id', id).single();
        if (p.error) return setErr(p.error.message);
        if (p.data.status !== 'requested') { router.replace(`/permit/?id=${id}`); return; }
        setFeederId(p.data.feeder_id); setDecl(p.data.decl || {});
        if (p.data.permit_no && p.data.sso_remark) setRemark(p.data.sso_remark);
        setD({ ...EMPTY, ...(p.data.form || {}), photos: p.data.form?.photos || [] });
        const c = await supabase.from('permit_crew').select('lineman_id').eq('permit_id', id);
        setCrew((c.data ?? []).map((x) => x.lineman_id).filter((x) => x !== user.id));
      } else if (pre && !om[pre]) setFeederId(pre);
      setReady(true);
    })();
  }, [profile?.id, user?.id, id]); // eslint-disable-line

  useEffect(() => {
    const ps = d.photos.map((x) => x.path).filter((p) => !urls[p]);
    if (!ps.length) return;
    supabase.storage.from(BUCKET).createSignedUrls(ps, 3600).then(({ data }) => data && setUrls((u) => ({ ...u, ...Object.fromEntries(data.map((x) => [x.path, x.signedUrl])) })));
  }, [d.photos]); // eslint-disable-line

  const formObj = (dd = d) => ({ sub: sub?.name || '', je: je?.full_name || '', jeMob: je?.phone || '', lm: profile?.full_name || '', lmMob: profile?.phone || '', ...dd });
  async function save(values = {}, p = pid, dd = d) {
    const { error } = await supabase.from('permits').update({ form: formObj(dd), decl, ...values }).eq('id', p).select('id').single();
    return error;
  }
  async function ensure() {
    if (pid) return pid;
    const { data, error } = await supabase.from('permits').insert({ feeder_id: feederId }).select('id').single();
    if (error) { setErr(error.code === '23505' ? 'इस फीडर पर पहले से permit खुला है। किसी और का हो तो उसके पूरा होने तक रुकें, आपका ड्राफ़्ट हो तो "मेरे शटडाउन" से जारी रखें।' : error.message); return null; }
    const { error: e2 } = await supabase.from('permit_crew').insert([user.id, ...crew].map((l) => ({ permit_id: data.id, lineman_id: l })));
    if (e2) { setErr(e2.message); return null; }
    setPid(data.id); window.history.replaceState(null, '', `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/shutdown/?id=${data.id}`);
    return data.id;
  }
  const checkDetails = () => (!feederId ? 'फीडर चुनें।' : !d.reason.trim() ? 'शटडाउन का कारण लिखें।' : !(d.v33 || d.v11 || d.lt) ? 'कम से कम एक वोल्टेज स्तर चुनें।' : '');

  async function saveDraft() {
    setErr(''); setInfo('');
    const m = checkDetails(); if (m) return setErr(`ड्राफ़्ट सहेजने से पहले: ${m}`);
    setBusy(true); const p = await ensure(); const e = p ? await save({}, p) : null; setBusy(false);
    if (e) setErr(e.message); else if (p) setInfo('ड्राफ़्ट सहेज लिया गया। इसे "मेरे शटडाउन" से जारी रख सकते हैं।');
  }
  async function next() {
    setErr(''); setInfo('');
    if (step === 1) { if (!sub) return setErr('आपका उपकेंद्र तय नहीं है। एडमिन से कहें।'); return setStep(2); }
    if (step === 2) {
      const m = checkDetails(); if (m) return setErr(m);
      setBusy(true); const p = await ensure(); const e = p ? await save({}, p) : true; setBusy(false);
      if (e && e !== true) return setErr(e.message); if (e === true) return; return setStep(3);
    }
    if (step === 3) {
      const g = gap(decl, decl); if (g) return setErr(g);
      setBusy(true); const e = await save(); setBusy(false); if (e) return setErr(e.message); return setStep(4);
    }
    if (step === 4) { if (!d.photos.length) return setErr('कम से कम एक फोटो जोड़ें।'); setStep(5); }
  }
  async function upload(e) {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    setErr(''); setBusy(true);
    const p = await ensure(); if (!p) return setBusy(false);
    const path = `${p}/ev-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'image/jpeg' });
    if (error) { setBusy(false); return setErr(error.message); }
    const dd = { ...d, photos: [...d.photos, { path, label }] }; setD(dd);
    const er = await save({}, p, dd); setBusy(false); if (er) setErr(er.message);
  }
  async function removePhoto(path) {
    const dd = { ...d, photos: d.photos.filter((x) => x.path !== path) }; setD(dd); const er = await save({}, pid, dd); if (er) setErr(er.message);
  }
  async function submit() {
    setErr('');
    if (!je?.full_name || !je?.phone) return setErr('इस उपकेंद्र के जेई का नाम या मो०नं० दर्ज नहीं है। एडमिन से कहें।');
    if (!profile?.phone) return setErr('आपका मो०नं० दर्ज नहीं है। एडमिन से कहें।');
    const g = gap(decl, decl); if (g) return setErr(g);
    if (!d.photos.length) return setErr('कम से कम एक फोटो जोड़ें।');
    setBusy(true); const e = await save({ status: 'verify' }); setBusy(false);
    if (e) return setErr(e.message);
    router.push(`/permit/?id=${pid}&submitted=1`);
  }

  if (!profile || !ready) return <p className="pad">{err || 'लोड हो रहा है…'}</p>;
  const feeder = feeders.find((f) => f.id === feederId);
  const volt = [d.v33 && '33KV', d.v11 && '11KV', d.lt && 'LT'].filter(Boolean).join(', ');
  const openFeeders = feeders.filter((f) => f.state === 'charged' || f.id === feederId);
  const ro = (l, v) => <label>{l}<input value={v || ''} disabled readOnly /></label>;

  return (
    <>
      <h1>नया शटडाउन</h1>
      <section className="panel">
        <ol className="wiz">{STEPS.map((s, i) => <li key={s} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}><i>{i + 1 < step ? '✓' : i + 1}</i>{s}</li>)}</ol>
        {err && <div className="msg" role="alert">⛔ {err}</div>}
        {info && <div className="msg ok">{info}</div>}
        {remark && <div className="msg warn">एस०एस०ओ० ने सुधार के लिए लौटाया है। टिप्पणी: {remark}</div>}

        {step === 1 && (
          <>
            <h2>स्थान और ज़िम्मेदारी</h2>
            <p className="note">DISCOM → ज़ोन → सर्कल → डिवीजन → उपखंड → उपकेंद्र। आपके तय उपकेंद्र पर बंद।</p>
            {!sub && <div className="msg">आपका उपकेंद्र अभी तय नहीं है। एडमिन से तय करवाएं।</div>}
            <div className="grid3">{ro('DISCOM', sub?.discom)}{ro('ज़ोन', sub?.zone)}{ro('सर्कल', sub?.circle)}{ro('डिवीजन', sub?.division)}{ro('उपखंड', sub?.subdivision)}{ro('उपकेंद्र', sub?.name)}</div>
            <div className="grid2">
              <div className="card2"><small>अवर अभियन्ता (अपने आप)</small><b>{je?.full_name || '— तय नहीं'}</b><small>{je?.phone || ''}</small></div>
              <div className="card2"><small>लाइनमैन (लॉगिन यूज़र)</small><b>{profile.full_name}</b><small>{profile.phone || 'मो०नं० दर्ज नहीं'}</small></div>
            </div>
            <p className="note">समय और दिनांक जमा करते समय सिस्टम खुद दर्ज करेगा।</p>
          </>
        )}

        {step === 2 && (
          <>
            <h2>शटडाउन का विवरण</h2>
            <label>फीडर
              <select value={feederId} disabled={!!pid} onChange={(e) => setFeederId(e.target.value)} style={{ width: '100%' }}>
                <option value="">— फीडर चुनें —</option>
                {openFeeders.map((f) => {
                  const o = openMap[f.id];
                  const taken = o && !(pid && f.id === feederId);
                  return <option key={f.id} value={f.id} disabled={!!taken}>{f.name} ({f.area}){taken ? ` — ${o.mine ? 'आपका ड्राफ़्ट खुला है' : `permit खुला: ${o.by_name}`}` : ''}</option>;
                })}
              </select></label>
            <label>शटडाउन लिये जाने का कारण<input value={d.reason} onChange={(e) => setD({ ...d, reason: e.target.value })} /></label>
            <div className="lb">विभव (वोल्टेज) स्तर जहां कार्य करना है</div>
            <div className="vt">{[['v33', '33KV'], ['v11', '11KV'], ['lt', 'LT']].map(([k, l]) => (
              <label key={k}><input type="checkbox" checked={!!d[k]} onChange={(e) => setD({ ...d, [k]: e.target.checked })} /> {l}</label>))}</div>
            {mates.length > 0 && <><div className="lb" style={{ marginTop: 10 }}>क्रू के साथी लाइनमैन {pid && '(permit बनने के बाद बदला नहीं जा सकता)'}</div>
              {mates.map((m) => <label key={m.id} className="chk"><input type="checkbox" disabled={!!pid} checked={crew.includes(m.id)}
                onChange={(e) => setCrew(e.target.checked ? [...crew, m.id] : crew.filter((x) => x !== m.id))} /> {m.full_name}</label>)}</>}
          </>
        )}

        {step === 3 && (
          <>
            <h2>सुरक्षा जॉच सूची और उपकरण</h2>
            <p className="note">हर प्रश्न पर ✓ (हाँ) या ✗ (नहीं) चुनें। एस०एस०ओ० वाला कॉलम बाद में वही भरेगा।</p>
            <ChecklistTable decl={decl} canDecl onDecl={setDecl} hideVer />
          </>
        )}

        {step === 4 && (
          <>
            <h2>फोटो</h2>
            <p className="note">साक्ष्य के लिए फोटो जोड़ें, जैसे ब्रेकर रैकआउट पोजीशन और शटडाउन प्लेट। अर्थिंग की फोटो बाद के चरण में ली जाएगी।</p>
            <div className="filters">
              <label>फोटो की श्रेणी<select value={label} onChange={(e) => setLabel(e.target.value)}>{LABELS.map((l) => <option key={l} value={l}>{l}</option>)}</select></label>
              <label>फोटो चुनें / खींचें<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={upload} /></label>
            </div>
            <div className="thumbs">{d.photos.map((x) => (
              <div key={x.path}>{urls[x.path] && <img src={urls[x.path]} alt={x.label} />}<small>{x.label}</small>
                <button className="btn sm alt" onClick={() => removePhoto(x.path)}>हटाएं</button></div>))}</div>
          </>
        )}

        {step === 5 && (
          <>
            <h2>समीक्षा और जमा</h2>
            <div className="scroll"><table><tbody>
              {[['उपकेंद्र', `${sub?.name} (${sub?.subdivision})`], ['अवर अभियन्ता', `${je?.full_name || '—'} ${je?.phone || ''}`], ['लाइनमैन', `${profile.full_name} ${profile.phone || ''}`],
                ['फीडर', feeder?.name], ['कारण', d.reason], ['वोल्टेज', volt], ['क्रू', `${1 + crew.length} लाइनमैन`],
                ['जॉच सूची', gap(decl, decl) ? 'अधूरी या ✗' : 'सभी ✓'], ['फोटो', `${d.photos.length}`]].map(([a, b]) => <tr key={a}><td className="n">{a}</td><td className="l">{b}</td></tr>)}
            </tbody></table></div>
            <p className="note">जमा करने पर एस०एस०ओ० को सत्यापन के लिए जाएगा। समय और दिनांक सिस्टम दर्ज करेगा।</p>
          </>
        )}

        <div className="actions">
          <button className="btn alt" disabled={busy} onClick={saveDraft}>ड्राफ़्ट सहेजें</button>
          <div>
            {step > 1 && <button className="btn alt" disabled={busy} onClick={() => { setErr(''); setStep(step - 1); }}>पीछे</button>}
            {step < 5 ? <button className="btn" disabled={busy} onClick={next}>आगे</button> : <button className="btn" disabled={busy} onClick={submit}>सत्यापन के लिए जमा करें</button>}
          </div>
        </div>
      </section>
    </>
  );
}
