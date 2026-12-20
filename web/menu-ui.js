/* Customer page v2 ("Tasting room"). Builds the What's on markup. Shared by the QR page and the in-app customer screen. */
(function(){
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const clean=v=>{let s=String(v??'').trim().replace(/[\s.,;:]+$/,'');if(/[A-Z]/.test(s)&&s===s.toUpperCase())s=s.replace(/[A-Za-z0-9-]+/g,w=>/\d/.test(w)||w.length<=2?w:w.toLowerCase()).replace(/^[a-z]/,c=>c.toUpperCase());return s};
window.menuClean=clean;
/* altitude: "1950", "1,800-2,000", "1800 masl" -> "1,950 masl" */
window.mASL=v=>{const t=String(v??'').trim();if(!t)return '';const nums=t.match(/\d[\d,.]*/g);if(!nums)return t;const f=x=>Number(x.replace(/[,.]/g,'')).toLocaleString('en-GB');return nums.slice(0,2).map(f).join('–')+' masl'};
const BREWSVG={espresso:'<path d="M2.5 7.5h12v2.5a4.5 4.5 0 0 1-4.5 4.5H7a4.5 4.5 0 0 1-4.5-4.5z"/><path d="M14.5 8.5h6.2a1.2 1.2 0 0 1 0 2.4h-6.2"/><path d="M7 14.5v2M10 14.5v2"/><path d="M7 19.5v.5M10 19.5v1"/>',filter:'<path d="M4 6h16l-6 8h-4z"/><path d="M10 14v2h4v-2"/><path d="M6 19h12"/><path d="M8 21h8"/><path d="M12 2.5v1.5"/>'};
window.brewIcon=(b,cls)=>{b=b==='filter'?'filter':'espresso';const n=b==='filter'?'Filter':'Espresso';return `<span class="${cls||'mbrew'}" title="${n}" role="img" aria-label="${n}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${BREWSVG[b]}</svg></span>`};

/* Flavour families, same colours as the passport's tasting wheel */
const FAM=[
 ['#d3dc4e',/lemon|lime|orange(?! blossom)|grapefruit|bergamot|mandarin|citrus|citric|yuzu|clementine|tangerine|satsuma|kumquat|pomelo|marmalade|zest/],
 ['#e07070',/berr|strawb|raspb|blueb|blackb|currant|cranb|cherr|plum|apple|pear|grape|raisin|fig|date|peach|apricot|nectar|mango|pineapple|passion|lychee|papaya|guava|tropical|fruit|jam|grenadine|laces|melon|kiwi|pomegran/],
 ['#c792d8',/jasmine|rose|hibiscus|blossom|lavender|elderflower|chamomile|floral|tea|violet|honeysuckle/],
 ['#e8b551',/caramel|toffee|honey|sugar|maple|molasses|vanilla|marzipan|butterscotch|syrup|sweet|candy|treacle|panela/],
 ['#b07f5c',/choc|cocoa|fudge|almond|hazel|walnut|pecan|peanut|praline|nut|brownie/],
 ['#db8a55',/cinnamon|clove|nutmeg|cardamom|ginger|pepper|anise|spice|allspice/],
 ['#9a8a7c',/toast|malt|cereal|biscuit|smok|tobacco|cedar|wood|roast|bread/],
 ['#84b870',/herb|grass|green|cucumber|tomato|vegetal|savou?ry/],
 ['#b0577f',/wine|rum|whisk|brandy|liquor|boozy|ferment|cola|kombucha/]];
const famColor=n=>{const l=n.toLowerCase();for(const [c,re] of FAM)if(re.test(l))return c;return '#e9c98f'};
window.flavourColor=n=>famColor0(String(n||''))||famColor(String(n||''));
const notesOf=s=>clean(s).split(/\s*(?:,|&|\+|\/|\band\b)\s*/i).map(x=>x.trim()).filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1));

