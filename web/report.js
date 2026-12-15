/* Monthly guest report. Shared by the app (Settings > Monthly report) and the scheduled email job.
   slothReport(D, 'YYYY-MM') where D = {roasters, rotation, orders, samples, stock, retail, settings}.
   Returns {label, html, text, empty}. The HTML uses inline styles so it also works in email. */
(function (g) {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = v => Number(v) || 0;
  const ck = c => String(c || '').toLowerCase().trim();
  const tidy = s => String(s || '').trim().replace(/[\s.,;:]+$/, '');
  const pad = n => String(n).padStart(2, '0');
  const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; };
  const prevYm = (ym, k = 1) => { let [y, m] = ym.split('-').map(Number); m -= k; while (m < 1) { m += 12; y--; } return `${y}-${pad(m)}`; };
  const nice = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };

  function slothReport(D, ym) {
    const S = D.settings || {}, cur = S.currency || '£', money = v => cur + num(v).toFixed(2).replace(/\.00$/, '');
    const from = ym + '-01', to = lastDay(ym), inM = d => d && d >= from && d <= to;
    const R = D.roasters || [], rn = id => (R.find(r => r.id === id) || {}).name || 'Unknown roaster';
    const name = x => tidy(x.coffee) || 'Guest coffee';
    const ex = x => /\(example\)$/.test(String(x.coffee || '')) || /^ex/.test(String(x.id || ''));

    // guests that ran this month
    const guests = (D.rotation || []).filter(r => !ex(r) && r.start && r.end && r.start <= to && r.end >= from).sort((a, b) => a.start.localeCompare(b.start));
    const votes = r => num(r.up) + num(r.down), pct = r => votes(r) ? Math.round(num(r.up) / votes(r) * 100) : null;
    const rated = guests.filter(r => votes(r) >= 3);
    const best = rated.slice().sort((a, b) => pct(b) - pct(a) || num(b.up) - num(a.up))[0];
    const worst = rated.length > 1 ? rated.slice().sort((a, b) => pct(a) - pct(b) || num(b.down) - num(a.down))[0] : null;
    const up = guests.reduce((a, r) => a + num(r.up), 0), down = guests.reduce((a, r) => a + num(r.down), 0);

    // variety: guests from roasters already used in the previous 3 months
    const p3 = prevYm(ym, 3) + '-01';
    const before = new Set((D.rotation || []).filter(r => r.end && r.end >= p3 && r.end < from).map(r => r.roasterId));
    const roastersNow = [...new Set(guests.map(r => r.roasterId))];
    const repeat = roastersNow.filter(id => before.has(id)).length;
    const everBefore = new Set((D.rotation || []).filter(r => r.start && r.start < from).map(r => r.roasterId));
    const newR = roastersNow.filter(id => !everBefore.has(id));

    // spend
    const orders = (D.orders || []).filter(o => !ex(o) && o.status !== 'cancelled' && inM(o.orderedOn));
    const spend = {};
    for (const o of orders) { const k = o.roasterId; spend[k] = spend[k] || { cost: 0, kg: 0, n: 0 }; spend[k].cost += num(o.cost); spend[k].kg += num(o.kg); spend[k].n++; }
    const spendL = Object.entries(spend).sort((a, b) => b[1].cost - a[1].cost);
    const totCost = spendL.reduce((a, [, v]) => a + v.cost, 0), totKg = spendL.reduce((a, [, v]) => a + v.kg, 0);

    // beans used (from stock logs) and retail bags sold
    const used = {};
    for (const s of D.stock || []) for (const l of s.log || []) if (inM(l.d) && num(l.kg) < 0) { const k = name(s) + ' · ' + rn(s.roasterId); used[k] = (used[k] || 0) - num(l.kg); }
    const usedL = Object.entries(used).sort((a, b) => b[1] - a[1]);
    let bags = 0, bagRev = 0;
    for (const x of D.retail || []) for (const l of x.log || []) if (inM(l.d) && num(l.n) < 0) { bags -= num(l.n); bagRev -= num(l.n) * num(x.price); }

    // samples
    const req = (D.samples || []).filter(s => !ex(s) && inM(s.requestedOn));
    const arr = (D.samples || []).filter(s => !ex(s) && inM(s.arrivedOn));
    const sc = v => { v = num(v); return v > 5 ? Math.round(v / 20 * 2) / 2 : v; };
    const topS = arr.filter(s => sc(s.score)).sort((a, b) => sc(b.score) - sc(a.score))[0];

    // customer comments left this month (QR page)
    const mon = new Set(guests.map(r => r.id));
    const cm = (D.comments || []).filter(c => c.at && inM(String(c.at).slice(0, 10)));
    const cmBy = {}; for (const c of cm) (cmBy[c.guest_id] = cmBy[c.guest_id] || []).push(c);
    const cmGuests = (D.rotation || []).filter(r => cmBy[r.id]).sort((a, b) => cmBy[b.id].length - cmBy[a.id].length);
    const empty = !cm.length && !guests.length && !orders.length && !req.length && !arr.length && !bags && !usedL.length;
    const label = monthLabel(ym);

    // ---- HTML ----
    const C = { ink: '#1d2740', mute: '#5d6478', line: '#e6dccf', card: '#faf6f1' };
    const h3 = t => `<h3 style="font:700 16px system-ui,sans-serif;margin:22px 0 8px;color:${C.ink}">${t}</h3>`;
    const tile = (big, small) => `<td style="width:50%;padding:10px 12px;background:${C.card};border:1px solid ${C.line};border-radius:12px;vertical-align:top"><div style="font:700 22px system-ui,sans-serif;color:${C.ink}">${big}</div><div style="font:13px system-ui,sans-serif;color:${C.mute}">${small}</div></td>`;
    const row = cells => `<tr>${cells.map((c, i) => `<td style="padding:6px 8px;border-bottom:1px solid ${C.line};font:14px system-ui,sans-serif;color:${C.ink};${i ? 'text-align:right;white-space:nowrap' : ''}">${c}</td>`).join('')}</tr>`;
    const table = rows => `<table style="width:100%;border-collapse:collapse">${rows.join('')}</table>`;
    const gname = r => `<b>${esc(name(r))}</b><br><span style="color:${C.mute};font-size:13px">${esc(rn(r.roasterId))} · ${r.brew === 'filter' ? 'Filter' : 'Espresso'} · ${nice(r.start)}–${nice(r.end)}</span>`;

    let html = `<div style="font-family:system-ui,sans-serif;color:${C.ink};max-width:620px">`;
    html += `<h2 style="font:700 20px/1.2 system-ui,sans-serif;margin:0 0 4px">Guest report: ${esc(label)}</h2><p style="margin:0 0 14px;color:${C.mute};font-size:14px">${esc(S.cafe || 'Sloth Coffee Co')}</p>`;
    if (empty) html += `<p style="font-size:15px">Nothing was logged for ${esc(label)}.</p>`;
    else {
      html += `<table style="width:100%;border-collapse:separate;border-spacing:6px;margin:0 -6px"><tr>${tile(guests.length, guests.length === 1 ? 'guest coffee' : 'guest coffees')}${tile(roastersNow.length, roastersNow.length === 1 ? 'guest roaster' : 'guest roasters')}</tr><tr>${tile(money(totCost), 'spent on coffee')}${tile(up + down ? Math.round(up / (up + down) * 100) + '%' : '–', 'customers loved it')}</tr></table>`;
      if (guests.length) {
        html += h3('Guests on');
        html += table(guests.map(r => row([gname(r), votes(r) ? `👍 ${num(r.up)} &nbsp;👎 ${num(r.down)}` : '<span style="color:#8a8f9c">no votes</span>'])));
        if (best || worst) {
          html += h3('Best and worst');
          if (best) html += `<p style="margin:4px 0;font-size:14px">⭐ <b>${esc(name(best))}</b> (${esc(rn(best.roasterId))}): ${pct(best)}% of ${votes(best)} customers loved it.</p>`;
          if (worst && worst !== best) html += `<p style="margin:4px 0;font-size:14px">🤔 <b>${esc(name(worst))}</b> (${esc(rn(worst.roasterId))}): ${pct(worst)}% of ${votes(worst)} customers loved it.</p>`;
        } else html += `<p style="margin:8px 0 0;font-size:13px;color:${C.mute}">Best and worst need at least 3 customer votes on a guest.</p>`;
        html += `<p style="margin:12px 0 0;font-size:14px">${newR.length ? `New roaster${newR.length === 1 ? '' : 's'} this month: <b>${newR.map(id => esc(rn(id))).join(', ')}</b>. ` : 'No brand-new roasters this month. '}${repeat ? `${repeat} of ${roastersNow.length} roaster${roastersNow.length === 1 ? '' : 's'} were also used in the 3 months before.` : ''}</p>`;
      }
      if (cm.length) {
        html += h3(`What customers said (${cm.length})`);
        for (const r of cmGuests) {
          const L = cmBy[r.id].slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
          html += `<p style="margin:10px 0 4px;font-size:14px"><b>${esc(name(r))}</b> <span style="color:${C.mute}">· ${esc(rn(r.roasterId))}</span></p>`;
          html += L.slice(0, 6).map(c => `<p style="margin:0 0 6px;padding:8px 12px;background:${C.card};border-left:3px solid ${c.vote === 'down' ? '#c8382a' : c.vote === 'up' ? '#2f7a47' : C.line};border-radius:6px;font-size:14px">“${esc(c.body)}”<br><span style="color:${C.mute};font-size:12px">${c.vote === 'up' ? 'Loved it · ' : c.vote === 'down' ? 'Not for them · ' : ''}${nice(String(c.at).slice(0, 10))}</span></p>`).join('');
          if (L.length > 6) html += `<p style="margin:0;font-size:12px;color:${C.mute}">+${L.length - 6} more in the app</p>`;
        }
      }
      if (spendL.length) {
        html += h3('Spend by roaster');
        html += table([...spendL.map(([id, v]) => row([esc(rn(id)) + ` <span style="color:${C.mute};font-size:13px">· ${v.n} order${v.n === 1 ? '' : 's'}, ${+v.kg.toFixed(2)} kg</span>`, money(v.cost)])), row(['<b>Total</b>', `<b>${money(totCost)}</b>`])]);
        if (totKg && totCost) html += `<p style="margin:6px 0 0;font-size:13px;color:${C.mute}">Average ${money(totCost / totKg)} per kg across ${+totKg.toFixed(2)} kg.</p>`;
      }
      if (usedL.length) { html += h3('Beans used'); html += table(usedL.slice(0, 8).map(([k, v]) => row([esc(k), +v.toFixed(2) + ' kg']))); }
      if (bags) html += h3('Retail bags') + `<p style="margin:0;font-size:14px">${bags} bag${bags === 1 ? '' : 's'} sold${bagRev ? `, about ${money(bagRev)}` : ''}.</p>`;
      if (req.length || arr.length) html += h3('Samples') + `<p style="margin:0;font-size:14px">${req.length} requested, ${arr.length} arrived.${topS ? ` Top rated: <b>${esc(name(topS))}</b> from ${esc(rn(topS.roasterId))} (${sc(topS.score)}/5).` : ''}</p>`;
    }
    html += `</div>`;

    // ---- plain text ----
    const T = [`Guest report: ${label}`, ''];
    if (empty) T.push(`Nothing was logged for ${label}.`);
    else {
      T.push(`${guests.length} guest${guests.length === 1 ? '' : 's'}, ${roastersNow.length} roaster${roastersNow.length === 1 ? '' : 's'}, ${money(totCost)} spent` + (up + down ? `, ${Math.round(up / (up + down) * 100)}% of customer votes were "loved it"` : ''));
      if (guests.length) { T.push('', 'Guests on:'); guests.forEach(r => T.push(`- ${name(r)} (${rn(r.roasterId)}, ${nice(r.start)}–${nice(r.end)})${votes(r) ? ` up ${num(r.up)} / down ${num(r.down)}` : ''}`)); }
      if (best) T.push('', `Best: ${name(best)}, ${pct(best)}% of ${votes(best)} loved it`);
      if (worst && worst !== best) T.push(`Least liked: ${name(worst)}, ${pct(worst)}% of ${votes(worst)} loved it`);
      if (cm.length) { T.push('', `What customers said (${cm.length}):`); cmGuests.forEach(r => cmBy[r.id].slice(0, 6).forEach(c => T.push(`- ${name(r)}: "${c.body}"`))); }
      if (spendL.length) { T.push('', 'Spend by roaster:'); spendL.forEach(([id, v]) => T.push(`- ${rn(id)}: ${money(v.cost)} (${+v.kg.toFixed(2)} kg)`)); }
      if (bags) T.push('', `Retail bags sold: ${bags}`);
      if (req.length || arr.length) T.push('', `Samples: ${req.length} requested, ${arr.length} arrived`);
    }
    return { ym, label, html, text: T.join('\n'), empty };
  }
  g.slothReport = slothReport;
  g.slothPrevMonth = prevYm;
})(typeof window !== 'undefined' ? window : globalThis);
