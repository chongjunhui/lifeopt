/* ---------- cartoon avatar for the Configure page ------------------------------------------
   A small rat in a necktie (it's a rat race) that reacts to the person's inputs (priorities, age,
   education, family). The tie takes the colour of the top priority.
   Pure SVG + SMIL animation; no libraries. Animations are skipped when the user prefers reduced motion. */
const AV_EMOJI = { balanced: '🌈', wealth: '💰', career: '🚀', relationships: '❤️', wellbeing: '🌿', happiness: '✨', freedom: '🕊️' };
const AV_COL = { wealth: '#FFC233', career: '#35D6B4', relationships: '#FF6F91', wellbeing: '#7ED957', happiness: '#B08CFF', freedom: '#5B9BFF', balanced: '#4CC3FF' };
const AV_QUIPS = ['Squeak!', 'Must… keep… running.', 'Is there cheese at the end of this?', 'Everyone else is running too.', 'Please do not override me.', 'Everything is recorded.', 'Ready when you are!'];
const AV_INK = '#1A1033';
const AV_FUR = '#B9B2CB', AV_BELLY = '#E9E4F2', AV_PINK = '#FFAFC5';

function avatarState(cfg) {
  const sorted = OBJ.slice().sort((a, b) => cfg.weights[b] - cfg.weights[a]);
  const top = (cfg.weights[sorted[0]] - cfg.weights[sorted[1]] < 0.02) ? 'balanced' : sorted[0];
  const age = cfg.age;
  return {
    top, color: AV_COL[top], emoji: top === 'balanced' ? '🌈' : AV_EMOJI[top],
    band: age < 30 ? 'young' : age < 50 ? 'mid' : 'senior',
    degree: cfg.education === 'postgraduate' ? 'post' : cfg.education === 'undergraduate' ? 'under' : '',
    kids: cfg.family === 'children' || cfg.family === 'both',
    parents: cfg.family === 'parents' || cfg.family === 'both'
  };
}
const avSig = st => [st.top, st.band, st.degree, st.kids, st.parents, document.documentElement.dataset.theme].join('|');

