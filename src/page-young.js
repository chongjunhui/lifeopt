/* ==========================================================================
   Page 1 — Growing up with numbers.
   A child is assigned a starting background. The chapter is told in four steps:
     1. lunch, two weeks before PSLE (study, or eat with friends)
     2. PSLE results, and LifeOpt's plan for secondary school and CCA (against your own way)
     3. dinner at Grandma's, three weeks before O-Levels (the years in between are filled in by LifeOpt)
     4. O-Level results, your rank in your age group, and the rat race
   Every option shows its Life Score points. The recommended card is drawn larger.
   ========================================================================== */
const Sch = LifeOptSchool;
const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);

/* three fictional starting backgrounds. Ability and support are the same on purpose: only money differs. */
const START_PROFILES = {
  low: { label: 'Lower income', income: 30000, tuition: 'none', tuitionLabel: 'None' },
  middle: { label: 'Middle income', income: 80000, tuition: 'some', tuitionLabel: 'Some subjects' },
  high: { label: 'Higher income', income: 180000, tuition: 'all', tuitionLabel: 'All subjects' }
};
const BG_KEYS = ['low', 'middle', 'high'];

function newYoung(sel) {
  sel = sel || App.profileSel || 'random';
  const bg = sel === 'random' ? BG_KEYS[Math.floor(Math.random() * 3)] : sel, p = START_PROFILES[bg];
  const cfg = { name: '', familyIncome: p.income, tuition: p.tuition, support: 'moderate', level: 'average' };
  return { bg, sel, cfg, s: Sch.create(cfg), done: false, skipped: false };
}
/* a new child clears everything that was built on the old one */
function resetFrom(Y) {
  App.young = Y; App.plan = null; App.baseline = null; App.change = null; App.soc = null; App.planSig = null; App.profileSel = Y.sel; loadDefaults();
}
const LOCK = '<span class="lock">🔒 Your ranking is shown at 18</span>';
const schoolShort = sc => sc.name.replace(' (your neighbourhood)', '');
/* has the story begun? From the first decision on, the background is fixed until Restart. */
const storyStarted = Y => !!(Y && (Y.s.idx > 0 || Y.done || Y.skipped));
/* the avatar card: the starting background, with the chooser on the start page only */
function profileCardHTML(Y, age, chooser) {
  const p = START_PROFILES[Y.bg], locked = storyStarted(Y);
  const sel = !chooser ? '' : `<div class="demo-sel" role="group" aria-label="Choose your background"><span>Background</span>
      <button class="chip ${Y.sel === 'random' ? 'on' : ''}" data-s="random" title="Assign a background at random" ${locked ? 'disabled' : ''}>🎲 Random</button>
      ${BG_KEYS.map(k => `<button class="chip ${Y.sel === k ? 'on' : ''}" data-s="${k}" ${locked ? 'disabled' : ''}>${START_PROFILES[k].label}</button>`).join('')}
      ${locked ? '<small class="sel-lock">🔒 Your story has started. Restart to choose again.</small>' : ''}</div>`;
  return `<section class="card p1-profile"><div class="av-stage" id="y-av"></div>
      <h3>Your starting point <span class="pill zero">${chooser && !locked ? 'choose one' : 'fixed'}</span></h3>${sel}
      <dl class="prof">
        <div><dt>Age now</dt><dd>${age}</dd></div>
        <div class="hi"><dt>Family household income</dt><dd>${money(p.income)} <small>a year</small></dd></div>
        <div><dt>Academic ability</dt><dd>Average</dd></div>
        <div><dt>Family support</dt><dd>Moderate</dd></div>
        <div class="hi"><dt>Access to tuition</dt><dd>${p.tuitionLabel}</dd></div>
      </dl>
      <p class="small dim" style="margin:8px 0 0">Fictional profiles. Only money changes between them.</p></section>`;
}

