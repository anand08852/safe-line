'use client';
import { useAdminData, Filters } from '@/components/AdminData';
import { LineChart, BarList } from '@/components/Charts';
import { itemName } from '@/lib/analytics';

export default function Analytics() {
  const { data, list: all, err, f, setF, reset } = useAdminData();
  const list = all.filter((p) => p.permit_no); // ड्राफ़्ट विश्लेषण में नहीं
  // साप्ताहिक औसत अनुपालन (पिछले 10 सप्ताह)
  const wk = Array.from({ length: 10 }, (_, i) => { const s = new Date(Date.now() - (9 - i) * 7 * 864e5); return s; });
  const trend = wk.map((s) => {
    const e = new Date(s.getTime() + 7 * 864e5);
    const ps = list.filter((p) => { const t = new Date(p.created_at); return t >= s && t < e; });
    return { x: `${String(s.getDate()).padStart(2, '0')}/${String(s.getMonth() + 1).padStart(2, '0')}`, y: ps.length ? Math.round(ps.reduce((a, p) => a + p.comp, 0) / ps.length) : 0 };
  });
  const cnt = {};
  list.forEach((p) => p.fails.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; }));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ k: itemName(k).slice(0, 28), v }));
  // लाइनमैन-वार
  const lm = {};
  list.forEach((p) => { const r = (lm[p.lm] ||= { n: 0, ex: 0, c: 0 }); r.n++; r.c += p.comp; if (p.fails.length) r.ex++; });
  const lrows = Object.entries(lm).sort((a, b) => b[1].n - a[1].n).slice(0, 10);
  // एस०एस०ओ० सत्यापन में लगा समय
  const ev = {}; (data?.a || []).forEach((a) => { const id = a.details?.permit; if (id) (ev[id] ||= []).push(a); });
  const ids = new Set(list.map((p) => p.id)), sso = {};
  Object.entries(ev).forEach(([id, es]) => {
    if (!ids.has(id)) return;
    es.forEach((e, i) => {
      if (e.action !== 'permit_verify') return;
      const dec = es.slice(i + 1).find((x) => x.action === 'permit_shutdown' || x.action === 'permit_returned' || x.action === 'permit_rejected');
      if (!dec) return;
      const n = data.pm[dec.actor]?.full_name || '—'; const r = (sso[n] ||= { n: 0, h: 0 });
      r.n++; r.h += (new Date(dec.created_at) - new Date(e.created_at)) / 36e5;
    });
  });
  return (
    <>
      <h1>विश्लेषण</h1>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <Filters data={data} f={f} setF={setF} reset={reset} />
      <div className="two">
        <section className="panel"><b>औसत अनुपालन % — साप्ताहिक रुझान</b><LineChart points={trend} max={100} unit="" /></section>
        <section className="panel"><b>शीर्ष अपवाद</b><p className="note">सबसे ज़्यादा ✗ वाले प्रश्न</p><BarList items={top} empty="चुने फ़िल्टर में कोई अपवाद नहीं, दिखाने को कुछ नहीं।" /></section>
        <section className="panel scroll"><b>लाइनमैन-वार प्रदर्शन</b> <span className="note">मात्रा में शीर्ष 10</span>
          <table><thead><tr><th className="l">लाइनमैन</th><th>शटडाउन</th><th>अपवाद के साथ</th><th>औसत अनुपालन</th></tr></thead>
            <tbody>{lrows.length === 0 && <tr><td colSpan={4} className="z">कोई रिकॉर्ड नहीं।</td></tr>}
              {lrows.map(([n, r]) => <tr key={n}><td className="n">{n}</td><td>{r.n}</td><td>{r.ex}</td><td>{Math.round(r.c / r.n)}%</td></tr>)}</tbody></table></section>
        <section className="panel scroll"><b>एस०एस०ओ० सत्यापन में लगा समय</b> <span className="note">जमा से निर्णय तक औसत घंटे</span>
          <table><thead><tr><th className="l">एस०एस०ओ०</th><th>समीक्षाएं</th><th>औसत समय (घंटे)</th></tr></thead>
            <tbody>{Object.keys(sso).length === 0 && <tr><td colSpan={3} className="z">कोई रिकॉर्ड नहीं।</td></tr>}
              {Object.entries(sso).map(([n, r]) => <tr key={n}><td className="n">{n}</td><td>{r.n}</td><td>{(r.h / r.n).toFixed(1)}</td></tr>)}</tbody></table></section>
      </div>
    </>
  );
}
