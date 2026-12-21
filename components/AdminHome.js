'use client';
import { useAdminData, Filters } from '@/components/AdminData';
import { LineChart, BarList } from '@/components/Charts';
import { CRIT } from '@/lib/analytics';

export function AdminHome() {
  const { data, list, err, f, setF, reset } = useAdminData();
  const today = new Date().toISOString().slice(0, 10);
  const n = (fn) => list.filter(fn).length;
  const returned = new Set((data?.a || []).filter((x) => x.action === 'permit_returned').map((x) => x.details?.permit));
  const OK = ['shutdown', 'earthed', 'work', 'done', 'closed'];
  const cards = [
    ['--blue', 'कुल शटडाउन', list.length, 'चुने फ़िल्टर / अवधि में'],
    ['--blue', 'आज के शटडाउन', n((p) => p.created_at.slice(0, 10) === today), today],
    ['--amber', 'एस०एस०ओ० सत्यापन लंबित', n((p) => p.status === 'verify'), 'एस०एस०ओ० की प्रतीक्षा'],
    ['--green', 'सत्यापित शटडाउन', n((p) => OK.includes(p.status)), 'सफलतापूर्वक सत्यापित'],
    ['--sand', 'अपवाद', n((p) => p.fails.length > 0), 'कम से कम 1 ✗ वाले रिकॉर्ड'],
    ['--red', 'गंभीर सुरक्षा विफलताएं', n((p) => p.fails.some((k) => CRIT.includes(k))), 'उपकरण / ब्रेकर / प्लेट पर ✗'],
    ['--purple', '33 KV शटडाउन', n((p) => p.vol.includes('33KV')), 'उच्च वोल्टेज'],
    ['--purple', '11 KV शटडाउन', n((p) => p.vol.includes('11KV')), 'मध्यम वोल्टेज'],
    ['--purple', 'LT शटडाउन', n((p) => p.vol.split('/').includes('LT')), 'LT स्तर'],
    ['--red', 'लौटाए गए (Rejected)', n((p) => returned.has(p.id)), 'एस०एस०ओ० ने लौटाए'],
    ['--amber', 'सुधार चाहिए', n((p) => p.status === 'requested' && returned.has(p.id)), 'लाइनमैन को वापस भेजे'],
    ['--sand', 'ड्राफ़्ट', n((p) => p.status === 'requested' && !returned.has(p.id)), 'अभी जमा नहीं हुए'],
  ];
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.now() - (29 - i) * 864e5); return d.toISOString().slice(0, 10); });
  const trend = days.map((d) => ({ x: d.slice(8) + '/' + d.slice(5, 7), y: list.filter((p) => p.created_at.slice(0, 10) === d).length }));
  const vd = [['33KV', n((p) => p.vol.includes('33KV'))], ['11KV', n((p) => p.vol.includes('11KV'))], ['LT', n((p) => p.vol.split('/').includes('LT'))]].map(([k, v]) => ({ k, v }));
  return (
    <>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <Filters data={data} f={f} setF={setF} reset={reset} />
      <div className="kpis">{cards.map(([c, t, v, s], i) => <div key={i} className="kpi" style={{ '--c': `var(${c})` }}><span>{t}</span><strong>{v}</strong><small>{s}</small></div>)}</div>
      <h2>डैशबोर्ड चार्ट</h2>
      <div className="two">
        <section className="panel"><b>शटडाउन का रुझान</b><p className="note">पिछले 30 दिन: तारीख बनाम बने शटडाउन</p><LineChart points={trend} max={5} /></section>
        <section className="panel"><b>वोल्टेज का वितरण</b><p className="note">33 kV बनाम 11 kV बनाम LT</p><BarList items={vd} /></section>
      </div>
    </>
  );
}