/* Origin → country on the coffee map */
const ALIAS={sumatra:'Indonesia',java:'Indonesia',sulawesi:'Indonesia',flores:'Indonesia',bali:'Indonesia',aceh:'Indonesia',gayo:'Indonesia',toraja:'Indonesia',yirgacheffe:'Ethiopia',yirgachefe:'Ethiopia',sidama:'Ethiopia',sidamo:'Ethiopia',guji:'Ethiopia',limu:'Ethiopia',harrar:'Ethiopia',kaffa:'Ethiopia',huila:'Colombia',nariño:'Colombia',narino:'Colombia',cauca:'Colombia',tolima:'Colombia',antioquia:'Colombia',minas:'Brazil',cerrado:'Brazil',mogiana:'Brazil',kiambu:'Kenya',nyeri:'Kenya',kirinyaga:'Kenya',embu:'Kenya',congo:'Dem. Rep. Congo',drc:'Dem. Rep. Congo',kivu:'Dem. Rep. Congo',salvador:'El Salvador',dominican:'Dominican Rep.','costa rica':'Costa Rica',png:'Papua New Guinea',papua:'Papua New Guinea',kona:'Hawaii',yunnan:'China',antigua:'Guatemala',huehuetenango:'Guatemala',acatenango:'Guatemala',cajamarca:'Peru',chiapas:'Mexico',oaxaca:'Mexico',veracruz:'Mexico',tarrazu:'Costa Rica',boquete:'Panama',chikmagalur:'India',karnataka:'India'};
function countryOf(s){const M=window.COFFEE_MAP;if(!M||!s)return '';const k=String(s).toLowerCase();
  for(const c of Object.keys(M.c))if(!c.endsWith('@')&&k.includes(c.toLowerCase()))return c;
  for(const [a,c] of Object.entries(ALIAS))if(k.includes(a)&&M.c[c])return c;return ''}
let MID=0;
function mapSvg(country){const M=window.COFFEE_MAP;if(!M)return '';const id='wm'+(++MID),at=country&&M.c[country+'@'];
  const paths=Object.keys(M.c).filter(c=>!c.endsWith('@')).map(c=>`<path d="${M.c[c]}"${c===country?' class="on"':''}/>`).join('');
  const lines=[0.25,0.5,0.75].map(f=>`<line x1="0" x2="${M.w}" y1="${(M.h*f).toFixed(0)}" y2="${(M.h*f).toFixed(0)}"/>`).join('');
  return `<svg class="wmapsvg" viewBox="0 0 ${M.w} ${M.h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1"/></pattern></defs><g class="wgrid">${lines}</g>${M.land?`<path class="wworld" d="${M.land}"/>`:''}<g class="wland">${paths}</g>${at?`<g class="wpin" transform="translate(${at[0]} ${at[1]})"><circle class="wring" r="10"/><circle class="wring w2" r="10"/><circle class="wdot" r="7"/></g>`:''}</svg>`}

const DAY=86400000,parse=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
function until(end){if(!end)return '';const t=new Date();t.setHours(0,0,0,0);const e=parse(end),n=Math.round((e-t)/DAY);
  if(n<0)return '';if(n===0)return '<b>Last day</b> today';if(n===1)return 'Until <b>tomorrow</b>';
  return 'Until <b>'+e.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+'</b>'}
const WORDS=['No','One','Two','Three','Four','Five'];

/* Shared flavour wheel (passport tasting + HQ cupping sheet) */
window.FLAVOUR_WHEEL=[
 ['fruity','Fruity','#e07070',[['Berries',['Strawberry','Raspberry','Blueberry','Blackberry','Blackcurrant','Cranberry']],['Stone fruit',['Peach','Apricot','Nectarine','Cherry','Plum']],['Tropical',['Mango','Pineapple','Passion fruit','Lychee','Papaya','Guava']],['Orchard & dried',['Red apple','Green apple','Pear','Grape','Raisin','Fig','Date']]]],
 ['citrus','Citrus','#d3dc4e',[['',['Lemon','Lime','Orange','Blood orange','Grapefruit','Bergamot','Mandarin','Yuzu','Lemon zest']]]],
 ['floral','Floral','#c792d8',[['',['Jasmine','Rose','Hibiscus','Orange blossom','Lavender','Elderflower','Chamomile','Black tea']]]],
 ['sweet','Sweet','#e8b551',[['',['Caramel','Toffee','Honey','Brown sugar','Maple syrup','Molasses','Vanilla','Marzipan','Butterscotch']]]],
 ['choc','Choc & nut','#b07f5c',[['Chocolate',['Milk chocolate','Dark chocolate','Cocoa','Fudge']],['Nuts',['Almond','Hazelnut','Walnut','Pecan','Peanut','Praline']]]],
 ['spice','Spice','#db8a55',[['',['Cinnamon','Clove','Nutmeg','Cardamom','Ginger','Black pepper','Anise']]]],
 ['roast','Roasty','#9a8a7c',[['',['Toast','Malt','Cereal','Biscuit','Smoke','Tobacco','Cedar']]]],
 ['green','Green','#84b870',[['',['Fresh herbs','Green tea','Grass','Cucumber','Tomato','Green pepper']]]],
 ['boozy','Boozy','#b0577f',[['',['Red wine','White wine','Rum','Whisky','Brandy','Cola','Fermented']]]]];
