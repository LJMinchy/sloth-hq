// Sloth HQ scheduled jobs, run every 30 minutes by .github/workflows/jobs.yml.
//  1. Square: reads completed sales since the last run and takes stock off using the rules set in the app
//     (Alerts & Square). Skipped until a SQUARE_TOKEN secret exists.
//  2. Alerts: sends a push notification when something newly goes low, and one morning email listing
//     everything that's low.
//  3. Monthly report: on the 1st, emails last month's guest report (same as Settings > Monthly report).
// The repo is public, so this only ever logs counts, never names, emails or keys.
import webpush from 'web-push';
import '../web/report.js'; // defines globalThis.slothReport (shared with the app)

const env = process.env;
const URL_ = (env.SUPABASE_URL || 'https://asngrqknqinbgwwewltw.supabase.co').replace(/\/$/, '');
const KEY = env.SUPABASE_SERVICE_KEY;
const SITE = (env.SITE_URL || 'https://ljminchy.github.io/sloth-hq/').replace(/\/?$/, '/');
const TZ = 'Europe/London';

if (!KEY) {
  console.log('SUPABASE_SERVICE_KEY secret is not set yet, so there is nothing to do. See the README.');
  process.exit(0);
}

// ---------- Supabase REST helpers ----------
const H = { apikey: KEY, 'Content-Type': 'application/json' };
if (KEY.startsWith('eyJ')) H.Authorization = 'Bearer ' + KEY;
async function rest(path, opt = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status} on ${path.split('?')[0]}: ${(await r.text()).slice(0, 200)}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const getDocs = async cols => rest(`docs?select=collection,id,data&collection=in.(${cols.join(',')})`);
const saveDoc = (collection, id, data) => rest('docs', {
  method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify({ collection, id, data, updated_at: new Date().toISOString() })
});
async function getState(key) {
  const r = await rest(`server_state?select=data&key=eq.${encodeURIComponent(key)}`);
  return (r && r[0] && r[0].data) || null;
}
const setState = (key, data) => rest('server_state', {
  method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify({ key, data, updated_at: new Date().toISOString() })
});

// ---------- dates ----------
const todayLondon = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const hourLondon = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date()));

// ---------- shared data ----------
const ckey = c => String(c || '').toLowerCase().trim();
const num = v => Number(v) || 0;
let D = {}; // collection -> [{id, ...data}]
let settings = {};
async function loadAll() {
  const rows = await getDocs(['stock', 'cups', 'retail', 'merch', 'gear', 'supplies', 'rotation', 'roasters', 'orders', 'samples', 'settings']);
  D = { stock: [], cups: [], retail: [], merch: [], gear: [], supplies: [], rotation: [], roasters: [], orders: [], samples: [] };
  for (const r of rows) {
    if (r.collection === 'settings') { if (r.id === 'main') settings = r.data || {}; continue; }
    D[r.collection].push({ id: r.id, ...(r.data || {}) });
  }
}

