// एडमिन के लिए यूज़र बनाना/बदलना/बंद करना/पासवर्ड रीसेट। Supabase Edge Function।
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (error: string, status = 400) => out({ error }, status);
const ROLES = ['lineman', 'je', 'sso', 'control_room', 'admin'];

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  const token = (req.headers.get('authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return fail('लॉगिन जरूरी है।', 401);
  const { data: me } = await db.from('profiles').select('role,active').eq('id', user.id).single();
  if (me?.role !== 'admin' || !me.active) return fail('केवल एडमिन यह कर सकता है।', 403);

  const b = await req.json();
  if (b.action === 'create') {
    if (!b.name?.trim()) return fail('नाम लिखें।');
    if (!/^\d{10}$/.test(b.mobile || '')) return fail('10 अंकों का मोबाइल नंबर लिखें।');
    if ((b.password || '').length < 6) return fail('पासवर्ड कम से कम 6 अक्षर का हो।');
    if (!ROLES.includes(b.role)) return fail('भूमिका गलत है।');
    const { data, error } = await db.auth.admin.createUser({
      email: `${b.mobile}@safeline.app`, password: b.password, email_confirm: true,
      user_metadata: { full_name: b.name.trim(), phone: b.mobile },
    });
    if (error) return fail(error.message.includes('already') ? 'यह मोबाइल पहले से दर्ज है।' : error.message);
    const { error: e2 } = await db.from('profiles')
      .update({ role: b.role, substation_id: b.substation_id || null, full_name: b.name.trim(), phone: b.mobile }).eq('id', data.user.id);
    return e2 ? fail(e2.message) : out({ ok: true });
  }
  if (b.action === 'update') {
    if (!ROLES.includes(b.role)) return fail('भूमिका गलत है।');
    if (b.id === user.id && b.role !== 'admin') return fail('अपनी एडमिन भूमिका खुद नहीं हटा सकते।');
    const { error } = await db.from('profiles').update({ role: b.role, substation_id: b.substation_id || null }).eq('id', b.id);
    return error ? fail(error.message) : out({ ok: true });
  }
  if (b.action === 'active') {
    if (b.id === user.id) return fail('अपना खाता खुद बंद नहीं कर सकते।');
    const { error } = await db.auth.admin.updateUserById(b.id, { ban_duration: b.active ? 'none' : '876000h' });
    if (error) return fail(error.message);
    await db.from('profiles').update({ active: !!b.active }).eq('id', b.id);
    return out({ ok: true });
  }
  if (b.action === 'password') {
    if ((b.password || '').length < 6) return fail('पासवर्ड कम से कम 6 अक्षर का हो।');
    const { error } = await db.auth.admin.updateUserById(b.id, { password: b.password });
    return error ? fail(error.message) : out({ ok: true });
  }
  return fail('अज्ञात कार्रवाई।');
});