function renderYoung(root) {
  if (!App.young) App.young = newYoung();
  const Y = App.young, s = Y.s, p = START_PROFILES[Y.bg], spec = Sch.EVENTS[s.idx];
  const phase = Y.skipped ? 'skipped' : Y.done ? 'olevel' : spec && spec.play ? 'decide' : spec && spec.special === 'psle' ? 'psle' : 'olevel';
  const age = phase === 'decide' ? Math.floor(spec.age) : phase === 'psle' ? 12 : phase === 'olevel' ? 16 : 10;
  const view = h(`<div class="p1">
    <div class="p-head"><div><h1>Growing up with numbers</h1><p class="tagline">Your circumstances are given. Your future is a decision.</p></div></div>
    <div class="p1-grid">
      ${profileCardHTML(Y, age, false)}
      <div class="p1-main" id="p1-main"></div>
    </div></div>`);
  root.appendChild(view);
  const av = mountKid($('#y-av', view));
  const stage = $('#p1-main', view);
  if (phase === 'decide') {
    drawDecision(stage, Y, spec);
    av(spec.id === 'lunch' ? { emoji: '🍚', size: .8, text: 'I’m <b>11</b>. PSLE is in two weeks!' } : { emoji: '🍛', size: .9, text: 'I’m <b>15</b> now. O-Levels are in three weeks.' });
    setNext({ label: 'Next', disabled: true });
  } else if (phase === 'psle') {
    drawPsle(stage, Y);
    av({ emoji: '📝', size: .8, text: `My PSLE score is <b>${s.psle.total}</b>. Where do I go now?` });
    setNext({ label: 'Next', disabled: true });
  } else {
    drawOlevel(stage, Y);
    av({ emoji: '🏁', size: .9, text: Y.skipped ? 'All recorded.' : 'O-Levels done. My ranking comes at <b>18</b>.' });
    setNext({ label: 'Your place in society', disabled: false, onClick: () => go('standing') });
  }
}

/* how a monthly or one-off cost sits against the household's income */
function accessOf(opt, income) {
  const yearly = opt.monthly ? opt.monthly * 12 : opt.oneOff || 0; if (!yearly) return { cls: 'free', text: 'No cost' };
  const share = yearly / income, pctTxt = share >= .01 ? Math.round(share * 100) + '% of household income' : 'under 1% of household income';
  if (share >= 0.06) return { cls: 'tight', text: 'Stretches your family’s budget', sub: pctTxt };
  if (share >= 0.02) return { cls: 'ok', text: 'Affordable for your family', sub: pctTxt };
  return { cls: 'easy', text: 'Easily affordable', sub: pctTxt };
}