window.flavourWheelSvg=(act,sel,cf)=>{const G=window.FLAVOUR_WHEEL,R=118,r=46,c=130,N=G.length,pt=(a,x)=>[c+x*Math.sin(a),c-x*Math.cos(a)],cnt={};(sel||[]).forEach(n=>{const f=cf&&cf[n]||(G.find(w=>w[3].some(g=>g[1].includes(n)))||[])[0];if(f)cnt[f]=(cnt[f]||0)+1});
  return `<svg class="fwsvg" viewBox="0 0 260 260" role="group" aria-label="Flavour wheel">${G.map((w,i)=>{const a0=i/N*2*Math.PI+.014,a1=(i+1)/N*2*Math.PI-.014,am=(a0+a1)/2,on=w[0]===act,o=on?7:0,dx=o*Math.sin(am),dy=-o*Math.cos(am),[x0,y0]=pt(a0,R),[x1,y1]=pt(a1,R),[x2,y2]=pt(a1,r),[x3,y3]=pt(a0,r),[tx,ty]=pt(am,(R+r)/2),[bx,by]=pt(am,R-13);
   return `<g class="fwseg${on?' on':''}${act&&!on?' dim':''}" data-wf="${w[0]}" transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})" role="button" tabindex="0" aria-label="${w[1]}"><path d="M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A${r} ${r} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)}Z" fill="${w[2]}"/><text x="${tx.toFixed(1)}" y="${(ty+4).toFixed(1)}" text-anchor="middle">${w[1]}</text>${cnt[w[0]]?`<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="9" class="fwdot"/><text class="fwn" x="${bx.toFixed(1)}" y="${(by+4).toFixed(1)}" text-anchor="middle">${cnt[w[0]]}</text>`:''}</g>`}).join('')}<text x="130" y="134" text-anchor="middle" class="fwc">${act?G.find(w=>w[0]===act)[1]:'Tap a slice'}</text></svg>`};
const famColor0=n=>{const G=window.FLAVOUR_WHEEL,l=String(n).toLowerCase();for(const w of G)if(w[3].some(g=>g[1].some(x=>x.toLowerCase()===l)))return w[2];return ''};

