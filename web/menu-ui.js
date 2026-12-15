/* Builds the customer page markup. Shared by menu.html and the in-app customer screen. */
(function(){
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const clean=v=>{let s=String(v??'').trim().replace(/[\s.,;:]+$/,'');if(/[A-Z]/.test(s)&&s===s.toUpperCase())s=s.replace(/[A-Za-z0-9-]+/g,w=>/\d/.test(w)||w.length<=2?w:w.toLowerCase()).replace(/^[a-z]/,c=>c.toUpperCase());return s};
window.menuClean=clean;
const BREWSVG={espresso:'<path d="M2.5 7.5h12v2.5a4.5 4.5 0 0 1-4.5 4.5H7a4.5 4.5 0 0 1-4.5-4.5z"/><path d="M14.5 8.5h6.2a1.2 1.2 0 0 1 0 2.4h-6.2"/><path d="M7 14.5v2M10 14.5v2"/><path d="M7 19.5v.5M10 19.5v1"/>',filter:'<path d="M4 6h16l-6 8h-4z"/><path d="M10 14v2h4v-2"/><path d="M6 19h12"/><path d="M8 21h8"/><path d="M12 2.5v1.5"/>'};
window.brewIcon=(b,cls)=>{b=b==='filter'?'filter':'espresso';const n=b==='filter'?'Filter':'Espresso';return `<span class="${cls||'mbrew'}" title="${n}" role="img" aria-label="${n}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${BREWSVG[b]}</svg></span>`};
window.menuHTML=function(d){
  const h=d.house,G=d.guests||[],N=d.next||[];
  const brand=`<div class="mbrand${/^sloth coffee/i.test(d.cafe||'Sloth Coffee Co')?' haswm':''}"><img src="logo.png" alt="" width="120" height="97" ${d.logoId?`id="${d.logoId}" draggable="false"`:''}><div>${/^sloth coffee/i.test(d.cafe||'Sloth Coffee Co')?`<img class="mwm" src="wordmark-cream.png" alt="${esc(d.cafe||'Sloth Coffee Co')}" width="318" height="140" draggable="false">`:`<b>${esc(d.cafe)}</b>`}<span>What’s on today</span></div></div>`;
  const house=h&&h.name?`<div class="mhouse"><div class="mk">House espresso${h.season?' · '+esc(h.season):''}</div><b>${esc([h.roaster,h.name].filter(Boolean).join(' '))}</b>${(x=>x?`<div class="md">${esc(x)}</div>`:'')([h.origins,h.varietal,h.process].map(clean).filter(Boolean).join(' · '))}${h.notes?`<em>${esc(clean(h.notes))}</em>`:''}</div>`:'';
  const card=g=>{const det=[g.origin,g.varietal,g.process].map(clean).filter(Boolean).join(' · ');
    return `<div class="mnow">${g.brew?window.brewIcon(g.brew):''}<div class="mk">${esc(g.label)}</div><h2>${esc(clean(g.coffee))}</h2><div class="mr">${esc(g.roaster)}${g.place?' · '+esc(g.place):''}</div>${det?`<div class="md">${esc(det)}</div>`:''}
    ${g.notes?`<div class="mtaste"><div class="mk">Tasting notes</div><p>${esc(clean(g.notes))}</p></div>`:''}${g.bags&&g.bags.length?`<div class="mbag">Take some home · ${esc(g.bags.join(', '))}</div>`:''}${g.rate||''}</div>`};
  const next=N.length?`<div class="mnext"><div class="mk">Coming up</div>${N.map(n=>`<div>${n.label?esc(n.label)+': ':''}<b>${esc(clean(n.coffee))}</b> <span>${esc(n.roaster)} · from ${esc(n.from)}</span></div>`).join('')}</div>`:'';
  const fact=window.slothFact?`<p class="sfact"><b>Sloth fact of the day</b> ${esc(window.slothFact())}</p>`:'';
  return `${brand}<hr class="mrule">${house}<div class="mgrid">${G.length?G.map(card).join(''):'<div class="mnow"><h2>New guest coming soon</h2></div>'}</div>
   ${G.length?'<p class="mask">Want to know more about these coffees? Ask us at the counter.</p>':''}${next||fact?`<div class="mbot">${next}${fact}</div>`:''}`};
})();
