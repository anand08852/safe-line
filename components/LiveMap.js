'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import 'leaflet/dist/leaflet.css';
import { supabase } from '@/lib/supabase';
import { STATUS_LABEL, fmt } from '@/lib/checklist';
import { tr } from '@/lib/lang';

const LATE_MIN = 30;
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function LiveMap() {
  const box = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const LRef = useRef(null);
  const fitted = useRef(false);
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const [p, c, s, f, pr] = await Promise.all([
      supabase.from('permits').select('id,feeder_id,status,requested_by').in('status', ['earthed', 'work', 'done']),
      supabase.from('checkins').select('permit_id,lat,lng,created_at').not('lat', 'is', null).order('created_at', { ascending: false }).limit(1500),
      supabase.from('sos_alerts').select('permit_id,lat,lng,created_at').is('resolved_at', null),
      supabase.from('feeders').select('id,name'),
      supabase.from('profiles').select('id,full_name'),
    ]);
    const e = [p, c, s, f, pr].find((x) => x.error);
    if (e) return setErr(e.error.message);
    const fn = Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name]));
    const nm = Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name]));
    const last = {}; (c.data ?? []).forEach((x) => { if (!last[x.permit_id]) last[x.permit_id] = x; });
    const sos = {}; (s.data ?? []).forEach((x) => { if (x.lat != null) sos[x.permit_id] = x; });
    setRows((p.data ?? []).map((pm) => {
      const pt = sos[pm.id] || last[pm.id];
      const late = pm.status === 'work' && pt && Date.now() - new Date(pt.created_at) > LATE_MIN * 60000;
      return { id: pm.id, feeder: fn[pm.feeder_id], who: nm[pm.requested_by] || '—', status: pm.status,
        lat: pt?.lat ?? null, lng: pt?.lng ?? null, at: pt?.created_at, kind: sos[pm.id] ? 'sos' : late ? 'late' : 'ok' };
    }));
  }, []);

  useEffect(() => {
    load();
    const ch = supabase.channel('live-map')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'checkins' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_alerts' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'permits' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);

  // नक्शा (Leaflet केवल ब्राउज़र में लोड होता है)
  useEffect(() => {
    let dead = false;
    (async () => {
      const mod = await import('leaflet');
      const L = mod.default || mod;
      if (dead || !box.current || mapRef.current) return;
      LRef.current = L;
      const map = L.map(box.current).setView([25.5, 82.5], 7);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map; setReady(true);
    })();
    return () => { dead = true; if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } };
  }, []);

  useEffect(() => {
    const L = LRef.current, map = mapRef.current, layer = layerRef.current;
    if (!ready || !L) return;
    layer.clearLayers();
    const pts = [];
    rows.filter((r) => r.lat != null).forEach((r) => {
      const icon = L.divIcon({ className: 'pinwrap', html: `<div class="pin pin-${r.kind}"></div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
      const el = document.createElement('div'); // textContent से, ताकि नाम में कोई HTML न चले
      const b = document.createElement('b'); b.textContent = r.feeder || ''; el.append(b);
      [r.kind === 'sos' ? tr('SOS (सक्रिय)') : `${tr('आख़िरी चेक-इन:')} ${fmt(r.at)}`, r.who, tr(STATUS_LABEL[r.status])].forEach((t) => {
        el.append(document.createElement('br')); el.append(document.createTextNode(t));
      });
      el.append(document.createElement('br'));
      const a = document.createElement('a'); a.href = `${BASE}/permit/?id=${r.id}`; a.textContent = 'Permit'; el.append(a);
      L.marker([r.lat, r.lng], { icon }).bindPopup(el).addTo(layer);
      pts.push([r.lat, r.lng]);
    });
    if (pts.length && !fitted.current) { map.fitBounds(pts, { padding: [40, 40], maxZoom: 16 }); fitted.current = true; }
  }, [rows, ready]);

  return (
    <>
      <h1>लाइव नक्शा</h1>
      <p className="note">चल रहे permit में लाइनमैन की आख़िरी चेक-इन या SOS की जगह। लोकेशन तभी दर्ज होती है जब लाइनमैन चेक-इन या SOS दबाए, यह लगातार ट्रैकिंग नहीं है।</p>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      <div ref={box} className="map" />
      <p className="legend">नीला: चेक-इन समय पर · पीला: चेक-इन 30 मिनट से देर · लाल: SOS</p>
      <section className="panel scroll">
        <table>
          <thead><tr><th className="l">फीडर</th><th className="l">लाइनमैन</th><th>स्थिति</th><th>आख़िरी चेक-इन</th><th>लोकेशन</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="z">अभी किसी permit की लोकेशन दर्ज नहीं है।</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="n">{r.feeder}</td><td className="l">{r.who}</td><td>{STATUS_LABEL[r.status]}</td>
                <td>{r.at ? fmt(r.at) : '—'}</td>
                <td>{r.lat != null ? <a href={`https://maps.google.com/?q=${r.lat},${r.lng}`} target="_blank" rel="noreferrer">नक्शे में देखें</a> : <span className="z">लोकेशन दर्ज नहीं</span>}</td>
                <td><Link className="btn sm alt" href={`/permit/?id=${r.id}`}>Permit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
