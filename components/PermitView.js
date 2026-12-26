'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { ChecklistTable } from '@/components/Checklist';
import { SafetyBadges } from '@/components/SafetyBadges';
import { gap, ROLE_LABEL } from '@/lib/checklist';
import { tr } from '@/lib/lang';
import { loc } from '@/lib/lang';

const STEPS = [['requested', 'घोषणा'], ['verify', 'सत्यापन'], ['shutdown', 'अर्थिंग'], ['earthed', 'तैयार'], ['work', 'काम'], ['done', 'क्लोज़र']];
const FIELDS = [['sub', 'उपकेंद्र का नाम'], ['je', 'अवर अभियन्ता का नाम'], ['jeMob', 'अवर अभियन्ता का मो०नं०', 'tel'], ['lm', 'लाइनमैन का नाम (हस्ताक्षर)'], ['lmMob', 'लाइनमैन का मो०नं०', 'tel']];
const BUCKET = 'earthing-photos';
const where = () => new Promise((res) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((x) => res({ lat: x.coords.latitude, lng: x.coords.longitude }), () => res({}), { timeout: 8000, enableHighAccuracy: true })
  : res({}));

export default function PermitView({ id, submitted }) {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [p, setP] = useState(null);
  const [crew, setCrew] = useState([]);
  const [d, setD] = useState(null);         // संपादन का मसौदा
  const [photo, setPhoto] = useState(null); // {path,url}
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState(null); // फीडर चार्ज का कोड (केवल क्रू को दिखता है)
  const [decision, setDecision] = useState(null); // एस०एस०ओ०: 'return' (सुधार के लिए लौटाएं) या 'reject' (अस्वीकृत)
  const [remark, setRemark] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('permits').select('*, feeders(name,area,state)').eq('id', id).single();
    if (error) return setErr(error.message);
    setP(data);
    const c = await supabase.from('permit_crew').select('lineman_id,safe_confirmed_at,profiles(full_name)').eq('permit_id', id);
    setCrew(c.data ?? []);
    if (['done', 'closed'].includes(data.status)) {
      const o = await supabase.from('handback_otps').select('code,expires_at').eq('permit_id', id).maybeSingle();
      setOtp(o.data ?? null);
    } else setOtp(null);
  }, [id]);

  useEffect(() => {
    load();
    const ch = supabase.channel(`permit-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permits', filter: `id=eq.${id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permit_crew', filter: `permit_id=eq.${id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feeders' }, load)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [load, id]);

  // चरण बदलने पर ही मसौदा रीसेट हो (चेक-इन जैसे अपडेट से टाइप किया हुआ न मिटे)
  useEffect(() => {
    if (p) setD({ form: { v11: true, lm: profile?.full_name || '', ...p.form }, decl: p.decl, ver: p.ver, sso: { name: profile?.full_name || '', ...p.sso } });
  }, [p?.status, profile?.full_name]); // eslint-disable-line

  useEffect(() => {
    if (!p?.earthing_photo_path) return;
    supabase.storage.from(BUCKET).createSignedUrl(p.earthing_photo_path, 3600)
      .then(({ data }) => data && setPhoto({ path: p.earthing_photo_path, url: data.signedUrl }));
  }, [p?.earthing_photo_path]);

  async function patch(values) {
    setBusy(true); setErr(''); setInfo('');
    const { error } = await supabase.from('permits').update(values).eq('id', id).select('id').single();
    setBusy(false);
    if (error) setErr(error.message); else load();
  }
  async function upload(e) {
    const file = e.target.files?.[0]; if (!file) return;
    setBusy(true); setErr('');
    const path = `${id}/${Date.now()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'image/jpeg' });
    setBusy(false);
    if (error) return setErr(error.message);
    setPhoto({ path, url: URL.createObjectURL(file) });
  }
  async function checkin() {
    setBusy(true); const loc = await where();
    const { error } = await supabase.from('checkins').insert({ permit_id: id, ...loc });
    setBusy(false); setErr(error?.message ?? ''); if (!error) { setInfo('चेक-इन दर्ज हो गया।'); load(); }
  }
  async function sos() {
    const loc = await where();
    const { error } = await supabase.from('sos_alerts').insert({ permit_id: id, ...loc });
    setErr(error?.message ?? ''); if (!error) setInfo('🚨 SOS भेज दिया गया। कंट्रोल रूम और एस०एस०ओ० को लोकेशन सहित अलर्ट गया है।');
  }
  async function decide() {
    if (remark.trim().length < 5) return setErr('कुल टिप्पणी (कम से कम 5 अक्षर) जरूरी है।');
    await patch({ status: decision === 'return' ? 'requested' : 'rejected', sso_remark: remark.trim() });
    setDecision(null); setRemark('');
  }
  async function removeDraft() {
    if (!confirm(tr('इस ड्राफ़्ट को हटाएं?'))) return;
    const { error } = await supabase.rpc('cancel_draft', { pid: id });
    if (error) setErr(error.message); else router.push('/');
  }
  async function newCode() {
    setErr('');
    const { error } = await supabase.rpc('new_handback_otp', { pid: id });
    if (error) setErr(error.message); else load();
  }
  async function confirmSafe() {
    const { error } = await supabase.from('permit_crew').update({ safe_confirmed_at: new Date().toISOString() })
      .eq('permit_id', id).eq('lineman_id', user.id).select('permit_id').single();
    setErr(error?.message ?? ''); if (!error) load();
  }
  const check = (msg) => { setErr(msg); return !msg; };

  useEffect(() => {
    if (p?.status === 'requested' && profile?.role === 'lineman' && crew.some((c) => c.lineman_id === user?.id)) router.replace(`/shutdown/?id=${id}`);
  }, [p?.status, profile?.role, crew]); // eslint-disable-line

  if (!p || !d) return <p className="pad">{err || 'लोड हो रहा है…'}</p>;
  const isL = profile?.role === 'lineman' && crew.some((c) => c.lineman_id === user.id);
  const isS = profile?.role === 'sso';
  const idx = STEPS.findIndex((s) => s[0] === p.status);
  const setForm = (k, v) => setD({ ...d, form: { ...d.form, [k]: v } });
  const editForm = p.status === 'requested' && isL;
  const mins = p.last_checkin_at ? Math.floor((Date.now() - new Date(p.last_checkin_at)) / 60000) : 0;
  const me = crew.find((c) => c.lineman_id === user.id);
  const showOtp = isL && ['done', 'closed'].includes(p.status) && p.feeders?.state !== 'charged';
  const otpCard = showOtp && (
    <div className="msg warn" style={{ marginTop: 12 }}>
      <b>फीडर चार्ज करने का कोड</b>
      {otp ? (
        <>
          <div style={{ fontSize: '2.2rem', fontWeight: 800, letterSpacing: '.3em', margin: '6px 0' }}>{otp.code}</div>
          <div className="note">{new Date(otp.expires_at) > new Date() ? `मान्य: ${new Date(otp.expires_at).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' })}` : 'समय-सीमा खत्म'}। यह कोड एस०एस०ओ० को बताएं। इसके बिना फीडर चार्ज नहीं होगा।</div>
        </>
      ) : <div className="note">कोड अभी बना नहीं है।</div>}
      <button className="btn sm alt" disabled={busy} onClick={newCode}>नया कोड बनाएं</button>
    </div>
  );

  return (
    <div className="panel">
      <h2>{p.feeders?.name}: {p.feeders?.area}</h2>
      <div className="pid">Permit ID: {p.permit_no ? <b>{p.permit_no}</b> : <span className="note">ड्राफ़्ट: जमा करने पर ID बनेगी</span>}</div>
      {p.status !== 'rejected' && <ol className="steps">{STEPS.map((s, i) => <li key={s[0]} className={i < idx ? 'done' : i === idx ? 'now' : ''}>{s[1]}</li>)}</ol>}
      <SafetyBadges state={p.feeders?.state} />
      {submitted && p.permit_no && <div className="msg ok">जमा हो गया। एस०एस०ओ० सत्यापन की प्रतीक्षा है। अपनी Permit ID नोट कर लें: <b>{p.permit_no}</b></div>}
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      {info && <div className="msg ok">{info}</div>}
      <p className="note">क्रू: {crew.map((c) => c.profiles?.full_name || '—').join(', ')}</p>
      {['shutdown', 'earthed', 'work', 'done'].includes(p.status) && !isL && (
        <div className="msg warn">यह कदम केवल इस permit के क्रू का लाइनमैन कर सकता है। आपकी भूमिका: {ROLE_LABEL[profile?.role]}</div>
      )}
      {p.status === 'verify' && !isS && <div className="msg warn">यह permit एस०एस०ओ० के सत्यापन की प्रतीक्षा में है।</div>}
      {p.status === 'requested' && p.permit_no && p.sso_remark && <div className="msg warn">एस०एस०ओ० ने सुधार के लिए लौटाया है। टिप्पणी: {p.sso_remark}</div>}
      {profile?.role === 'admin' && p.status === 'requested' && <button className="btn sm alt" onClick={removeDraft}>ड्राफ़्ट हटाएं</button>}

      {['requested', 'verify'].includes(p.status) && (
        <>
          {p.status === 'requested' && <p>{isL ? 'लाइनमैन: फॉर्म भरें और हर प्रश्न पर ✓ या ✗ चुनें।' : 'यह ड्राफ़्ट है, लाइनमैन ने अभी जमा नहीं किया।'}</p>}
          {p.status === 'verify' && isS && <p>एस०एस०ओ०: हर प्रश्न की मौके पर जांच करके ✓ या ✗ चुनें, फिर हस्ताक्षर करें।</p>}
          <div className="frm">
            {FIELDS.map(([k, l, t]) => (
              <label key={k}>{l}<input type={t || 'text'} value={d.form[k] || ''} disabled={!editForm} onChange={(e) => setForm(k, e.target.value)} /></label>
            ))}
            <label className="w">शटडाउन लिये जाने का कारण<input value={d.form.reason || ''} disabled={!editForm} onChange={(e) => setForm('reason', e.target.value)} /></label>
            <div className="w"><div className="lb">विभव (वोल्टेज) स्तर जहां कार्य करना है</div>
              <div className="vt">{[['v33', '33KV'], ['v11', '11KV'], ['lt', 'LT']].map(([k, l]) => (
                <label key={k}><input type="checkbox" checked={!!d.form[k]} disabled={!editForm} onChange={(e) => setForm(k, e.target.checked)} /> {l}</label>
              ))}</div></div>
          </div>
          <ChecklistTable decl={d.decl} ver={d.ver} canDecl={editForm} canVer={p.status === 'verify' && isS}
            hideVer={!(p.status === 'verify' && isS)}
            onDecl={(v) => setD({ ...d, decl: v })} onVer={(v) => setD({ ...d, ver: v })} />
          {p.status === 'requested' && isL && (
            <button className="btn" disabled={busy} onClick={() => check(gap(d.decl, d.decl)) && patch({ form: d.form, decl: d.decl, status: 'verify' })}>घोषणा जमा करें</button>
          )}
          {p.status === 'verify' && isS && (
            <>
              <div className="frm sig">
                <label>एस०एस०ओ० का नाम (हस्ताक्षर)<input value={d.sso.name || ''} disabled={!isS} onChange={(e) => setD({ ...d, sso: { ...d.sso, name: e.target.value } })} /></label>
                <label>एस०एस०ओ० का मो०नं०<input type="tel" value={d.sso.mob || ''} disabled={!isS} onChange={(e) => setD({ ...d, sso: { ...d.sso, mob: e.target.value } })} /></label>
              </div>
              <p className="note">शटडाउन का समय और दिनांक सत्यापन के क्षण सर्वर खुद दर्ज करेगा।</p>
              {decision && (
                <label style={{ display: 'block' }}>कुल टिप्पणी (अस्वीकार / सुधार के लिए अनिवार्य)
                  <textarea rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="कारण लिखें (कम से कम 5 अक्षर)" />
                </label>
              )}
              <div>
                <button className="btn" disabled={busy} onClick={() => { setDecision(null); check(gap(d.ver, d.decl)) && patch({ ver: d.ver, sso: d.sso, status: 'shutdown' }); }}>सत्यापित करें, शटडाउन दें</button>
                <button className="btn alt" aria-pressed={decision === 'return'} disabled={busy} onClick={() => { setErr(''); setDecision('return'); }}>सुधार के लिए लौटाएं</button>
                <button className="btn alt" aria-pressed={decision === 'reject'} disabled={busy} onClick={() => { setErr(''); setDecision('reject'); }}>अस्वीकृत करें</button>
              </div>
              {decision && (
                <div>
                  <button className="btn sos" disabled={busy} onClick={decide}>{decision === 'return' ? 'लौटाने की पुष्टि करें' : 'अस्वीकार की पुष्टि करें'}</button>
                  <button className="btn alt" onClick={() => { setDecision(null); setRemark(''); }}>रद्द</button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {p.status === 'rejected' && (
        <>
          <div className="msg" role="alert">यह permit एस०एस०ओ० ने अस्वीकृत कर दिया है।</div>
          <p>एस०एस०ओ० की टिप्पणी: <b>{p.sso_remark}</b></p>
        </>
      )}

      {p.status === 'shutdown' && (
        <>
          <div className="msg ok">शटडाउन: {new Date(p.shutdown_at).toLocaleString(loc())}। उपकेंद्र {p.form.sub}, एस०एस०ओ० {p.sso.name}।</div>
          <p>काम से पहले की जांच:</p>
          <label className="chk"><input type="checkbox" disabled={!isL} checked={!!d.tester} onChange={(e) => setD({ ...d, tester: e.target.checked })} /> टेस्टर से लाइन डेड जांची</label>
          <label className="chk"><input type="checkbox" disabled={!isL} checked={!!d.rod} onChange={(e) => setD({ ...d, rod: e.target.checked })} /> दोनों तरफ अर्थिंग रॉड लगाई</label>
          <label className="chk">अर्थिंग की फोटो
            <input type="file" accept="image/*" capture="environment" disabled={!isL || busy} onChange={upload} /></label>
          {photo && <img className="photo" src={photo.url} alt="अर्थिंग की फोटो" />}
          <button className="btn" disabled={busy || !isL}
            onClick={() => check(!d.tester || !d.rod || !photo ? 'लाइन डेड जांच, अर्थिंग रॉड और फोटो, तीनों जरूरी हैं।' : '') && patch({ tester_ok: true, rod_ok: true, earthing_photo_path: photo.path, status: 'earthed' })}>अर्थिंग की पुष्टि करें</button>
        </>
      )}

      {p.status === 'earthed' && (
        <>
          <div className="msg ok">फीडर शटडाउन और अर्थेड है। अब काम सुरक्षित रूप से शुरू हो सकता है।</div>
          {photo && <img className="photo" src={photo.url} alt="अर्थिंग की फोटो" />}
          <button className="btn" disabled={busy || !isL} onClick={() => patch({ status: 'work' })}>काम शुरू करें</button>
        </>
      )}

      {p.status === 'work' && (
        <>
          <div className={`msg ${mins > 30 ? '' : 'warn'}`}>पिछला चेक-इन {mins} मिनट पहले{mins > 30 ? '। देर हो चुकी है, कंट्रोल रूम को दिख रहा है।' : '।'}</div>
          <button className="btn" disabled={busy || !isL} onClick={checkin}>चेक-इन करें</button>
          <button className="btn sos" disabled={!isL} onClick={sos}>SOS</button>
          <button className="btn alt" disabled={busy || !isL} onClick={() => patch({ status: 'done' })}>काम पूरा, अर्थिंग हटाई</button>
        </>
      )}

      {p.status === 'done' && (
        <>
          <p>फीडर चार्ज होने से पहले हर लाइनमैन अपनी सुरक्षा की पुष्टि करे:</p>
          {crew.map((c) => <div key={c.lineman_id} className="chk">{c.safe_confirmed_at ? '✅' : '⬜'} {c.profiles?.full_name || '—'}</div>)}
          {me && !me.safe_confirmed_at && <button className="btn alt" onClick={confirmSafe}>मैं सुरक्षित हूं</button>}
          <button className="btn" disabled={busy || !isL} onClick={() => patch({ status: 'closed' })}>Permit बंद करें</button>
          {otpCard}
        </>
      )}

      {p.status === 'closed' && (
        <>
          <div className="msg ok">{p.feeders?.state === 'charged' ? 'Permit बंद हो चुका है। फीडर चार्ज हो चुका है।' : showOtp ? 'Permit बंद हो चुका है। फीडर चार्ज करने के लिए एस०एस०ओ० को नीचे का कोड बताएं।' : 'Permit बंद हो चुका है। अब एस०एस०ओ० फीडर चार्ज कर सकता है।'}</div>
          {otpCard}
        </>
      )}
    </div>
  );
}
