'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ROLE_LABEL } from '@/lib/checklist';
import { LangSwitch } from '@/components/Lang';

const Ctx = createContext({ user: null, profile: null });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const onLogin = path.replace(/\/$/, '') === '/login'; // स्थिर साइट में पता '/login/' होता है

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) { setProfile(null); return; }
    supabase.from('profiles').select('*').eq('id', user.id).single().then(({ data }) => setProfile(data));
  }, [user?.id]);

  useEffect(() => {
    if (ready && !user && !onLogin) router.replace('/login');
  }, [ready, user, onLogin, router]);

  if (!ready) return <p className="pad">लोड हो रहा है…</p>;
  if (!user && !onLogin) return null;
  return <Ctx.Provider value={{ user, profile }}>{children}</Ctx.Provider>;
}

const ICON = {
  bar: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  bell: 'M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  alert: 'M12 3 2 20h20zM12 10v5M12 18h.01',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M9 9h.01',
  plus: 'M12 5v14M5 12h14',
  map: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2',
  tree: 'M4 4h6v5H4zM14 4h6v5h-6zM9 15h6v5H9zM7 9v3h10V9M12 12v3',
};

export function Shell({ children }) {
  const { user, profile } = useAuth();
  const path = usePathname();
  const [sos, setSos] = useState(0);
  const [pend, setPend] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const t = localStorage.getItem('theme');
    if (t) document.documentElement.dataset.theme = t;
    setDark(t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);
  function toggleTheme() { const t = dark ? 'light' : 'dark'; setDark(!dark); document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); }
  const role = profile?.role;

  useEffect(() => {
    if (!user) return;
    const load = () => {
      supabase.from('sos_alerts').select('id', { count: 'exact', head: true }).is('resolved_at', null).then(({ count }) => setSos(count ?? 0));
      if (role === 'sso' || role === 'admin') supabase.from('permits').select('id', { count: 'exact', head: true }).eq('status', 'verify').then(({ count }) => setPend(count ?? 0));
    };
    load();
    const ch = supabase.channel('shell-counts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_alerts' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id, role]);

  if (!user) return <main className="auth"><div style={{ maxWidth: 220, marginLeft: 'auto' }}><LangSwitch /></div>{children}</main>;
  const staff = ['je', 'sso', 'control_room', 'admin'].includes(role);
  const nav = [['/', 'डैशबोर्ड', 'bar']];
  const hist = ['/history', 'शटडाउन इतिहास', 'clock'], evid = ['/evidence', 'फोटो / साक्ष्य', 'image'];
  if (role === 'sso') nav.push({ sec: 'शटडाउन प्रबंधन' }, ['/sso/pending', 'सत्यापन लंबित', 'clock'], hist, ['/sso/exceptions', 'अपवाद', 'alert'], evid);
  if (role === 'lineman') nav.push({ sec: 'शटडाउन प्रबंधन' }, ['/shutdown/', 'नया शटडाउन', 'plus'], ['/lineman/my', 'मेरे शटडाउन', 'list'], hist, evid);
  if (role === 'je') nav.push({ sec: 'शटडाउन प्रबंधन' }, hist, ['/sso/exceptions', 'अपवाद', 'alert']);
  if (role === 'admin') nav.push({ sec: 'शटडाउन प्रबंधन' }, ['/sso/pending', 'सत्यापन लंबित', 'clock'], hist, ['/sso/exceptions', 'अपवाद', 'alert'], evid, ['/reports', 'रिपोर्ट', 'file'], ['/analytics', 'विश्लेषण', 'bar']);
  if (staff) nav.push(['/map/', 'लाइव नक्शा', 'map']);
  nav.push(['/emergency', 'आपातकाल (SOS)', 'bell']);
  if (staff) nav.push(['/audit', 'ऑडिट लॉग', 'file']);
  if (role === 'admin') nav.push({ sec: 'प्रशासन' }, ['/admin/master', 'मास्टर डेटा', 'tree'], ['/admin/users', 'प्रशासन', 'gear']);
  const active = (h) => (h === '/shutdown/' ? path.startsWith('/shutdown') : h === '/' ? path === '/' || path.startsWith('/permit') : path.startsWith(h));
  const badge = { '/emergency': sos, '/sso/pending': pend };

  return (
    <div className={`app ${collapsed ? 'collapsed' : ''}`}>
      <aside>
        <div className="brand"><div className="logo">SL</div><b>सेफ़ लाइन</b>
          <button onClick={() => setCollapsed(!collapsed)} aria-label="मेनू छोटा या बड़ा करें">‹</button></div>
        <nav aria-label="मुख्य मेनू">
          {nav.map((n) => n.sec ? <div key={n.sec} className="navsec lbl">{n.sec}</div> : (
            <Link key={n[0]} href={n[0]} aria-current={active(n[0]) ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[n[2]]} /></svg><span className="lbl">{n[1]}</span>
              {badge[n[0]] > 0 && <span className="badge">{badge[n[0]]}</span>}
            </Link>
          ))}
        </nav>
        <div className="foot">
          <div className="pill">{profile?.full_name || user.email}<small>{ROLE_LABEL[role] || '…'}</small></div>
          <LangSwitch />
          <label className="togg"><span>डार्क मोड</span><input type="checkbox" role="switch" checked={dark} onChange={toggleTheme} /></label>
          <button className="btn alt sm" onClick={() => supabase.auth.signOut()}>लॉग आउट</button>
        </div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