// ======================= 1. Square =======================
async function square() {
  const token = env.SQUARE_TOKEN;
  if (!token) { await saveDoc('sync', 'square', { state: 'off', at: new Date().toISOString() }); console.log('Square: no token yet, skipped'); return; }
  const SQ = { Authorization: 'Bearer ' + token, 'Square-Version': '2025-01-23', 'Content-Type': 'application/json' };
  const sq = async (path, body) => {
    const r = await fetch((env.SQUARE_BASE || 'https://connect.squareup.com/v2/') + path, { method: body ? 'POST' : 'GET', headers: SQ, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Square said: ' + ((j.errors && j.errors[0] && (j.errors[0].detail || j.errors[0].code)) || r.status));
    return j;
  };
  const st = (await getState('square')) || {};
  const nowIso = new Date().toISOString();
  if (!st.since) {
    // First run: start counting from now rather than taking old sales off today's stock.
    await setState('square', { since: nowIso, seen: [] });
    await saveDoc('sync', 'square', { state: 'on', at: nowIso, msg: 'Connected. Sales from now on will take stock off.', unmatched: [] });
    console.log('Square: connected, counting from now');
    return;
  }
  const locs = env.SQUARE_LOCATION_ID ? [env.SQUARE_LOCATION_ID] : ((await sq('locations')).locations || []).filter(l => l.status === 'ACTIVE').map(l => l.id);
  const orders = []; let cursor;
  do {
    const j = await sq('orders/search', {
      location_ids: locs.slice(0, 10), limit: 500, cursor,
      query: { filter: { state_filter: { states: ['COMPLETED'] }, date_time_filter: { closed_at: { start_at: st.since } } }, sort: { sort_field: 'CLOSED_AT', sort_order: 'ASC' } }
    });
    orders.push(...(j.orders || [])); cursor = j.cursor;
  } while (cursor && orders.length < 5000);
  const seen = new Set(st.seen || []);
  const fresh = orders.filter(o => !seen.has(o.id));

  const rules = (settings.squareRules || []).map(r => ({ ...r, m: ckey(r.match), amt: num(r.amt) })).filter(r => r.m && r.amt > 0);
  const today = todayLondon();
  const onGuest = brew => D.rotation.filter(r => (r.brew === 'filter' ? 'filter' : 'espresso') === brew && r.start <= today && r.end >= today).sort((a, b) => String(b.start).localeCompare(a.start))[0];
  const stockFor = g => g && D.stock.filter(s => s.roasterId === g.roasterId && ckey(s.coffee) === ckey(g.coffee)).sort((a, b) => num(b.kg) - num(a.kg))[0];
  const delta = {}; // "col|id" -> amount used (grams for stock, count otherwise)
  const unmatched = {};
  let used = 0;
  for (const o of fresh) for (const li of o.line_items || []) {
    const q = num(li.quantity) || 1, name = ckey(li.name), vari = ckey(li.variation_name);
    const labels = new Set([name, vari && vari !== 'regular' ? `${name} (${vari})` : name, ...(li.modifiers || []).map(m => ckey(m.name))]);
    const hits = rules.filter(r => labels.has(r.m));
    if (!hits.length) { const l = li.name + (li.variation_name && ckey(li.variation_name) !== 'regular' ? ` (${li.variation_name})` : ''); if (li.name) unmatched[l] = (unmatched[l] || 0) + q; continue; }
    for (const r of hits) {
      let col = r.kind, id = r.target;
      if (r.kind === 'espresso' || r.kind === 'filter') { const s = stockFor(onGuest(r.kind)); if (!s) continue; col = 'stock'; id = s.id; }
      if (!D[col] || !D[col].some(x => x.id === id)) continue;
      delta[col + '|' + id] = (delta[col + '|' + id] || 0) + r.amt * q; used++;
    }
  }
  for (const [k, amt] of Object.entries(delta)) {
    const [col, id] = k.split('|'); const x = D[col].find(y => y.id === id); const { id: _, ...data } = x;
    if (col === 'stock') {
      const old = num(x.kg), n = Math.max(0, +(old - amt / 1000).toFixed(2));
      data.kg = n; data.log = [...(x.log || []), { d: today, kg: +(n - old).toFixed(2) }].slice(-60);
    } else {
      const old = num(x.qty), n = Math.max(0, old - Math.round(amt));
      data.qty = n; data.log = [...(x.log || []), { d: today, n: n - old }].slice(-200);
    }
    data.changedOn = today;
    await saveDoc(col, id, data);
    Object.assign(x, data);
  }
  const last = orders.length ? orders[orders.length - 1].closed_at : st.since;
  await setState('square', { since: last, seen: orders.filter(o => o.closed_at === last).map(o => o.id) });
  const prev = (await rest(`docs?select=data&collection=eq.sync&id=eq.square`))[0];
  const um = { ...((prev && prev.data && prev.data.unmatchedCounts) || {}) };
  for (const [l, n] of Object.entries(unmatched)) um[l] = (um[l] || 0) + n;
  for (const r of rules) for (const l of Object.keys(um)) if (ckey(l) === r.m || ckey(l).startsWith(r.m + ' (')) delete um[l];
  const top = Object.entries(um).sort((a, b) => b[1] - a[1]).slice(0, 40);
  await saveDoc('sync', 'square', {
    state: 'on', at: nowIso, unmatchedCounts: Object.fromEntries(top), unmatched: top.map(x => x[0]),
    msg: fresh.length ? `${fresh.length} new sale${fresh.length === 1 ? '' : 's'}, ${Object.keys(delta).length} item${Object.keys(delta).length === 1 ? '' : 's'} updated.` : 'No new sales since the last check.'
  });
  console.log(`Square: ${fresh.length} new orders, ${used} rule matches, ${Object.keys(delta).length} items updated`);
}

// ======================= 2. Alerts =======================
function lowItems() {
  const L = [];
  const rn = id => (D.roasters.find(r => r.id === id) || {}).name || '';
  const set = v => v !== '' && v != null;
  for (const s of D.stock) { const lo = num(s.lowAt); if (num(s.kg) <= lo) L.push({ key: 'stock:' + s.id, text: `${s.coffee || 'Coffee'}${rn(s.roasterId) ? ' (' + rn(s.roasterId) + ')' : ''}: ${num(s.kg)} kg left` }); }
  for (const x of D.retail) if (set(x.lowAt) && num(x.qty) < num(x.lowAt)) L.push({ key: 'retail:' + x.id, text: `Retail bags, ${x.coffee || ''}${x.size ? ' ' + x.size : ''}: ${num(x.qty)} left` });
  for (const x of D.merch) if (set(x.lowAt) && num(x.qty) < num(x.lowAt)) L.push({ key: 'merch:' + x.id, text: `${[x.type, x.name, x.size].filter(Boolean).join(' ')}: ${num(x.qty)} left` });
  for (const x of D.gear) if (set(x.lowAt) && num(x.qty) < num(x.lowAt)) L.push({ key: 'gear:' + x.id, text: `${[x.type, x.name, x.size].filter(Boolean).join(' ')}: ${num(x.qty)} left` });
  for (const x of D.supplies) if (set(x.lowAt) && num(x.qty) < num(x.lowAt)) L.push({ key: 'supplies:' + x.id, text: `${x.name}: ${num(x.qty)} ${x.unit || ''} left`.trim() });
  for (const c of D.cups) { const lo = num(c.lowAt), p = num(c.sets) * 4 + num(c.loose); if (lo && p < lo) L.push({ key: 'cups:' + c.id, text: `${c.type || 'Cups'} ${c.colourway || ''}: ${p} pieces left`.replace(/\s+/g, ' ') }); }
  return L;
}
const escH = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function alerts() {
  const low = lowItems();
  const st = (await getState('alerts')) || {};
  const pushed = st.pushed || {};
  const notes = [];

  // push keys: made once and kept in the private server_state table
  let vapid = await getState('vapid');
  if (!vapid) { vapid = webpush.generateVAPIDKeys(); await setState('vapid', vapid); }
  await saveDoc('sync', 'push', { publicKey: vapid.publicKey });
  webpush.setVapidDetails(SITE, vapid.publicKey, vapid.privateKey);

  // push only for items that have newly gone low
  const lowKeys = new Set(low.map(x => x.key));
  for (const k of Object.keys(pushed)) if (!lowKeys.has(k)) delete pushed[k];
  const fresh = low.filter(x => !pushed[x.key]);
  if (fresh.length) {
    const subs = await rest('push_subs?select=endpoint,sub');
    const payload = JSON.stringify({
      title: fresh.length === 1 ? 'Running low' : `${fresh.length} things running low`,
      body: fresh.map(x => x.text).slice(0, 4).join('\n') + (fresh.length > 4 ? `\n+${fresh.length - 4} more` : ''),
      url: SITE + 'index.html#today', tag: 'sloth-low-' + Date.now()
    });
    let ok = 0;
    for (const s of subs) {
      try { await webpush.sendNotification(s.sub, payload, { TTL: 6 * 3600 }); ok++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await rest('push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint), { method: 'DELETE' }); }
    }
    for (const x of fresh) pushed[x.key] = new Date().toISOString();
    notes.push(`Pushed ${fresh.length} new low item${fresh.length === 1 ? '' : 's'} to ${ok} device${ok === 1 ? '' : 's'}.`);
    console.log(`Alerts: ${fresh.length} newly low, pushed to ${ok}/${subs.length} devices`);
  }

  // morning email
  const to = (settings.alertEmails || []).filter(Boolean), day = todayLondon();
  if (to.length && st.emailed !== day && hourLondon() >= (num(settings.alertHour) || 7)) {
    st.emailed = day;
    if (low.length && env.RESEND_API_KEY) {
      const cafe = settings.cafe || 'Sloth Coffee Co';
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.ALERT_FROM || 'Sloth HQ <onboarding@resend.dev>', to,
          subject: `${cafe}: ${low.length} thing${low.length === 1 ? '' : 's'} running low`,
          html: `<div style="font-family:system-ui,sans-serif;color:#1d2740"><h2 style="margin:0 0 8px">Running low this morning</h2><ul>${low.map(x => `<li>${escH(x.text)}</li>`).join('')}</ul><p><a href="${SITE}index.html#today" style="color:#1d2740">Open Sloth HQ</a></p></div>`,
          text: 'Running low this morning:\n' + low.map(x => '- ' + x.text).join('\n') + `\n\n${SITE}`
        })
      });
      if (r.ok) notes.push(`Morning email sent (${low.length} low).`);
      else { const j = await r.json().catch(() => ({})); notes.push('Morning email failed: ' + (j.message || r.status)); console.log('Alerts: email failed', r.status); }
    } else if (low.length) notes.push('Morning email is waiting for the RESEND_API_KEY secret.');
  }

  await setState('alerts', { pushed, emailed: st.emailed || '' });
  const msg = (low.length ? `${low.length} thing${low.length === 1 ? ' is' : 's are'} low. ` : 'Nothing is low. ') + notes.join(' ');
  await saveDoc('sync', 'alerts', { at: new Date().toISOString(), msg });
  console.log(`Alerts: ${low.length} low items`);
}

