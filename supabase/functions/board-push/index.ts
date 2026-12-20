// Sloth HQ: push notifications for the team message board.
// The app calls it after posting a job (or a shift task to everyone on shift), handover, announcement, stock request, shout-out or reply.
// Goes to devices that turned on alerts (Settings > Alerts & Square). Deployed by .github/workflows/functions.yml.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const SITE = Deno.env.get('SITE_URL') || 'https://ljminchy.github.io/sloth-hq/';
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const cut = (s: string, n = 120) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const svc = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const asUser = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const { data: ok } = await asUser.rpc('is_staff');
    if (!ok) return json({ error: 'staff only' }, 403);
    const me = (await asUser.auth.getUser()).data.user;
    if (!me) return json({ error: 'not signed in' }, 401);

    const { id, reply } = await req.json();
    const db = createClient(url, svc);
    const { data: p } = await db.from('board_posts').select('*').eq('id', id).maybeSingle();
    if (!p) return json({ error: 'no such post' }, 404);

    // names + who is who
    const { data: staff } = await db.from('staff').select('email,role');
    const { data: roles } = await db.from('roles').select('key,perms');
    const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
    const { data: profs } = await db.from('profiles').select('id,name');
    const nameOf = (u: string) => (profs || []).find((x) => x.id === u)?.name || 'Someone';
    const idsWith = (perm: string) => {
      const ok = new Set((roles || []).filter((r) => (r.perms || []).includes(perm)).map((r) => r.key));
      const em = new Set((staff || []).filter((s) => ok.has(s.role)).map((s) => String(s.email).toLowerCase()));
      return (users?.users || []).filter((u) => em.has(String(u.email).toLowerCase())).map((u) => u.id);
    };
    const everyone = () => { const em = new Set((staff || []).map((s) => String(s.email).toLowerCase())); return (users?.users || []).filter((u) => em.has(String(u.email).toLowerCase())).map((u) => u.id); };

    let to: string[] = [], title = '', body = '';
    const who = nameOf(me.id);
    if (reply) {
      if (p.author === me.id && !p.assignee) return json({ sent: 0 });
      to = [p.author, p.assignee].filter(Boolean);
      const { data: r } = await db.from('board_replies').select('body').eq('post_id', id).eq('author', me.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      title = `${who} replied`; body = cut(r?.body || p.body || '');
    } else {
      if (p.author !== me.id) return json({ error: 'not your post' }, 403);
      if (p.kind === 'job' && p.meta?.shift) { to = (p.meta.to || []).filter((u: string) => everyone().includes(u)); title = `Shift task from ${who}`; body = cut(p.body + (p.due ? ` · by ${p.due}` : '')); }
      else if (p.kind === 'handover') { to = everyone(); title = `Handover from ${who}`; body = cut(p.body); }
      else if (p.kind === 'job' && p.assignee && p.assignee !== me.id) { to = [p.assignee]; title = `New job from ${who}`; body = cut(p.body + (p.due ? ` · by ${p.due}` : '')); }
      else if (p.kind === 'announce') { to = everyone(); title = `📌 ${who}`; body = cut(p.body); }
      else if (p.kind === 'stock') { to = idsWith('stock_orders'); title = `${p.urgency === 'urgent' ? '🚨 ' : ''}Stock request: ${p.item || ''}`; body = cut(`${p.qty ? p.qty + ' · ' : ''}from ${who}${p.body ? ' · ' + p.body : ''}`); }
      else if (p.kind === 'kudos' && p.meta?.to) { to = [p.meta.to]; title = `🦥 ${who} gave you a shout-out`; body = cut(p.body); }
    }
    to = [...new Set(to)].filter((u) => u && u !== me.id);
    if (!to.length) return json({ sent: 0 });

    const { data: st } = await db.from('server_state').select('data').eq('key', 'vapid').maybeSingle();
    const v = st && (st.data as { publicKey: string; privateKey: string });
    if (!v) return json({ error: 'push keys not made yet (run the alerts job once)' }, 500);
    webpush.setVapidDetails(SITE, v.publicKey, v.privateKey);
    const { data: subs } = await db.from('push_subs').select('endpoint,sub,user_id').in('user_id', to);
    const payload = JSON.stringify({ title, body, url: SITE + 'index.html#board', tag: 'board-' + id });
    let sent = 0;
    for (const s of subs || []) {
      try { await webpush.sendNotification(s.sub, payload, { TTL: 3600 }); sent++; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); }
    }
    return json({ sent });
  } catch (e) { return json({ error: String(e) }, 500); }
});
