'use client';
import { ROWS } from '@/lib/checklist';

export function YesNo({ value, onChange, disabled }) {
  return (
    <span className="yn">
      <button type="button" disabled={disabled} aria-label="हाँ" aria-pressed={value === 'y'}
        className={value === 'y' ? 'on-y' : ''} onClick={() => onChange('y')}>✓</button>
      <button type="button" disabled={disabled} aria-label="नहीं" aria-pressed={value === 'n'}
        className={value === 'n' ? 'on-n' : ''} onClick={() => onChange('n')}>✗</button>
    </span>
  );
}

export function ChecklistTable({ decl, ver = {}, canDecl, canVer, onDecl, onVer, hideVer }) {
  return (
    <div className="scroll">
      <table className="dc">
        <thead><tr><th /><th>लाइनमैन द्वारा घोषणा</th>{!hideVer && <th>एस०एस०ओ० द्वारा सत्यापित</th>}</tr></thead>
        <tbody>
          {ROWS.map((r, i) => {
            if (r.g) return <tr key={i} className="g"><td colSpan={hideVer ? 2 : 3}>{r.g}</td></tr>;
            if (r.dep && decl.q8a !== 'y')
              return <tr key={r.k}><td>{r.n}. {r.t}</td><td colSpan={hideVer ? 1 : 2} className="c note">लागू नहीं</td></tr>;
            return (
              <tr key={r.k}>
                <td>{r.n ? `${r.n}. ` : ''}{r.t}</td>
                <td className="c"><YesNo value={decl[r.k]} disabled={!canDecl} onChange={(v) => onDecl({ ...decl, [r.k]: v })} /></td>
                {!hideVer && <td className="c"><YesNo value={ver[r.k]} disabled={!canVer} onChange={(v) => onVer({ ...ver, [r.k]: v })} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
