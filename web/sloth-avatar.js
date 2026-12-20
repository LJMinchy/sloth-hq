/* Sloth HQ: build-a-sloth avatars (used in the header, the message board and the team list).
   An avatar is a small object of choices, e.g. {fur:1,eyes:'sleepy',hat:'beanie',hatc:3}. slothAvatarSvg(a) draws it. */
(function () {
  const FUR = ['#a07c5a', '#8a6a4f', '#6b5040', '#b9a083', '#cdb89a', '#5a4a3f', '#9b8a7a', '#c48f5e', '#e2d2bb', '#7d6e63'];
  const FACE = ['#efe2cf', '#e6d3b8', '#f7efe4', '#d9c3a5', '#f1dccb'];
  const PATCH = ['#5b4232', '#6e5038', '#433429', '#7a5c44', '#2f2620'];
  const BG = ['#1d2740', '#f0e3d5', '#9fb7a0', '#d98c6a', '#e8bf5a', '#8fb4d6', '#b8a3d4', '#e9a7b4', '#2f7a47', '#c8382a'];
  const COL = ['#c8382a', '#2f7a47', '#1d2740', '#e0a526', '#6a4c93', '#2b8aa0', '#e07a9a', '#f0e3d5', '#3a3a3a', '#d7743c'];
  const OPTS = {
    eyes: [['round', 'Round'], ['sleepy', 'Sleepy'], ['happy', 'Happy'], ['wink', 'Wink'], ['sparkle', 'Sparkly'], ['half', 'Unbothered'], ['lash', 'Lashes'], ['wide', 'Wide awake']],
    mouth: [['smile', 'Smile'], ['grin', 'Grin'], ['o', 'Ooh'], ['tongue', 'Cheeky'], ['smirk', 'Smirk'], ['flat', 'Deadpan'], ['buck', 'Buck tooth'], ['yawn', 'Yawn']],
    hair: [['none', 'None'], ['tuft', 'Tuft'], ['shaggy', 'Shaggy fringe'], ['mohawk', 'Mohawk'], ['curl', 'Curl'], ['swoop', 'Swoop'], ['bun', 'Top bun']],
    hat: [['none', 'None'], ['beanie', 'Beanie'], ['cap', 'Cap'], ['beret', 'Beret'], ['bucket', 'Bucket hat'], ['bandana', 'Bandana'], ['headphones', 'Headphones'], ['flower', 'Flower'], ['crown', 'Crown'], ['party', 'Party hat']],
    glasses: [['none', 'None'], ['round', 'Round'], ['square', 'Square'], ['sunnies', 'Sunnies'], ['heart', 'Hearts'], ['monocle', 'Monocle']],
    cheeks: [['none', 'None'], ['blush', 'Blush'], ['freckles', 'Freckles'], ['both', 'Both']],
    top: [['apron', 'Apron'], ['tee', 'T-shirt'], ['hoodie', 'Hoodie'], ['scarf', 'Scarf'], ['bowtie', 'Bow tie'], ['none', 'Just me']],
    extra: [['none', 'None'], ['coffee', 'Coffee'], ['leaf', 'Leaf snack'], ['badge', 'Pin badge'], ['zzz', 'Zzz'], ['star', 'Gold star']]
  };
  const DEF = { fur: 0, face: 0, patch: 0, bg: 2, eyes: 'round', mouth: 'smile', hair: 'tuft', hc: -1, hat: 'none', hatc: 0, glasses: 'none', cheeks: 'blush', top: 'apron', tc: 2, extra: 'none' };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const val = (L, i, fb) => L[((Number.isInteger(+i) ? +i : -1) % L.length + L.length) % L.length] || fb;
  function norm(a) { const o = { ...DEF, ...(a && typeof a === 'object' ? a : {}) }; if (o.extra === 'pencil') o.extra = 'badge'; for (const k in OPTS) if (!OPTS[k].some(x => x[0] === o[k])) o[k] = DEF[k]; return o; }
  function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const t = f < 0 ? 0 : 255, p = Math.abs(f); r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
  const light = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 160; };
  let seq = 0;
  function svg(a, opt) {
    a = norm(a); opt = opt || {};
    const id = 'sav' + (++seq), fur = val(FUR, a.fur, FUR[0]), face = val(FACE, a.face, FACE[0]), patch = val(PATCH, a.patch, PATCH[0]), bg = val(BG, a.bg, BG[0]);
    const hair = a.hc < 0 ? shade(fur, -0.18) : val(COL, a.hc, fur), hatc = val(COL, a.hatc, COL[0]), tc = val(COL, a.tc, COL[2]), ink = '#1b130e', furD = shade(fur, -0.22);
    const P = [];
    P.push(`<circle cx="60" cy="60" r="60" fill="${bg}"/>`);
    /* body */
    const sh = `M8 124 Q12 98 60 96 Q108 98 112 124Z`;
    if (a.top === 'tee' || a.top === 'hoodie') { P.push(`<path d="${sh}" fill="${tc}"/>`); if (a.top === 'hoodie') P.push(`<path d="M30 101 Q60 116 90 101" fill="none" stroke="${shade(tc, -0.25)}" stroke-width="5" stroke-linecap="round"/><path d="M52 108 v10 M68 108 v10" stroke="${light(tc) ? '#5a4a3f' : '#f0e3d5'}" stroke-width="2" stroke-linecap="round"/>`); else P.push(`<path d="M46 98 Q60 108 74 98" fill="none" stroke="${shade(tc, -0.2)}" stroke-width="3"/>`); }
    else { P.push(`<path d="${sh}" fill="${fur}"/><path d="M40 100 Q60 112 80 100" fill="none" stroke="${furD}" stroke-width="2" opacity=".5"/>`); if (a.top === 'apron') P.push(`<path d="M42 104 L42 124 L78 124 L78 104 Q60 110 42 104Z" fill="${tc}"/><path d="M42 104 L34 97 M78 104 L86 97" stroke="${tc}" stroke-width="4" stroke-linecap="round"/><rect x="53" y="112" width="14" height="9" rx="2" fill="${shade(tc, -0.2)}"/>`); }
    /* head */
    P.push(`<ellipse cx="60" cy="60" rx="40" ry="38" fill="${fur}"/>`);
    if (a.hat !== 'headphones') P.push(`<ellipse cx="22" cy="58" rx="5" ry="6" fill="${furD}"/><ellipse cx="98" cy="58" rx="5" ry="6" fill="${furD}"/>`);
    P.push(`<ellipse cx="60" cy="66" rx="31" ry="27" fill="${face}"/><ellipse cx="60" cy="46" rx="17" ry="13" fill="${face}"/>`);
    P.push(`<ellipse cx="44" cy="61" rx="13" ry="7.6" fill="${patch}" transform="rotate(-16 44 61)"/><ellipse cx="76" cy="61" rx="13" ry="7.6" fill="${patch}" transform="rotate(16 76 61)"/>`);
    /* eyes */
    const E = (x, s) => {
      const t = `translate(${x} 60.5)`;
      if (s === 'sleepy') return `<path transform="${t}" d="M-4.6 -0.6 Q0 3.6 4.6 -0.6" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
      if (s === 'happy') return `<path transform="${t}" d="M-4.6 1.8 Q0 -5 4.6 1.8" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
      if (s === 'half') return `<g transform="${t}"><path d="M-4.4 0 A4.4 4.4 0 0 0 4.4 0Z" fill="${ink}"/><path d="M-5 0 H5" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><circle cx="1.6" cy="1.4" r="1" fill="#fff"/></g>`;
      if (s === 'wide') return `<g transform="${t}"><circle r="5.2" fill="#fff"/><circle r="2.6" fill="${ink}"/><circle cx=".9" cy="-1" r=".9" fill="#fff"/></g>`;
      const r = s === 'sparkle' ? 5 : 4.3;
      let g = `<g transform="${t}"><circle r="${r}" fill="${ink}"/><circle cx="1.5" cy="-1.6" r="${s === 'sparkle' ? 1.7 : 1.35}" fill="#fff"/>`;
      if (s === 'sparkle') g += `<circle cx="-1.8" cy="1.6" r=".8" fill="#fff"/>`;
      if (s === 'lash') g += `<path d="${x < 60 ? 'M-3.4 -3 l-2.6 -2.4 M-0.6 -4.3 l-1 -3.2' : 'M3.4 -3 l2.6 -2.4 M0.6 -4.3 l1 -3.2'}" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`;
      return g + '</g>';
    };
    if (a.eyes === 'wink') P.push(E(46.5, 'round'), E(73.5, 'happy')); else P.push(E(46.5, a.eyes), E(73.5, a.eyes));
    /* cheeks */
    if (a.cheeks === 'blush' || a.cheeks === 'both') P.push(`<ellipse cx="38" cy="75" rx="5.5" ry="3.6" fill="#e9877f" opacity=".45"/><ellipse cx="82" cy="75" rx="5.5" ry="3.6" fill="#e9877f" opacity=".45"/>`);
    if (a.cheeks === 'freckles' || a.cheeks === 'both') P.push(`<g fill="${shade(fur, -0.15)}" opacity=".8"><circle cx="35" cy="71" r="1"/><circle cx="39" cy="73.5" r="1"/><circle cx="34" cy="75.5" r="1"/><circle cx="85" cy="71" r="1"/><circle cx="81" cy="73.5" r="1"/><circle cx="86" cy="75.5" r="1"/></g>`);
    /* nose + mouth */
    P.push(`<ellipse cx="60" cy="71" rx="5.6" ry="3.8" fill="#2a1d16"/><ellipse cx="58.4" cy="69.8" rx="1.6" ry=".9" fill="#fff" opacity=".35"/>`);
    const M = { smile: `<path d="M60 74.5 V77 M51.5 77.5 Q60 84 68.5 77.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
      grin: `<path d="M51 77 Q60 89 69 77Z" fill="#3a1f19" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/><path d="M55 81.6 Q60 85 65 81.6 Q60 86.8 55 81.6Z" fill="#e5847a"/>`,
      o: `<ellipse cx="60" cy="80" rx="2.8" ry="3.4" fill="#3a1f19"/>`,
      tongue: `<path d="M60 74.5 V77 M51.5 77.5 Q60 84 68.5 77.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M57.5 80.6 Q60 87 62.5 80.6Z" fill="#e5847a" stroke="${ink}" stroke-width="1.2"/>`,
      smirk: `<path d="M60 74.5 V77 M53 79 Q61 82 68 75.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
      flat: `<path d="M60 74.5 V78 M54 79 H66" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
      buck: `<path d="M57.4 79.6 h5.2 v3.6 a1 1 0 0 1 -1 1 h-3.2 a1 1 0 0 1 -1 -1Z" fill="#fff" stroke="${ink}" stroke-width="1"/><path d="M60 74.5 V77 M51.5 77.5 Q60 83 68.5 77.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`,
      yawn: `<ellipse cx="60" cy="81" rx="5" ry="6" fill="#3a1f19"/><ellipse cx="60" cy="84" rx="3" ry="2" fill="#e5847a"/>` };
    P.push(M[a.mouth] || M.smile);
    /* hair (hats sit on top) */
    const HR = { tuft: `<path d="M48 26 Q49 12 56 22 Q59 8 64 22 Q70 12 72 26 Q60 20 48 26Z" fill="${hair}"/>`,
      shaggy: `<path d="M22 54 Q22 24 60 21 Q98 24 98 54 Q92 42 86 46 Q82 34 73 42 Q67 30 60 40 Q53 30 47 42 Q38 34 34 46 Q28 42 22 54Z" fill="${hair}"/>`,
      mohawk: `<path d="M52 25 Q53 9 60 5 Q67 9 68 25 Q60 21 52 25Z" fill="${hair}"/><path d="M60 8 V22" stroke="${shade(hair, -0.2)}" stroke-width="1.5"/>`,
      curl: `<path d="M60 24 Q52 13 59 9 Q67 7 66 15 Q65 20 60 18" fill="none" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>`,
      swoop: `<path d="M25 47 Q30 22 62 21.5 Q92 23 95 45 Q84 31 64 33 Q42 35 25 47Z" fill="${hair}"/>`,
      bun: `<circle cx="60" cy="16" r="10" fill="${hair}"/><path d="M50 20 Q60 26 70 20" stroke="${shade(hair, -0.2)}" stroke-width="2" fill="none"/>` };
    const hatHides = { beanie: 1, cap: 1, bucket: 1, beret: 0, bandana: 0 };
    if (a.hair !== 'none' && !(hatHides[a.hat] && a.hair !== 'shaggy')) P.push(HR[a.hair] || '');
    /* hats */
    const hd = shade(hatc, -0.22);
    const H = { beanie: `<path d="M19 50 Q19 11 60 9 Q101 11 101 50Z" fill="${hatc}"/><rect x="17" y="41" width="86" height="11" rx="5.5" fill="${hd}"/><circle cx="60" cy="8" r="7" fill="${hd}"/>`,
      cap: `<path d="M23 45 Q24 15 60 14 Q96 15 97 45Z" fill="${hatc}"/><path d="M58 44 Q92 37 112 47 Q94 54 58 49Z" fill="${hd}"/><circle cx="60" cy="15" r="3" fill="${hd}"/>`,
      beret: `<ellipse cx="54" cy="27" rx="35" ry="12" fill="${hatc}" transform="rotate(-12 54 27)"/><path d="M58 14 q2 -6 5 -6" stroke="${hd}" stroke-width="3" stroke-linecap="round" fill="none"/>`,
      bucket: `<path d="M28 42 Q30 14 60 14 Q90 14 92 42Z" fill="${hatc}"/><ellipse cx="60" cy="43" rx="45" ry="8" fill="${hd}"/><path d="M29 36 H91" stroke="${shade(hatc, 0.3)}" stroke-width="3"/>`,
      bandana: `<path d="M21 50 Q60 28 99 50 L98 40 Q60 20 22 40Z" fill="${hatc}"/><path d="M97 44 l13 -9 l-2 7 l6 5 z" fill="${hd}"/><g fill="#fff" opacity=".7"><circle cx="40" cy="39" r="1.4"/><circle cx="60" cy="32" r="1.4"/><circle cx="80" cy="39" r="1.4"/></g>`,
      headphones: `<path d="M19 62 Q18 14 60 14 Q102 14 101 62" fill="none" stroke="${hatc}" stroke-width="6" stroke-linecap="round"/><rect x="11" y="52" width="14" height="24" rx="6" fill="${hd}"/><rect x="95" y="52" width="14" height="24" rx="6" fill="${hd}"/>`,
      flower: `<g transform="translate(34 30)">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="0" cy="-6.5" rx="4.6" ry="6.6" fill="${hatc}" transform="rotate(${r})"/>`).join('')}<circle r="4" fill="#f5c542"/></g><path d="M44 36 q6 -6 12 -2 q-6 6 -12 2z" fill="#4d8a4f"/>`,
      crown: `<path d="M36 30 L39 9 L49 21 L60 5 L71 21 L81 9 L84 30Z" fill="${hatc === COL[0] ? '#e0a526' : hatc}" stroke="${hd}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="24" r="3" fill="#c8382a"/><circle cx="46" cy="26" r="2" fill="#2b8aa0"/><circle cx="74" cy="26" r="2" fill="#2b8aa0"/>`,
      party: `<g transform="translate(0 6)"><path d="M46 27 L62 -2 L76 27Z" fill="${hatc}"/><path d="M52 16 L70 16 M49 22 L73 22 M56 8 L66 8" stroke="#fff" stroke-width="2.4" opacity=".75"/><circle cx="62" cy="-1" r="5" fill="#f5c542"/></g>` };
    if (a.hat !== 'none') P.push(H[a.hat] || '');
    /* glasses */
    const gk = '#1b1b1f';
    const G = { round: `<g fill="#fff" fill-opacity=".14" stroke="${gk}" stroke-width="2.2"><circle cx="46.5" cy="60.5" r="8.6"/><circle cx="73.5" cy="60.5" r="8.6"/></g><path d="M55 59 Q60 56 65 59 M37.9 59 L28 56 M82.1 59 L92 56" stroke="${gk}" stroke-width="2.2" fill="none"/>`,
      square: `<g fill="#fff" fill-opacity=".14" stroke="${gk}" stroke-width="2.4"><rect x="37" y="53" width="19" height="15" rx="3"/><rect x="64" y="53" width="19" height="15" rx="3"/></g><path d="M56 58 H64 M37 57 L28 55 M83 57 L92 55" stroke="${gk}" stroke-width="2.4"/>`,
      sunnies: `<g fill="#121216" stroke="${gk}" stroke-width="2"><path d="M35 54 H57 Q57 69 46 69 Q35 69 35 54Z"/><path d="M63 54 H85 Q85 69 74 69 Q63 69 63 54Z"/></g><path d="M57 56 H63 M35 55 L27 53 M85 55 L93 53" stroke="${gk}" stroke-width="2.4"/><path d="M39 57 l5 0 M67 57 l5 0" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>`,
      heart: `<g fill="#e0457b" fill-opacity=".85" stroke="#a3214f" stroke-width="1.6">${[46.5, 73.5].map(x => `<path transform="translate(${x} 60)" d="M0 8 C-12 0 -9 -10 -3.5 -8 C-1.6 -7.3 -.5 -5.8 0 -4.6 C.5 -5.8 1.6 -7.3 3.5 -8 C9 -10 12 0 0 8Z"/>`).join('')}</g><path d="M55 58 H65" stroke="#a3214f" stroke-width="2"/>`,
      monocle: `<circle cx="73.5" cy="60.5" r="8.4" fill="#fff" fill-opacity=".16" stroke="#b8902e" stroke-width="2.4"/><path d="M80 66 Q86 80 80 94" fill="none" stroke="#b8902e" stroke-width="1.4"/>` };
    if (a.glasses !== 'none') P.push(G[a.glasses] || '');
    /* neckwear tops drawn over the chin */
    if (a.top === 'scarf') P.push(`<path d="M27 98 Q60 112 93 98 L95 107 Q60 123 25 107Z" fill="${tc}"/><path d="M75 108 l5 14 l8 -3 l-4 -13z" fill="${shade(tc, -0.2)}"/>`);
    if (a.top === 'bowtie') P.push(`<g transform="translate(60 101)"><path d="M0 0 L-13 -7 L-13 7Z M0 0 L13 -7 L13 7Z" fill="${tc}" stroke="${shade(tc, -0.3)}" stroke-width="1.2" stroke-linejoin="round"/><rect x="-3" y="-3.5" width="6" height="7" rx="1.5" fill="${shade(tc, -0.2)}"/></g>`);
    /* extras */
    const X = { coffee: `<g transform="translate(84 104) scale(.85)"><path d="M-9 -8 H9 L7 10 Q0 13 -7 10Z" fill="#f0e3d5" stroke="#1d2740" stroke-width="1.6"/><rect x="-9.5" y="-2" width="19" height="6" fill="#1d2740"/><path d="M9 -4 q6 0 5 5 q-1 4 -6 3" fill="none" stroke="#1d2740" stroke-width="1.8"/><path d="M-3 -12 q-2 -4 1 -7 M3 -12 q-2 -4 1 -7" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".85"/></g>`,
      leaf: `<g transform="translate(70 80) rotate(-20)"><path d="M0 0 Q12 -9 24 0 Q12 9 0 0Z" fill="#5da061" stroke="#2f6b37" stroke-width="1.2"/><path d="M0 0 H22" stroke="#2f6b37" stroke-width="1"/></g>`,
      badge: `<g transform="translate(70 111) scale(.9)"><circle r="7.5" fill="#f0e3d5" stroke="#b8902e" stroke-width="1.8"/><ellipse rx="3.2" ry="4.4" fill="#6b4a33" transform="rotate(30)"/><path d="M-1.6 -3.4 Q1.4 0 -1 3.6" stroke="#f0e3d5" stroke-width="1" fill="none" transform="rotate(30)"/></g>`,
      zzz: `<g font-family="Outfit,Inter,sans-serif" font-weight="700" fill="${light(bg) ? '#1d2740' : '#f0e3d5'}" stroke="${bg}" stroke-width="3" paint-order="stroke">${(['cap', 'bandana'].includes(a.hat) ? [[17, 47, 12], [12, 38, 9.5], [10, 31, 7.5]] : [[94, 47, 12], [101, 38, 9.5], [106, 31, 7.5]]).map(([x, y, f]) => `<text x="${x}" y="${y}" font-size="${f}">z</text>`).join('')}</g>`,
      star: `<path transform="translate(96 26)" d="M0 -10 L2.9 -3.1 L10 -3.1 L4.3 1.4 L6.4 9 L0 4.6 L-6.4 9 L-4.3 1.4 L-10 -3.1 L-2.9 -3.1Z" fill="#f5c542" stroke="#b8902e" stroke-width="1.2" stroke-linejoin="round"/>` };
    if (a.extra !== 'none') P.push(X[a.extra] || '');
    const lab = opt.label ? `<title>${String(opt.label).replace(/[<&>]/g, '')}</title>` : '';
    return `<svg class="sav${opt.cls ? ' ' + opt.cls : ''}" viewBox="${opt.vb || '0 0 120 120'}" ${opt.label ? 'role="img"' : 'aria-hidden="true"'}><defs><clipPath id="${id}"><circle cx="60" cy="60" r="60"/></clipPath></defs>${lab}<g clip-path="url(#${id})">${P.join('')}</g></svg>`;
  }
  function random() {
    const o = { fur: Math.floor(Math.random() * FUR.length), face: Math.floor(Math.random() * FACE.length), patch: Math.floor(Math.random() * PATCH.length), bg: Math.floor(Math.random() * BG.length), hc: Math.random() < .6 ? -1 : Math.floor(Math.random() * COL.length), hatc: Math.floor(Math.random() * COL.length), tc: Math.floor(Math.random() * COL.length) };
    for (const k in OPTS) o[k] = pick(OPTS[k])[0];
    if (Math.random() < .45) o.hat = 'none'; if (Math.random() < .55) o.glasses = 'none'; if (Math.random() < .5) o.extra = 'none';
    return o;
  }
  /* a default sloth for people who haven't made one, picked from their id so it stays the same */
  function fromSeed(s) { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; const r = n => { h = (h * 1103515245 + 12345) >>> 0; return h % n; }; return { fur: r(FUR.length), face: r(FACE.length), patch: r(PATCH.length), bg: r(BG.length), eyes: OPTS.eyes[r(4)][0], mouth: OPTS.mouth[r(3)][0], hair: OPTS.hair[r(3)][0], hat: 'none', glasses: 'none', cheeks: 'blush', top: 'apron', tc: r(COL.length), extra: 'none' }; }
  window.SLOTH_AV = { FUR, FACE, PATCH, BG, COL, OPTS, DEF, norm, svg, random, fromSeed };
  window.slothAvatarSvg = svg;
})();
