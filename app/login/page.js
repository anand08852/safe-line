'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/Auth';

export default function Login() {
  const { user } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' });
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) router.replace('/'); }, [user, router]);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg({ t: '', ok: false });
    const { error, data } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email: /^\d{10}$/.test(f.email.trim()) ? `${f.email.trim()}@safeline.app` : f.email.trim(), password: f.password })
      : await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name, phone: f.phone } } });
    setBusy(false);
    if (error) return setMsg({ t: error.message, ok: false });
    if (mode === 'up' && !data.session)
      setMsg({ t: 'खाता बन गया। ईमेल की पुष्टि करके लॉगिन करें। एस०एस०ओ० या कंट्रोल रूम की भूमिका एडमिन देगा।', ok: true });
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
    <div className="brand center"><div className="logo">SL</div><b>सेफ़ लाइन</b></div>
    <form className="panel narrow" onSubmit={submit}>
      <h2>{mode === 'in' ? 'लॉगिन' : 'नया खाता'}</h2>
      {mode === 'up' && <label>पूरा नाम<input required value={f.name} onChange={set('name')} /></label>}
      {mode === 'up' && <label>मोबाइल नंबर<input type="tel" required value={f.phone} onChange={set('phone')} /></label>}
      <label>{mode === 'in' ? 'मोबाइल (लॉगिन ID) या ईमेल' : 'ईमेल'}<input type={mode === 'in' ? 'text' : 'email'} required value={f.email} onChange={set('email')} autoComplete="email" /></label>
      <label>पासवर्ड<input type="password" required minLength={6} value={f.password} onChange={set('password')} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></label>
      {msg.t && <div className={`msg ${msg.ok ? 'ok' : ''}`} role="alert">{msg.t}</div>}
      <button className="btn" disabled={busy}>{mode === 'in' ? 'लॉगिन करें' : 'खाता बनाएं'}</button>
      <button type="button" className="btn alt" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {mode === 'in' ? 'नया खाता बनाएं' : 'लॉगिन पर जाएं'}
      </button>
    </form>
    </>
  );
}
