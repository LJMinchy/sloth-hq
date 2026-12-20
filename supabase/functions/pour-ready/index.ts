// Sloth HQ: push a "pourover ready" notification to every till that turned on ready alerts.
// Called by the brewer's app when a ticket is marked ready. Deploy as an Edge Function named "pour-ready".
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const SITE = Deno.env.get('SITE_URL') || 'https://ljminchy.github.io/sloth-hq/';
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const svc = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    // only signed-in staff may trigger it
    const asUser = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: staff } = await asUser.rpc('is_staff');
    if (!staff) return json({ error: 'staff only' }, 403);

    const { id } = await req.json();
    const db = createClient(url, svc);
    const { data: doc } = await db.from('docs').select('data').eq('collection', 'pourorders').eq('id', id).maybeSingle();
    if (!doc) return json({ error: 'no such ticket' }, 404);
    const o = doc.data as Record<string, unknown>;

    const { data: st } = await db.from('server_state').select('data').eq('key', 'vapid').maybeSingle();
    const v = st && (st.data as { publicKey: string; privateKey: string });
    if (!v) return json({ error: 'push keys not made yet (run the alerts job once)' }, 500);
    webpush.setVapidDetails(SITE, v.publicKey, v.privateKey);

    const { data: subs, error } = await db.from('push_subs').select('endpoint,sub').eq('pour', true);
    if (error) return json({ error: error.message }, 500);
    const payload = JSON.stringify({
      title: `#${o.n} is ready`,
      body: `${o.coffee}${o.name ? ' for ' + o.name : ''}`,
      url: SITE + 'index.html#pour', tag: 'pour-' + id,
    });
    let sent = 0;
    for (const s of subs || []) {
      try { await webpush.sendNotification(s.sub, payload, { TTL: 600, urgency: 'high' }); sent++; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); }
    }
    return json({ sent });
  } catch (e) { return json({ error: String(e) }, 500); }
});
