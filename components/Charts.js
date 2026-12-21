export function LineChart({ points, max = 100, unit = '' }) {
  const W = 600, H = 200, L = 30, B = 24, n = points.length;
  const top = Math.max(max, ...points.map((p) => p.y));
  const x = (i) => L + (n > 1 ? (i * (W - L - 10)) / (n - 1) : 0), y = (v) => 8 + (H - B - 8) * (1 - v / (top || 1));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="रेखा चार्ट">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => <g key={t}><line x1={L} x2={W - 10} y1={y(top * t)} y2={y(top * t)} stroke="var(--soft)" /><text x={L - 4} y={y(top * t) + 4} textAnchor="end" fontSize="10" fill="var(--mute)">{Math.round(top * t)}{unit}</text></g>)}
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2.5" points={points.map((p, i) => `${x(i)},${y(p.y)}`).join(' ')} />
      {points.map((p, i) => <g key={i}><circle cx={x(i)} cy={y(p.y)} r="3.5" fill="var(--accent)" />{(n <= 12 || i % 5 === 0) && <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--mute)">{p.x}</text>}</g>)}
    </svg>
  );
}
export function BarList({ items, empty = 'दिखाने के लिए कुछ नहीं।' }) {
  const m = Math.max(1, ...items.map((i) => i.v));
  if (!items.length) return <p className="note">{empty}</p>;
  return items.map((i) => <div key={i.k} className="bar"><span title={i.k}>{i.k}</span><span><i style={{ width: `${(100 * i.v) / m}%` }} /></span><b>{i.v}</b></div>);
}
