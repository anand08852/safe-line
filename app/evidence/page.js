'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { fmt } from '@/lib/checklist';

export default function Evidence() {
  const [items, setItems] = useState([]);
  const [err, setErr] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      const [p, f, pr] = await Promise.all([
        supabase.from('permits').select('id,feeder_id,requested_by,earthing_photo_path,form,created_at').order('created_at', { ascending: false }).limit(60),
        supabase.from('feeders').select('id,name'), supabase.from('profiles').select('id,full_name'),
      ]);
      if (p.error) { setErr(p.error.message); return setLoaded(true); }
      const fn = Object.fromEntries((f.data ?? []).map((x) => [x.id, x.name]));
      const nm = Object.fromEntries((pr.data ?? []).map((x) => [x.id, x.full_name]));
      const all = [];
      (p.data ?? []).forEach((r) => {
        (r.form?.photos ?? []).forEach((ph) => all.push({ r, path: ph.path, label: ph.label }));
        if (r.earthing_photo_path) all.push({ r, path: r.earthing_photo_path, label: 'अर्थिंग' });
      });
      const paths = all.map((x) => x.path);
      const { data: urls } = paths.length ? await supabase.storage.from('earthing-photos').createSignedUrls(paths, 3600) : { data: [] };
      const url = Object.fromEntries((urls ?? []).map((u) => [u.path, u.signedUrl]));
      setItems(all.map((x) => ({ ...x, url: url[x.path], feeder: fn[x.r.feeder_id], who: nm[x.r.requested_by] })));
      setLoaded(true);
    })();
  }, []);
  return (
    <>
      <h1>फोटो / साक्ष्य</h1>
      <p className="note">शटडाउन के दौरान अपलोड की गई सभी फोटो।</p>
      {err && <div className="msg" role="alert">⛔ {err}</div>}
      {loaded && items.length === 0 && !err && <div className="panel z">अभी कोई फोटो अपलोड नहीं हुई।</div>}
      <div className="photos">
        {items.map((x, i) => (
          <div key={i} className="ph">
            {x.url && <a href={x.url} target="_blank" rel="noreferrer"><img src={x.url} alt={`${x.feeder}: ${x.label}`} /></a>}
            <div><b>{x.feeder}</b> · {x.label}<br />{x.who || '—'}<br /><span className="note">{fmt(x.r.created_at)}</span><br />
              <Link href={`/permit/?id=${x.r.id}`}>Permit खोलें</Link></div>
          </div>
        ))}
      </div>
    </>
  );
}
