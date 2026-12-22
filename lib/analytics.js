import { ROWS } from '@/lib/checklist';
import { tr } from '@/lib/lang';

export const CRIT = ['chain', 'rod', 'tester', 'belt', 'gloves', 'helmet', 'q9', 'q10'];
export const EQUIP = ['chain', 'rod', 'tester', 'belt', 'gloves', 'helmet'];
export const itemName = (k) => ROWS.find((r) => r.k === k)?.t || k;
export const volt = (p) => [p.form?.v33 && '33KV', p.form?.v11 && '11KV', p.form?.lt && 'LT'].filter(Boolean).join('/');

// जिन प्रश्नों पर ✗ है (8क को छोड़कर, वह सिर्फ़ जानकारी है)
export function failed(p) {
  const out = new Set();
  for (const c of [p.decl || {}, p.ver || {}]) for (const [k, v] of Object.entries(c)) if (v === 'n' && k !== 'q8a') out.add(k);
  return [...out];
}
// घोषणा में ✓ का प्रतिशत
export function compliance(p) {
  const d = p.decl || {};
  const keys = ROWS.filter((r) => r.k && r.k !== 'q8a' && !(r.dep && d.q8a !== 'y')).map((r) => r.k);
  return keys.length ? Math.round((100 * keys.filter((k) => d[k] === 'y').length) / keys.length) : 0;
}
export function exportCsv(name, head, rows) {
  const q = (v) => `"${tr(String(v ?? '')).replace(/"/g, '""')}"`;
  const csv = '\ufeff' + [head, ...rows].map((r) => r.map(q).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
