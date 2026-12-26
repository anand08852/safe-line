'use client';
import { useState } from 'react';
import { useAdminData, Filters } from '@/components/AdminData';
import { statusText, fmt } from '@/lib/checklist';
import { EQUIP, itemName, exportCsv } from '@/lib/analytics';

const TABS = [['daily', 'दैनिक शटडाउन रिपोर्ट'], ['comp', 'सुरक्षा अनुपालन रिपोर्ट'], ['equip', 'उपकरण उपलब्धता रिपोर्ट'], ['exc', 'अपवाद रिपोर्ट']];

export default function Reports() {
  const { data, list: all, err, f, setF, reset } = useAdminData();
  const list = all.filter((p) => p.permit_no); // रिपोर्ट में केवल जमा हुए permit
  const [tab, setTab] = useState('daily');
  const jeOf = (sid) => (data?.pr || []).find((x) => x.role === 'je' && x.substation_id === sid)?.full_name || '—';
  const d = (p) => fmt(p.created_at);
  let head = [], rows = [];
  if (tab === 'daily') {
    head = ['Permit ID', 'तारीख', 'उपकेंद्र', 'फीडर', 'वोल्टेज', 'लाइनमैन', 'जेई', 'एस०एस०ओ०', 'स्थिति', 'सुरक्षा स्थिति'];
    rows = list.map((p) => [p.permit_no, d(p), p.su?.name, p.fe?.name, p.vol, p.lm, jeOf(p.su?.id), p.sso || '—', statusText(p), p.fails.length ? 'अपवाद' : 'ठीक']);
  } else if (tab === 'comp') {
    head = ['Permit ID', 'तारीख', 'फीडर', 'लाइनमैन', 'अनुपालन %', '✗ वाले प्रश्न'];
    rows = list.map((p) => [p.permit_no, d(p), p.fe?.name, p.lm, `${p.comp}%`, p.fails.map(itemName).join('; ') || '—']);
  } else if (tab === 'equip') {
    head = ['उपकरण', 'उपलब्ध (✓)', 'उपलब्ध नहीं (✗)', 'उत्तर बाकी', 'उपलब्धता %'];
    rows = EQUIP.map((k) => {
      const y = list.filter((p) => p.decl?.[k] === 'y').length, n = list.filter((p) => p.decl?.[k] === 'n').length;
      return [itemName(k), y, n, list.length - y - n, y + n ? `${Math.round((100 * y) / (y + n))}%` : '—'];
    });
  } else {
    head = ['Permit ID', 'तारीख', 'फीडर', 'लाइनमैन', 'अपवाद', 'स्थिति'];
    rows = list.filter((p) => p.fails.length).map((p) => [p.permit_no, d(p), p.fe?.name, p.lm, p.fails.map(itemName).join('; '), statusText(p)]);
  }
  return (
    <>
      <h1>रिपोर्ट</h1>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <Filters data={data} f={f} setF={setF} reset={reset} />
      <div className="tabs">{TABS.map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      <section className="panel">
        <div className="head"><div><h2 style={{ margin: 0 }}>{TABS.find((t) => t[0] === tab)[1]}</h2><p className="note" style={{ margin: 0 }}>{rows.length} रिकॉर्ड</p></div>
          <button className="btn alt sm" disabled={!rows.length} onClick={() => exportCsv(`${tab}-report.csv`, head, rows)}>⬇ CSV निर्यात</button></div>
        <div className="scroll"><table>
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={head.length} className="z">कोई रिकॉर्ड नहीं।</td></tr>}
            {rows.slice(0, 500).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={j === 0 ? 'n' : ''}>{c ?? '—'}</td>)}</tr>)}
          </tbody>
        </table></div>
        {rows.length > 500 && <p className="note">स्क्रीन पर पहले 500 दिख रहे हैं, CSV में सभी आएंगे।</p>}
      </section>
    </>
  );
}