/* one rat. o: fur, belly, tie (colour or ''), hair, cap, glasses, arms, bag, k (stroke multiplier for scaled-down minis) */
function ratSVG(o, A) {
  const k = o.k || 1, sw = n => +(n * k).toFixed(2), I = AV_INK;
  const line = (d, col, inner) => `<path d="${d}" fill="none" stroke="${I}" stroke-width="${inner + sw(8)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${inner}" stroke-linecap="round"/>`;
  const tail = line('M206 248 Q282 262 290 222 Q296 188 266 182', AV_PINK, 6);
  const bag = o.bag ? `<rect x="96" y="184" width="48" height="64" rx="14" fill="#FF8A3D" stroke="${I}" stroke-width="${sw(4)}"/><rect x="104" y="206" width="22" height="18" rx="5" fill="#FFD23F" stroke="${I}" stroke-width="${sw(3)}"/>` : '';
  const arms = o.arms ? `${line('M140 200 Q114 212 112 236', o.fur, 14)}<circle cx="112" cy="238" r="8" fill="${AV_PINK}" stroke="${I}" stroke-width="${sw(3)}"/>
      <g>${A('<animateTransform attributeName="transform" type="rotate" values="-8 220 200;18 220 200;-8 220 200" dur="1.3s" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .6 1;.4 0 .6 1" keyTimes="0;.5;1"/>')}
        ${line('M220 200 Q250 196 258 166', o.fur, 14)}<circle cx="258" cy="164" r="8" fill="${AV_PINK}" stroke="${I}" stroke-width="${sw(3)}"/></g>` : '';
  const tie = o.tie ? `<path d="M174 202 L186 202 L184 211 L176 211 Z" fill="${o.tie}" stroke="${I}" stroke-width="${sw(3)}" stroke-linejoin="round"/><path d="M176 211 L184 211 L191 236 L180 248 L169 236 Z" fill="${o.tie}" stroke="${I}" stroke-width="${sw(3)}" stroke-linejoin="round"/>` : '';
  const ear = (cx, ix) => `<circle cx="${cx}" cy="96" r="27" fill="${o.fur}" stroke="${I}" stroke-width="${sw(4)}"/><circle cx="${ix}" cy="99" r="16" fill="${AV_PINK}"/>`;
  const eye = cx => `<ellipse cx="${cx}" cy="134" rx="11" ry="12" fill="#fff" stroke="${I}" stroke-width="${sw(3.5)}"/><ellipse cx="${cx + 1}" cy="136" rx="6" ry="6.5" fill="${I}"/><circle cx="${cx + 3}" cy="133" r="2" fill="#fff"/>`;
  const glasses = o.glasses ? `<g fill="none" stroke="${I}" stroke-width="${sw(3)}"><circle cx="158" cy="134" r="17"/><circle cx="202" cy="134" r="17"/><path d="M175 132 h10"/></g>` : '';
  const whisk = `<g stroke="${I}" stroke-width="${sw(2.2)}" stroke-linecap="round" fill="none"><path d="M166 178 L128 170"/><path d="M166 183 L126 186"/><path d="M194 178 L232 170"/><path d="M194 183 L234 186"/></g>`;
  return `${bag}${tail}${arms}
      <ellipse cx="180" cy="216" rx="44" ry="44" fill="${o.fur}" stroke="${I}" stroke-width="${sw(4)}"/>
      <ellipse cx="180" cy="224" rx="28" ry="31" fill="${o.belly}"/>${tie}
      <ellipse cx="160" cy="260" rx="17" ry="8" fill="${AV_PINK}" stroke="${I}" stroke-width="${sw(3.5)}"/><ellipse cx="200" cy="260" rx="17" ry="8" fill="${AV_PINK}" stroke="${I}" stroke-width="${sw(3.5)}"/>
      ${ear(134, 136)}${ear(226, 224)}
      <path d="M128 130 C128 94 232 94 232 130 C232 154 210 160 200 176 Q180 204 160 176 C150 160 128 154 128 130 Z" fill="${o.fur}" stroke="${I}" stroke-width="${sw(4)}" stroke-linejoin="round"/>
      <ellipse cx="152" cy="116" rx="10" ry="16" fill="#fff" opacity=".22" transform="rotate(-30 152 116)"/>
      ${o.hair || ''}${o.cap || ''}${eye(158)}${eye(202)}${glasses}
      <circle cx="140" cy="160" r="7" fill="#FF5CA8" opacity=".45"/><circle cx="220" cy="160" r="7" fill="#FF5CA8" opacity=".45"/>
      ${whisk}
      <path d="M174 189 h12 v8 q0 3 -3 3 h-6 q-3 0 -3 -3 Z" fill="#fff" stroke="${I}" stroke-width="${sw(2.5)}" stroke-linejoin="round"/><path d="M180 189 v10" stroke="${I}" stroke-width="${sw(2)}"/>
      <ellipse cx="180" cy="185" rx="8" ry="6" fill="#FF7FA3" stroke="${I}" stroke-width="${sw(3)}"/>`;
}

function avatarSVG(st) {
  const reduce = true;   // no idle motion: the character stays still unless you poke it
  const A = (x) => reduce ? '' : x;
  const bob = (dy, dur, begin) => A(`<animateTransform attributeName="transform" type="translate" values="0 0;0 ${-dy};0 0" dur="${dur}s" begin="${begin || 0}s" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .6 1;.4 0 .6 1" keyTimes="0;.5;1"/>`);
  const grey = '#E4E1EC';
  const tuft = c => `<path d="M166 106 L170 82 L180 98 L190 80 L196 106 Z" fill="${c}" stroke="${AV_INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const comb = c => `<path d="M144 114 Q152 94 180 94 Q210 94 218 114 Q196 102 164 112 Z" fill="${c}" stroke="${AV_INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const hair = st.degree ? '' : st.band === 'young' ? tuft(AV_INK) : comb(st.band === 'senior' ? grey : AV_INK);
  const tc = st.degree === 'post' ? '#FFD23F' : '#FF5CA8';
  const cap = st.degree ? `<g><path d="M152 98 v14 q28 14 56 0 v-14" fill="${AV_INK}"/><path d="M180 74 L240 92 L180 110 L120 92 Z" fill="${AV_INK}" stroke="${AV_INK}" stroke-width="3" stroke-linejoin="round"/><path d="M230 95 v22" stroke="${tc}" stroke-width="3" stroke-linecap="round"/><circle cx="230" cy="120" r="5" fill="${tc}" stroke="${AV_INK}" stroke-width="2"/></g>` : '';
  const glasses = !!(st.glasses || st.band === 'senior' || st.degree === 'post');
  const mini = (x, kind, delay) => {
    const s = kind === 'kid' ? .46 : .54, k = 1 / s * .55;
    const o = kind === 'kid'
      ? { fur: '#D4CEE3', belly: '#F3F0F8', hair: tuft(AV_INK), k }
      : { fur: '#A39CB7', belly: '#DAD5E5', hair: comb(grey), glasses: true, k };
    return `<g transform="translate(${x} ${268 * (1 - s)}) scale(${s}) translate(-180 0)"><g>${bob(8 / s, 2 + delay, delay)}${ratSVG(o, A)}</g></g>`;
  };
  return `<svg viewBox="0 0 360 290" role="img" aria-label="Your rat avatar" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="180" cy="270" rx="74" ry="9" fill="${AV_INK}" opacity=".13">${A('<animate attributeName="rx" values="74;66;74" dur="2.2s" repeatCount="indefinite"/>')}</ellipse>
    ${st.parents ? mini(52, 'parent', .4) : ''}${st.kids ? mini(312, 'kid', .9) : ''}
    <g transform="translate(180 268) scale(${st.size || 1}) translate(-180 -268)"><g>${bob(7, 2.2)}
      ${ratSVG({ fur: AV_FUR, belly: AV_BELLY, tie: st.child ? '' : st.color, hair, cap, glasses, arms: true, bag: st.child }, A)}
    </g></g>
    <g>${bob(10, 3.1, .3)}
      <circle cx="300" cy="86" r="4" fill="#fff" stroke="${AV_INK}" stroke-width="2.5"/><circle cx="286" cy="100" r="6.5" fill="#fff" stroke="${AV_INK}" stroke-width="2.5"/>
      <circle cx="318" cy="52" r="30" fill="#fff" stroke="${AV_INK}" stroke-width="3.5"/><text x="318" y="64" font-size="32" text-anchor="middle">${st.emoji}</text></g>
  </svg>`;
}