async function monthly() {
  const day = todayLondon(), ym = globalThis.slothPrevMonth(day.slice(0, 7));
  const to = (settings.alertEmails || []).filter(Boolean);
  if (day.slice(8) !== '01' || !to.length || hourLondon() < (num(settings.alertHour) || 7)) return;
  const st = (await getState('report')) || {};
  if (st.sent === ym) return;
  if (!env.RESEND_API_KEY) { console.log('Report: waiting for RESEND_API_KEY'); return; }
  let comments = [];
  try { comments = await rest(`guest_comments?select=guest_id,body,vote,at&at=gte.${ym}-01&order=at.desc&limit=2000`) || []; } catch (e) { console.log('Report: comments not available yet'); }
  const R = globalThis.slothReport({ ...D, comments, settings }, ym);
  const cafe = settings.cafe || 'Sloth Coffee Co';
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.ALERT_FROM || 'Sloth HQ <onboarding@resend.dev>', to,
      subject: `${cafe}: guest report for ${R.label}`,
      html: R.html + `<p style="font-family:system-ui,sans-serif"><a href="${SITE}index.html#today" style="color:#1d2740">Open Sloth HQ</a></p>`,
      text: R.text + `\n\n${SITE}`
    })
  });
  if (r.ok) { await setState('report', { sent: ym }); console.log('Report: emailed'); }
  else console.log('Report: email failed', r.status);
}

