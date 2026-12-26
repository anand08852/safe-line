'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';
import { SsoHome } from '@/components/SsoHome';
import { LinemanHome } from '@/components/LinemanHome';
import { SafetyBadges } from '@/components/SafetyBadges';
import { AdminHome } from '@/components/AdminHome';
import { JeHome } from '@/components/JeHome';
import { loc } from '@/lib/lang';

const LABEL = { charged: 'चार्ज्ड', shutdown: 'शटडाउन', earthed: 'अर्थेड', work: 'काम जारी' };
const OVERDUE_MIN = 30; // इतने मिनट चेक-इन न आए तो चेतावनी

export default function Dashboard() {
  const { profile } = useAuth();
  const [feeders, setFeeders] = useState([]);
  const [permits, setPermits] = useState([]);
  const [sos, setSos] = useState([]);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(Date.now());
  const [otpFor, setOtpFor] = useState(null); // किस फीडर के लिए कोड पूछ रहे हैं
  const [otp, setOtp] = useState('');

  const load = useCallback(async () => {
    const [f, p, s] = await Promise.all([
      supabase.from('feeders').select('*').order('name'),
      supabase.from('permits').select('id,feeder_id,status,last_checkin_at,permit_no').not('status', 'in', '(closed,rejected)'),
      supabase.from('sos_alerts').select('id,permits(feeders(name))').is('resolved_at', null),
    ]);
    const e = f.error || p.error || s.error;
    if (e) setErr(e.message);
    setFeeders(f.data ?? []); setPermits(p.data ?? []); setSos(s.data ?? []);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase.channel('dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feeders' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_alerts' }, load)
      .subscribe();
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
  }, [load]);

  const role = profile?.role;
  const count = (s) => feeders.filter((f) => f.state === s).length;
  const kpis = [
    ['--sand', 'कुल फीडर', feeders.length, 'सिस्टम में'],
    ['--red', 'चार्ज्ड', count('charged'), 'लाइन चालू है'],
    ['--amber', 'शटडाउन', count('shutdown'), 'अर्थिंग बाकी'],
    ['--green', 'अर्थेड', count('earthed'), 'काम के लिए तैयार'],
    ['--blue', 'काम जारी', count('work'), 'लाइनमैन फील्ड में'],
    ['--purple', 'खुले Permit', permits.filter((x) => x.permit_no).length, 'अभी चल रहे'],
  ];

  async function charge(id) {
    setErr('');
    const { data, error } = await supabase.rpc('charge_feeder', { fid: id, otp: otp.trim() || null });
    if (error) return setErr(error.message);
    if (data === 'ok') { setOtpFor(null); setOtp(''); load(); return; }
    const m = {
      expired: 'कोड की समय-सीमा खत्म हो गई। लाइनमैन से permit खोलकर "नया कोड बनाएं" दबवाएं।',
      locked: 'बहुत गलत कोशिशें हो चुकी हैं। लाइनमैन से नया कोड बनवाएं।',
      no_code: 'इस फीडर के लिए कोड दर्ज नहीं है। लाइनमैन से permit खोलकर "नया कोड बनाएं" दबवाएं।',
    };
    setErr(String(data).startsWith('wrong:') ? `कोड गलत है। बाकी कोशिशें: ${String(data).split(':')[1]}` : (m[data] || 'चार्ज नहीं हुआ।'));
  }

  return (
    <>
      {sos.length > 0 && (
        <div className="alert" role="alert">
          <div><b>आपातकाल: {sos.length} SOS अलर्ट सक्रिय</b>
            {sos.map((s) => s.permits?.feeders?.name).filter(Boolean).join(', ')}</div>
          <Link href="/emergency">आपातकाल खोलें</Link>
        </div>
      )}
      <div className="head">
        <div><h1>फीडर डैशबोर्ड</h1>
          <p className="note" style={{ margin: 0 }}>{new Date().toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' })} की लाइव स्थिति</p></div>
      </div>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      {role === 'admin' ? <AdminHome /> : role === 'je' ? <JeHome /> : role === 'sso' ? <SsoHome /> : role === 'lineman' ? <LinemanHome /> : (
        <div className="kpis">
          {kpis.map(([c, t, n, sub]) => (
            <div key={t} className="kpi" style={{ '--c': `var(${c})` }}><span>{t}</span><strong>{n}</strong><small>{sub}</small></div>
          ))}
        </div>
      )}
      <section className="panel">
        <h2>फीडर की स्थिति</h2>
        <div className="scroll">
          <table>
            <thead><tr><th className="l">फीडर</th><th className="l">क्षेत्र</th><th>स्थिति</th><th>सुरक्षा संकेत</th><th>Permit</th><th>पिछला चेक-इन</th><th>कार्रवाई</th></tr></thead>
            <tbody>
              {feeders.map((f) => {
                const p = permits.find((x) => x.feeder_id === f.id);
                const mins = p?.last_checkin_at ? Math.floor((now - new Date(p.last_checkin_at)) / 60000) : null;
                const late = p?.status === 'work' && mins > OVERDUE_MIN;
                return (
                  <tr key={f.id}>
                    <td className="n">{f.name}</td>
                    <td className="l">{f.area}</td>
                    <td><span className={`tag t-${f.state}`}>{LABEL[f.state]}</span></td>
                    <td><SafetyBadges state={f.state} compact /></td>
                    <td>{p ? 'खुला' : <span className="z">0</span>}</td>
                    <td>{p?.status === 'work' && mins !== null ? <b style={{ color: late ? 'var(--red)' : undefined }}>{mins} मिनट पहले{late ? ' ⏰' : ''}</b> : <span className="z">—</span>}</td>
                    <td>
                      {p && <Link className="btn sm" href={`/permit/?id=${p.id}`}>Permit खोलें</Link>}
                      {!p && f.state === 'charged' && role === 'lineman' && <Link className="btn sm" href={`/shutdown/?feeder=${f.id}`}>Permit माँगें</Link>}
                      {!p && f.state !== 'charged' && role === 'sso' && (otpFor === f.id
                        ? <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
                            <input style={{ width: 230, minHeight: 42 }} inputMode="numeric" maxLength={6} autoFocus placeholder="लाइनमैन से मिला 6 अंकों का कोड" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                            <button className="btn sm" onClick={() => charge(f.id)}>चार्ज की पुष्टि करें</button>
                            <button className="btn sm alt" onClick={() => { setOtpFor(null); setOtp(''); }}>रद्द</button>
                          </span>
                        : <button className="btn sm" onClick={() => { setOtpFor(f.id); setOtp(''); setErr(''); }}>फीडर चार्ज करें</button>)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="legend">लाल: चार्ज्ड (खतरा) · पीला: शटडाउन, अर्थिंग बाकी · हरा: अर्थेड · नीला: काम जारी</p>
      </section>
    </>
  );
}