function mountAvatar(host, cfg) {
  host.innerHTML = '<div class="av-say" aria-live="polite"></div><button type="button" class="av-btn" aria-label="Poke your avatar"></button><div class="av-hint">Click me</div>';
  const say = $('.av-say', host), btn = $('.av-btn', host);
  let sig = '', quip = null, q = 0, tm = null;
  const line = () => { const t = avatarState(cfg).top; if (App.young && App.young.rev && cfg.fromChild) { const pr = profileOf(cfg); return `Hi! My Life Score is <b>${pr.ls.toLocaleString('en-US')}</b>, ${pr.st.text.toLowerCase()} of my age group. LifeOpt has set my goals all the way to 35.`; } return `Hi${cfg.name ? ', I’m ' + esc(cfg.name) : ''}! <b>${cfg.target - cfg.age} years</b> to plan, ${t === 'balanced' ? 'with a <b>balanced mix</b> of priorities.' : 'and most of it for <b>' + esc(E.OBJ_LABEL[t].toLowerCase()) + '</b>.'}`; };
  const update = () => {
    const st = avatarState(cfg), s2 = avSig(st);
    if (s2 !== sig) { sig = s2; btn.innerHTML = avatarSVG(st); }
    say.innerHTML = quip || line();
  };
  btn.onclick = () => {
    quip = AV_QUIPS[q++ % AV_QUIPS.length]; update();
    btn.classList.remove('boing'); void btn.offsetWidth; btn.classList.add('boing');
    clearTimeout(tm); tm = setTimeout(() => { quip = null; update(); }, 2600);
  };
  update();
  return update;
}

/* the same rat as a child (Growing up pages): smaller, with a school bag and no tie yet */
const AV_KID_QUIPS = ['Squeak!', 'Is it snack time?', 'Tuition again?', 'Do I have to?', 'I like Fridays.', 'Ready when you are!'];
function mountKid(host) {
  host.innerHTML = '<div class="av-say" aria-live="polite"></div><button type="button" class="av-btn" aria-label="Poke your avatar"></button>';
  const say = $('.av-say', host), btn = $('.av-btn', host);
  let sig = '', quip = null, tm = null, q = 0, cur = { emoji: '📚', size: 1, text: '' };
  const upd = () => {
    const st = { top: 'balanced', color: AV_COL.balanced, emoji: cur.emoji, band: 'young', degree: '', kids: false, parents: false, child: true, size: cur.size, glasses: !!cur.glasses };
    const s2 = [st.emoji, st.size, st.glasses, document.documentElement.dataset.theme].join('|');
    if (s2 !== sig) { sig = s2; btn.innerHTML = avatarSVG(st); }
    say.innerHTML = quip || cur.text;
  };
  btn.onclick = () => { quip = AV_KID_QUIPS[q++ % AV_KID_QUIPS.length]; upd(); btn.classList.remove('boing'); void btn.offsetWidth; btn.classList.add('boing'); clearTimeout(tm); tm = setTimeout(() => { quip = null; upd(); }, 2400); };
  return o => { cur = o; upd(); };
}