/* smooth, loopable gradient through the note colours (for the animated colour bars) */
window.flavourGrad=cols=>{const C=cols&&cols.length?cols:['#e9c98f'],L=C.length>1?[...C,...[...C].reverse().slice(1)]:[C[0],'#f0e3d5',C[0]];return L.map((c,i)=>`${c} ${(i/(L.length-1)*100).toFixed(1)}%`).join(',')};
window.flavourNotes=s=>notesOf(s||'');
/* Pourover menu (?pour): a short list of hand-brewed coffees, numbered so it's easy to order by number */
const famOfNote=n=>{const c=window.flavourColor(n);const w=window.FLAVOUR_WHEEL.find(x=>x[2]===c);return w?w[0]:''};
window.pourFamilies=items=>{const have=new Set();items.forEach(g=>notesOf(g.notes||'').forEach(n=>{const f=famOfNote(n);if(f)have.add(f)}));return window.FLAVOUR_WHEEL.filter(w=>have.has(w[0]))};
window.pourMatch=(g,fam)=>!fam||notesOf(g.notes||'').some(n=>famOfNote(n)===fam);
window.pourHTML=function(d){
  const I=d.items||[],isSloth=/^sloth coffee/i.test(d.cafe||'Sloth Coffee Co'),fams=window.pourFamilies(I),fam=fams.some(w=>w[0]===d.fam)?d.fam:'';
  const today=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  const top=`<div class="wbar"><div class="wbrand"><img class="wlogo" src="logo.png" alt="" width="120" height="97">${isSloth?`<img class="wwm" src="wordmark-cream.png" alt="${esc(d.cafe||'Sloth Coffee Co')}" width="318" height="140" draggable="false">`:`<b>${esc(d.cafe)}</b>`}</div><div class="wdate"><span class="wlive"></span>${esc(today)}</div></div>`;
  const head=`<div class="phead"><div class="weye">Brewed by hand, one cup at a time</div><h1>Pourover menu</h1>${I.length?`<p>${I.length===1?'One coffee':(['','','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'][I.length]||I.length)+' coffees'} on the bar. Order by number, or ask us to pick one for you.</p>`:''}</div>`;
  const mood=fams.length>1?`<div class="pmood"><div class="weye">In the mood for</div><div class="pchips" role="group" aria-label="Filter by flavour"><button type="button" data-pf="" class="${fam?'':'on'}" aria-pressed="${!fam}">Anything</button>${fams.map(w=>`<button type="button" data-pf="${w[0]}" style="--c:${w[2]}" class="${fam===w[0]?'on':''}" aria-pressed="${fam===w[0]}"><i></i>${esc(w[1])}</button>`).join('')}</div></div>`:'';
  const card=(g,i)=>{const nl=notesOf(g.notes||''),cols=nl.map(window.flavourColor),co=countryOf(g.origin),hit=window.pourMatch(g,fam);
    const grad=window.flavourGrad(cols);
    const facts=[...[g.origin,g.varietal,g.process].map(clean),window.mASL(g.altitude)].filter(Boolean);
    return `<li class="pcard${hit?'':' dim'}${g.out?' sold':''}${g.stamped?' got':''}" style="--a:${cols[0]||'#e9c98f'};--b:${cols[1]||cols[0]||'#e9c98f'};--spec:linear-gradient(90deg,${grad});--i:${i}" data-pid="${esc(g.id)}">
     <div class="pnum" aria-hidden="true">${String(i+1).padStart(2,'0')}</div>
     <div class="pmain"><div class="ptitle"><h2><span class="sr">Number ${i+1}: </span>${esc(clean(g.coffee))}</h2>${g.price?`<span class="pprice">${esc(g.price)}</span>`:''}</div>
      <p class="wroast">${esc(g.roaster)}${g.place?`<span> · ${esc(g.place)}</span>`:''}</p>${g.out?'<span class="ptag out">Sold out for today</span>':g.few?`<span class="ptag">Last ${g.few===1?'cup':g.few+' cups'}</span>`:''}
      ${nl.length?`<ul class="wnotes">${nl.map(x=>`<li style="--c:${window.flavourColor(x)}"><i></i>${esc(x)}</li>`).join('')}</ul><div class="wspec" aria-hidden="true"></div>`:''}
      ${facts.length?`<p class="pfacts">${facts.map(esc).join('<span aria-hidden="true"> · </span>')}</p>`:''}
      <details class="pfold"${g.open?' open':''}><summary>${d.view?'Where it’s grown':g.stamped?`<span class="pgot">${g.vote==='up'?'♥ Loved it · ':''}In your coffee passport</span>`:'Tried it? Stamp your passport'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
       <div class="pin">${window.COFFEE_MAP&&co?`<div class="wmap pmap">${mapSvg(co)}<span class="wco">${esc(co)}</span></div>`:''}${g.rate||''}</div></details></div></li>`};
  const fact=window.slothFact?`<p class="wfact"><span class="weye">Sloth fact of the day</span>${esc(window.slothFact())}</p>`:'';
  return `<div class="wv2 pv">${top}${head}${mood}${I.length?`<ol class="plist">${I.map(card).join('')}</ol>`:'<p class="pempty">The pourover menu is being brewed. Ask us at the counter what’s on.</p>'}
   <div class="pnav"><a class="pswap" href="${d.view?'menu.html?view':'menu.html'}">Today’s guest coffees<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a></div>${fact?`<div class="wfoot">${fact}</div>`:''}</div>`};