// ---------- Square shifts → "On shift" on the message board ----------
// People clocked in on Square (open timecards), or on a published Square rota shift right now, show as on shift in HQ,
// so Owners/Managers can push tasks to them. Matched to HQ by email (Square team member email = HQ sign-in email).
async function shifts() {
  const token = env.SQUARE_TOKEN;
  if (!token) { console.log('Shifts: no Square token yet, skipped'); return; }
  const sq = async (path, body, ver) => {
    const r = await fetch((env.SQUARE_BASE || 'https://connect.squareup.com/v2/') + path, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Square-Version': ver || '2025-01-23', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Square said: ' + ((j.errors && j.errors[0] && (j.errors[0].detail || j.errors[0].code)) || r.status));
    return j;
  };
  const now = Date.now(), on = new Map(); // team member id -> until
  try { for (const s of (await sq('labor/shifts/search', { query: { filter: { status: 'OPEN' } }, limit: 200 })).shifts || []) on.set(s.team_member_id, new Date(now + 40 * 60e3).toISOString()); }
  catch (e) { console.log('Shifts: clocked-in check failed:', e.message); }
  try {
    const j = await sq('labor/scheduled-shifts/search', { query: { filter: { start: { start_at: new Date(now - 16 * 3600e3).toISOString(), end_at: new Date(now).toISOString() } } }, limit: 50 }, '2025-07-16');
    for (const s of j.scheduled_shifts || []) { const d = s.published_shift_details; if (!d || d.is_deleted || !d.team_member_id) continue; if (new Date(d.start_at) <= now && new Date(d.end_at) > now) { const was = on.get(d.team_member_id); if (!was || was < d.end_at) on.set(d.team_member_id, d.end_at); } }
  } catch (e) { console.log('Shifts: rota check failed:', e.message); }
  const tm = (await sq('team-members/search', { query: { filter: { status: 'ACTIVE' } }, limit: 200 })).team_members || [];
  const emailUntil = new Map(); tm.forEach(t => { if (on.has(t.id) && t.email_address) emailUntil.set(t.email_address.toLowerCase(), on.get(t.id)); });
  const ur = await fetch(`${URL_}/auth/v1/admin/users?per_page=1000`, { headers: H });
  if (!ur.ok) throw new Error('Could not list HQ users: ' + ur.status);
  const users = (await ur.json()).users || [];
  const hit = users.filter(u => emailUntil.has(String(u.email).toLowerCase()));
  for (const u of hit) await rest(`profiles?id=eq.${u.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ on_shift_until: emailUntil.get(String(u.email).toLowerCase()), shift_src: 'square' }) });
  await rest(`profiles?shift_src=eq.square${hit.length ? `&id=not.in.(${hit.map(u => u.id).join(',')})` : ''}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ on_shift_until: null, shift_src: null }) });
  console.log(`Shifts: ${hit.length} on shift from Square (${on.size} on Square, ${emailUntil.size} with matching emails)`);
}

let failed = false;
await loadAll();
try { await square(); } catch (e) { failed = true; console.log('Square failed:', e.message); await saveDoc('sync', 'square', { state: 'on', at: new Date().toISOString(), msg: 'Last check failed: ' + e.message, unmatched: [] }).catch(() => {}); }
try { await shifts(); } catch (e) { console.log('Shifts failed:', e.message); }
try { await alerts(); } catch (e) { failed = true; console.log('Alerts failed:', e.message); }
try { await monthly(); } catch (e) { failed = true; console.log('Report failed:', e.message); }
if (failed) process.exit(1);