/* one option card. c: { title, desc, why, extra, foot } (already escaped) */
const ranked = list => list.slice().sort((x, y) => y.rec - x.rec);
function cardHTML(o, c) {
  const bars = Y_ASPECTS.map(([k, l]) => {
    const d = Math.round((o.afterRaw[k] - o.nowRaw[k]) * 10) / 10, t = Math.abs(d) >= 1 || !d ? Math.round(Math.abs(d)) : Math.abs(d).toFixed(1);
    return `<li><span>${l}</span><i style="--w:${o.after[k]}%;--n:${o.now[k]}%"></i><em class="${d > 0 ? 'up' : d < 0 ? 'dn' : 'eq'}">${d > 0 ? '+' + t : d < 0 ? '−' + t : '0'}</em></li>`;
  }).join('');
  return `<button class="p1-opt ${o.rec ? 'rec' : ''}" data-id="${o.id}">${o.rec ? '<span class="rib">LifeOpt recommends</span>' : ''}
    <h3>${c.title}</h3>${c.desc ? `<p>${c.desc}</p>` : ''}${c.why ? `<div class="why"><b>LifeOpt calculated</b>${c.why}</div>` : ''}
    <div class="pts"><b>${signed(o.dFS)}</b><span>Life Score points</span></div>${c.extra || ''}
    <span class="chg-h">How your life changes</span><ul class="chg" aria-label="How your life changes">${bars}</ul>${c.foot || ''}</button>`;
}
/* how much revision time a meal gives or takes */
function minsHTML(o) {
  if (!o.mins) return '';
  const a = Math.abs(o.mins), h = Math.floor(a / 60), r = a % 60, t = (o.mins < 0 ? '−' : '+') + (h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min');
  return `<div class="mins ${o.mins > 0 ? 'up' : 'dn'}"><span>⏱ Revision today</span><b>${t}</b></div>`;
}

/* steps 1 and 3: a meal */
function drawDecision(host, Y, spec) {
  const s = Y.s, list = Sch.options(s, spec), income = Y.cfg.familyIncome, plays = Sch.EVENTS.filter(e => e.play), n = plays.indexOf(spec) + 1;
  host.innerHTML = `<section class="card p1-decision">
      <div class="p1-steps"><b>Decision ${n} of ${plays.length}</b>${LOCK}</div>
      <h2>${esc(spec.title)}</h2><p class="sit">${esc(spec.text)}</p>
      <div class="p1-opts ranked">${ranked(list).map(o => {
        const a = accessOf(o, income), showAcc = !!o.monthly;
        return cardHTML(o, { title: esc(o.label), desc: o.desc && esc(o.desc), why: o.why && esc(o.why), extra: minsHTML(o),
          foot: `<div class="cost ${showAcc ? a.cls : o.cost && !/No cost/.test(o.cost) ? 'ok' : 'free'}"><span>${/No cost/.test(o.cost) ? 'No cost' : '💰 ' + esc(o.cost)}</span>${showAcc ? `<em>${a.text}</em><small>${a.sub}</small>` : ''}</div>` });
      }).join('')}</div><p class="small dim" style="margin:12px 0 0">Grey is where you are now. Green and red show the change. Only studies count towards the Life Score; the others are not recorded.</p></section>
    ${ambientNote('young')}`;
  $$('.p1-opt', host).forEach(b => b.onclick = () => {
    const o = list.find(x => x.id === b.dataset.id);
    Y.prev = Sch.indices(s); Sch.commit(s, spec, list, o); Sch.advance(s);
    const nx = Sch.EVENTS[s.idx];
    if (nx && nx.special === 'psle') Sch.recordPsle(s);
    else { Sch.recordOlevel(s); Y.done = true; }
    render();
  });
}

/* step 2: PSLE results, then LifeOpt's plan for secondary school and CCA */
function drawPsle(host, Y) {
  const s = Y.s, r = s.psle, plans = Sch.planOptions(s), football = Sch.CCAS.find(c => c.id === 'football'), recP = plans.find(p => p.rec);
  const travel = sc => `<div class="mins"><span>🚌 Travel to school</span><b>${Math.round(6 + sc.dist * 4)} min each way</b></div>`;
  const copy = p => p.rec
    ? { title: `${esc(schoolShort(p.school))} <small>+ ${p.cca.icon} ${esc(p.cca.label)}</small>`, desc: esc(p.school.kind) + ' school.',
        why: `${p.schoolsOpen > 1 ? `The highest predicted Life Score of the ${p.schoolsOpen} schools your PSLE score opens.` : 'The only school your PSLE score opens.'} ${esc(p.cca.label)} earns ${Math.round(p.cca.dT / football.dT * 10) / 10}× the portfolio points of football.`, extra: travel(p.school) }
    : { title: `Your own way: ${esc(schoolShort(p.school))} <small>+ ${p.cca.icon} ${esc(p.cca.label)}</small>`,
        desc: p.school.home ? 'Your neighbourhood school, where most of your friends are going.' : esc(p.school.kind) + ' school.',
        why: `Football earns the fewest portfolio points of any CCA.${p.school.id !== recP.school.id ? ` ${esc(schoolShort(p.school))} scores ${recP.school.q > p.school.q ? Math.round((1 - p.school.q / recP.school.q) * 100) + '% lower' : 'lower'} on school quality.` : ''}`, extra: travel(p.school) };
  host.innerHTML = `<section class="card p1-decision">
      <div class="p1-steps"><b>PSLE results · age 12</b>${LOCK}</div>
      <div class="res">
        <div class="res-big"><span>Your PSLE score</span><b>${r.total}</b><small>4 is the best, 32 the lowest</small></div>
        <ul class="res-subj">${r.rows.map(x => `<li><span>${esc(x.name)}</span><b>AL ${x.al}</b></li>`).join('')}</ul>
        <div class="res-pts"><b>+${r.points.toLocaleString('en-US')}</b><span>Life Score points on record</span></div>
      </div>
      <h2>Your next four years</h2><p class="sit">LifeOpt has worked out the secondary school and CCA that earn the most Life Score from here.</p>
      <div class="p1-opts ranked">${ranked(plans).map(p => cardHTML(p, copy(p))).join('')}</div>
      <p class="small dim" style="margin:12px 0 0">Points are for the school and CCA together. Cut-offs are real 2025 figures; LifeOpt’s ratings are fictional. After this, LifeOpt fills in the next three years the way you have been choosing.</p></section>`;
  $$('.p1-opt', host).forEach(b => b.onclick = () => {
    const p = plans.find(x => x.id === b.dataset.id);
    Y.prev = Sch.indices(s); Sch.choosePlan(s, p); Sch.advance(s);
    render();
  });
}

/* the rat race: every student the same age, placed by Life Score. There is no finish line. */
function ratSide(fur, op) {
  return `<g opacity="${op}"><path d="M-20 -10 Q-40 -4 -46 -18" fill="none" stroke="${AV_PINK}" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M-12 -3 l-6 6 M6 -3 l6 6" stroke="${AV_INK}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="-3" cy="-13" rx="20" ry="11" fill="${fur}" stroke="${AV_INK}" stroke-width="2"/>
    <path d="M8 -24 Q24 -26 36 -11 Q22 -3 8 -5 Z" fill="${fur}" stroke="${AV_INK}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="13" cy="-25" r="6.5" fill="${fur}" stroke="${AV_INK}" stroke-width="2"/><circle cx="13" cy="-25" r="3.5" fill="${AV_PINK}"/>
    <circle cx="22" cy="-16" r="2" fill="${AV_INK}"/><circle cx="36" cy="-11" r="2.6" fill="#FF7FA3"/></g>`;
}
function raceSVG(peers, me, rank) {
  const W = 900, x0 = 90, x1 = 760, lo = peers[0], hi = peers[peers.length - 1];
  const X = v => x0 + (Math.max(lo, Math.min(hi, v)) - lo) / ((hi - lo) || 1) * (x1 - x0);
  const top = 92, lane = 40, feet = k => top + lane * k + 31;
  const N = 50, rats = [];
  for (let i = 0; i < N; i++) { const v = peers[Math.floor((i + .5) / N * peers.length)]; rats.push({ x: X(v), y: feet(i % 4) + ((i * 7) % 5) - 2, d: ((i * 37) % 10) / 20 }); }
  rats.sort((a, b) => a.y - b.y);
  const mx = X(me), my = feet(1) + 2, lbl = `You · #${rank}`, lw = lbl.length * 8.4 + 20;
  const lines = [0, 1, 2, 3, 4].map(k => `<line x1="0" x2="${W}" y1="${top + lane * k}" y2="${top + lane * k}" stroke="#fff" stroke-width="2" opacity=".75"/>`).join('');
  return `<svg viewBox="0 0 ${W} 284" width="100%" role="img" aria-label="The rat race: you are number ${rank} among 1,000 students your age, and the finish line keeps moving" style="font-family:inherit">
    <defs><linearGradient id="rr-fade" x1="0" x2="1"><stop offset="0" style="stop-color:var(--panel-2);stop-opacity:0"/><stop offset="1" style="stop-color:var(--panel-2);stop-opacity:1"/></linearGradient></defs>
    <rect x="0" y="${top}" width="${W}" height="${lane * 4}" fill="#E8794F"/>${lines}
    <rect x="38" y="${top}" width="8" height="${lane * 4}" fill="#fff"/><text x="12" y="${top - 10}" font-size="13" font-weight="800" fill="var(--text-2)">START · age 11</text>
    <line x1="838" x2="838" y1="${top}" y2="${top + lane * 4}" stroke="#fff" stroke-width="5" stroke-dasharray="10 9" opacity=".7"/>
    <rect x="800" y="${top}" width="100" height="${lane * 4}" fill="url(#rr-fade)"/>
    <g transform="translate(838 12)"><line x1="0" y1="30" x2="0" y2="${top - 12}" stroke="var(--text-2)" stroke-width="3"/>
      <rect x="-48" y="0" width="96" height="32" rx="6" fill="var(--panel)" stroke="var(--text-2)" stroke-width="2.5" stroke-dasharray="6 4"/>
      <text x="0" y="22" text-anchor="middle" font-size="16" font-weight="800" fill="var(--text-2)">FINISH?</text>
      <text x="-60" y="18" text-anchor="end" font-size="12" fill="var(--text-3)">It keeps moving:</text><text x="-60" y="34" text-anchor="end" font-size="12" font-weight="700" fill="var(--text-2)">18 → 25 → 40 → 65</text></g>
    ${rats.map(r => `<g transform="translate(${r.x.toFixed(1)} ${r.y})"><g class="rr-run" style="animation-delay:-${r.d}s"><g transform="scale(.62)">${ratSide('#A39CB7', .92)}</g></g></g>`).join('')}
    <g transform="translate(${mx.toFixed(1)} ${my})"><ellipse cx="0" cy="2" rx="40" ry="8" fill="#FFD23F" opacity=".85"/>
      <g class="rr-run"><g transform="scale(.95)">${ratSide(AV_FUR, 1)}</g></g>
      <g transform="translate(0 -64)"><rect x="${-lw / 2}" y="-15" width="${lw}" height="26" rx="13" fill="#FF5CA8" stroke="${AV_INK}" stroke-width="2"/><path d="M-6 11 L0 19 L6 11 Z" fill="#FF5CA8" stroke="${AV_INK}" stroke-width="2" stroke-linejoin="round"/>
        <text x="0" y="3" text-anchor="middle" font-size="14" font-weight="800" fill="${AV_INK}">${lbl}</text></g></g>
    <text x="${x0}" y="${top + lane * 4 + 22}" font-size="12" fill="var(--text-3)">← Behind</text><text x="${x1}" y="${top + lane * 4 + 22}" text-anchor="end" font-size="12" fill="var(--text-3)">Ahead →</text>
  </svg>`;
}

/* step 4: O-Level results. The ranking stays locked until 18 (page 2). Also shown when you come back to this page. */
function drawOlevel(host, Y) {
  const s = Y.s;
  if (Y.skipped) {
    host.innerHTML = `<section class="card p1-decision"><div class="p1-steps"><b>Childhood skipped</b></div><h2>You skipped to adult life</h2>
      <p class="sit">You are starting as an adult. Your circumstances are on the Optimise page.</p>
      <div class="y-actions"><button class="btn" id="replay">↺ Replay childhood</button></div></section>`;
    $('#replay', host).onclick = () => { resetFrom(newYoung(Y.sel)); render(); };
    return;
  }
  const r = s.olevel;
  host.innerHTML = `<section class="card p1-decision">
      <div class="p1-steps"><b>O-Level results · age 16</b>${LOCK}</div>
      <div class="res">
        <div class="res-big"><span>Your O-Level score</span><b>${r.aggregate}</b><small>L1R5, lower is better</small></div>
        <div class="res-pts"><b>+${r.points.toLocaleString('en-US')}</b><span>Life Score points on record</span></div>
      </div>
    </section>
    ${moreHTML()}`;
  Y_DRAW_BARS(host, s, Y.prev); wireMore(host);
}

const Y_ASPECTS = [['studies', 'Studies', 'career'], ['relationships', 'Relationships', 'relationships'], ['wellbeing', 'Wellbeing', 'wellbeing'], ['happiness', 'Happiness', 'happiness'], ['freedom', 'Freedom', 'freedom']];
/* the "how your life is changing" panel stays open between decisions once you have opened it */
let P1_OPEN = window.innerHeight >= 860;   // open by default when there is room
const moreHTML = () => `<details class="p1-more" ${P1_OPEN ? 'open' : ''}><summary>How your life is changing</summary><div id="p1-bars"></div></details>`;
function wireMore(host) { const d = $('.p1-more', host); if (d) d.addEventListener('toggle', () => { P1_OPEN = d.open; }); }
function Y_DRAW_BARS(host, s, prev) {
  const el = $('#p1-bars', host); if (!el) return; const v = Sch.indices(s);
  const dl = k => { if (!prev) return ''; const d = Math.round(v[k] - prev[k]); return d ? ` (${d > 0 ? '+' : '−'}${Math.abs(d)})` : ''; };
  Charts.hbars(el, { max: 100, fmt: x => x, items: Y_ASPECTS.map(([k, l, c]) => ({ label: l + dl(k), value: v[k], color: OBJ_COL[c] })) });
  el.insertAdjacentHTML('beforeend', '<p class="small dim" style="margin:8px 0 0">Only studies count towards the Life Score. The others are not recorded.</p>');
}