window.menuHTML=function(d){
  const h=d.house,G=d.guests||[],N=d.next||[],isSloth=/^sloth coffee/i.test(d.cafe||'Sloth Coffee Co');
  const today=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  const top=`<div class="wbar"><div class="wbrand"><img class="wlogo" src="logo.png" alt="" width="120" height="97" ${d.logoId?`id="${d.logoId}" draggable="false"`:''}>${isSloth?`<img class="wwm" src="wordmark-cream.png" alt="${esc(d.cafe||'Sloth Coffee Co')}" width="318" height="140" draggable="false">`:`<b>${esc(d.cafe)}</b>`}</div><div class="wdate"><span class="wlive"></span>${esc(today)}</div></div>`;
  const n=G.length;
  const dots=list=>`<ul class="wnotes">${list.map(x=>`<li style="--c:${window.flavourColor(x)}"><i></i>${esc(x)}</li>`).join('')}</ul>`;
  const house=h&&h.name?(()=>{const spec=[h.origins,h.varietal,h.process].map(clean).filter(Boolean).join(' · '),nl=notesOf(h.notes||'');
    return `<div class="whouse"><div class="weye">House espresso${h.season?' · '+esc(h.season):''}</div><div class="whmain"><b>${esc([h.roaster,h.name].filter(Boolean).join(' '))}</b>${spec?`<span>${esc(spec)}</span>`:''}</div>${nl.length?dots(nl):''}</div>`})():'';
  const card=(g,i)=>{const nl=notesOf(g.notes||''),cols=nl.map(window.flavourColor),co=countryOf(g.origin),u=until(g.end);
    const grad=window.flavourGrad(cols);
    const facts=[['Origin',clean(g.origin)],['Variety',clean(g.varietal)],['Process',clean(g.process)],['Altitude',window.mASL(g.altitude)]].filter(x=>x[1]);
    return `<div class="wcard" style="--a:${cols[0]||'#e9c98f'};--b:${cols[1]||cols[0]||'#e9c98f'};--spec:linear-gradient(90deg,${grad});--i:${i}">
     <div class="wtop">${g.brew?window.brewIcon(g.brew,'wbrew'):''}<span class="weye">${esc(g.label)}</span>${u?`<span class="wuntil">${u}</span>`:''}</div>
     <h2>${esc(clean(g.coffee))}</h2><p class="wroast">${esc(g.roaster)}${g.place?`<span> · ${esc(g.place)}</span>`:''}</p>
     ${nl.length?`<div class="wtaste"><div class="weye">Tastes like</div>${dots(nl)}<div class="wspec" aria-hidden="true"></div></div>`:''}
     ${window.COFFEE_MAP?`<div class="wmap">${mapSvg(co)}${co?`<span class="wco">${esc(co)}</span>`:''}</div>`:''}
     ${facts.length?`<dl class="wfacts">${facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}
     ${g.bags&&g.bags.length?`<div class="wbag">Take some home · ${esc(g.bags.join(', '))}</div>`:''}${g.rate||''}</div>`};
  const next=N.length?`<div class="wnext"><div class="weye">Next on the bar</div><ol>${N.map(x=>`<li><time>${esc(x.from)}</time><span><b>${esc(clean(x.coffee))}</b> ${esc(x.roaster)}${x.label?' · '+esc(x.label):''}</span></li>`).join('')}</ol></div>`:'';
  const fact=window.slothFact?`<p class="wfact"><span class="weye">Sloth fact of the day</span>${esc(window.slothFact())}</p>`:'';
  /* pourover strip (customer screen): a QR to the pourover menu + the selection drifting past in a loop */
  const P=d.pour||[];const pcard=(g,i)=>{const nl=notesOf(g.notes||''),cols=nl.map(window.flavourColor),meta=[clean(g.origin),g.altitude?window.mASL(g.altitude):'',clean(g.process)].filter(Boolean);
    return `<div class="wpc${g.out?' out':''}" style="--spec:linear-gradient(90deg,${window.flavourGrad(cols)});--a:${cols[0]||'#e9c98f'}"><span class="wpn">${String(g.n||i+1).padStart(2,'0')}</span><div class="wpm"><b>${esc(clean(g.coffee))}</b><small>${esc(g.roaster)}${g.price?` · <em>${esc(g.price)}</em>`:''}</small>${nl.length?`<ul class="wnotes">${nl.slice(0,3).map(x=>`<li style="--c:${window.flavourColor(x)}"><i></i>${esc(x)}</li>`).join('')}</ul>`:''}${meta.length?`<p>${meta.map(esc).join(' · ')}</p>`:''}${g.out?'<span class="wpout">Sold out</span>':''}</div></div>`};
  const pour=P.length?`<div class="wpour"${d.pourQr?'':' data-noqr'}>${d.pourQr?`<div class="wpqr"><div class="wpqrc">${d.pourQr}</div><div><span class="weye">Pourover menu</span><b>Scan to see every coffee</b><small>Order by number at the counter</small></div></div>`:''}<div class="wptrack" style="--n:${P.length}"><div class="wpbelt">${P.map(pcard).join('')}${P.length>2?`<span aria-hidden="true" style="display:contents">${P.map(pcard).join('')}</span>`:''}</div></div></div>`:'';
  return `<div class="wv2${P.length?' haspour':''}">${house?top.replace('<div class="wdate">',house.replace('<div class="whouse">','<div class="whouse whbar" aria-hidden="true">')+'<div class="wdate">'):top}${house}<div class="mgrid wgrid2">${n?G.map(card).join(''):''}</div>
   ${n&&!P.length?'<p class="wask">Want to know more? Ask us at the counter.</p>':''}${pour}${next||fact?`<div class="wfoot">${next}${fact}</div>`:''}</div>`};
})();

/* Pourover strip: auto-scrolls, can be dragged/flicked, then eases back to auto speed. One loop for any .wptrack on the page (survives re-renders). */
(function(){if(window.__wbelt)return;window.__wbelt=1;
  const RM=matchMedia('(prefers-reduced-motion: reduce)');
  const st={x:0,v:0,drag:null,idle:0,last:0};
  const period=b=>(b.scrollWidth+14)/2;
  const wrap=(x,p)=>p>0?((x%p)+p)%p:0;
  function frame(t){const dt=Math.min(.05,st.last?(t-st.last)/1000:0);st.last=t;
    const tr=document.querySelector('.wptrack');const b=tr&&tr.querySelector('.wpbelt');
    if(b){tr.classList.add('wjs');const dup=!!b.querySelector('span[aria-hidden]'),p=dup?period(b):0;
      const n=Number(getComputedStyle(tr).getPropertyValue('--n'))||3,auto=RM.matches||!dup?0:p/(n*9);
      if(!st.drag){st.idle+=dt;
        if(Math.abs(st.v)>auto+1){st.v*=Math.pow(.06,dt)}          /* momentum decays */
        else if(st.idle>2.5){st.v+=(auto-st.v)*Math.min(1,dt*1.5)}  /* ease back to auto speed */
        else st.v*=Math.pow(.02,dt);
        st.x+=st.v*dt}
      if(dup)st.x=wrap(st.x,p);else{const max=Math.max(0,b.scrollWidth-tr.clientWidth);if(st.x<0||st.x>max){st.x=Math.min(max,Math.max(0,st.x));st.v=0}}
      b.style.transform=`translate3d(${-st.x}px,0,0)`}
    requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
  document.addEventListener('pointerdown',e=>{const tr=e.target.closest('.wptrack');if(!tr||e.button>0)return;
    st.drag={id:e.pointerId,px:e.clientX,pt:performance.now(),moved:0,tr};st.v=0;tr.classList.add('wgrab');try{tr.setPointerCapture(e.pointerId)}catch(_){}});
  document.addEventListener('pointermove',e=>{const d=st.drag;if(!d||e.pointerId!==d.id)return;const now=performance.now(),dx=e.clientX-d.px,dt=Math.max(1,now-d.pt)/1000;
    st.x-=dx;d.moved+=Math.abs(dx);const iv=-dx/dt;st.v=st.v*.6+iv*.4;d.px=e.clientX;d.pt=now});
  const up=e=>{const d=st.drag;if(!d||e.pointerId!==d.id)return;if(performance.now()-d.pt>80)st.v=0;st.v=Math.max(-4000,Math.min(4000,st.v));st.idle=0;d.tr.classList.remove('wgrab');st.drag=null};
  document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
  document.addEventListener('wheel',e=>{const tr=e.target.closest('.wptrack');if(!tr||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;e.preventDefault();st.x+=e.deltaX;st.v=0;st.idle=0},{passive:false});
})();
