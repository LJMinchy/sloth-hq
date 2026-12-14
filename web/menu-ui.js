/* Builds the customer page markup. Shared by menu.html and the in-app customer screen. */
(function(){
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const clean=v=>{let s=String(v??'').trim().replace(/[\s.,;:]+$/,'');if(/[A-Z]/.test(s)&&s===s.toUpperCase())s=s.toLowerCase().replace(/^\w/,c=>c.toUpperCase());return s};
window.menuClean=clean;
window.menuHTML=function(d){
  const h=d.house,G=d.guests||[],N=d.next||[];
  const brand=`<div class="mbrand"><img src="logo.png" alt="" width="120" height="97" ${d.logoId?`id="${d.logoId}" draggable="false"`:''}><div><b>${esc(d.cafe||'Sloth Coffee Co')}</b><span>What’s on today</span></div></div>`;
  const house=h&&h.name?`<div class="mhouse"><div class="mk">House espresso${h.season?' · '+esc(h.season):''}</div><b>${esc([h.roaster,h.name].filter(Boolean).join(' '))}</b>${(x=>x?`<div class="md">${esc(x)}</div>`:'')([h.origins,h.varietal,h.process].map(clean).filter(Boolean).join(' · '))}${h.notes?`<em>${esc(clean(h.notes))}</em>`:''}</div>`:'';
  const card=g=>{const det=[g.origin,g.varietal,g.process].map(clean).filter(Boolean).join(' · ');
    return `<div class="mnow"><div class="mk">${esc(g.label)}</div><h2>${esc(clean(g.coffee))}</h2><div class="mr">${esc(g.roaster)}${g.place?' · '+esc(g.place):''}</div>${det?`<div class="md">${esc(det)}</div>`:''}
    ${g.notes?`<div class="mtaste"><div class="mk">Tasting notes</div><p>${esc(clean(g.notes))}</p></div>`:''}${g.bags&&g.bags.length?`<div class="mbag">Take some home · ${esc(g.bags.join(', '))}</div>`:''}${g.rate||''}</div>`};
  const next=N.length?`<div class="mnext"><div class="mk">Coming up</div>${N.map(n=>`<div>${n.label?esc(n.label)+': ':''}<b>${esc(clean(n.coffee))}</b> <span>${esc(n.roaster)} · from ${esc(n.from)}</span></div>`).join('')}</div>`:'';
  const fact=window.slothFact?`<p class="sfact"><b>Sloth fact of the day</b> ${esc(window.slothFact())}</p>`:'';
  return `${brand}<hr class="mrule">${house}<div class="mgrid">${G.length?G.map(card).join(''):'<div class="mnow"><h2>New guest coming soon</h2></div>'}</div>
   ${G.length?'<p class="mask">Want to know more about these coffees? Ask us at the counter.</p>':''}${next||fact?`<div class="mbot">${next}${fact}</div>`:''}`};
})();
