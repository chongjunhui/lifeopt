/* ==========================================================================
   Page 3 — Optimise your future.
   You are 25: a university engineering degree and a first job. LifeOpt does not ask what you want. It sets a goal for
   every age from 25 to 35, the ones that keep you as high as possible in your age group, and shows your rank at each.
   The plan is the optimiser run with weights that chase the Life Score.
   ========================================================================== */
const avgOf = (recs, f) => { const T = recs.reduce((a, r) => a + r.dt, 0) || 1; return recs.reduce((a, r) => a + f(r) * r.dt, 0) / T; };
const fmtN = v => Math.round(v).toLocaleString('en-US');
const optLabel = (k, v) => (C.OPTIONS[k].opts.find(o => o[0] === v) || [v, v])[1];
function avgHours(plan) {
  const recs = plan.recs, tot = recs.reduce((a, r) => a + r.dt, 0) || 1, o = {};
  E.ACT.forEach(a => o[a] = recs.reduce((s, r) => s + r.hours[a] * r.dt, 0) / tot); return o;
}

function formulaHTML(cfg) {
  const ctx = E.makeContext(Object.assign({}, cfg, { weights: cfg.weights }));
  const w = ctx.w.map(v => (v * 100).toFixed(1) + '%');
  const care = E.careReq(ctx, E.initialState(ctx), ctx.age0);
  return `
    <div class="formula-box math">
      maximise&nbsp; <i>Z</i> = (1/<i>T</i>) &nbsp;Σ<sub><i>t</i>=1…${Math.min(E.K.maxPeriods, Math.ceil(cfg.target - cfg.age))}</sub> &nbsp;δ<sup><i>t</i></sup> &nbsp;Σ<sub><i>i</i>=1…6</sub> &nbsp;<i>w<sub>i</sub></i> &nbsp;<i>f<sub>i</sub></i>( <i>x<sub>t</sub></i>, <i>s<sub>t</sub></i> )
    </div>
    <div class="math small" style="font-size:13.5px">
      <i>w</i> = ( ${E.OBJ.map((k, i) => `<span style="color:${OBJ_COL[k]}">${w[i]}</span>`).join(', ')} ) &nbsp;<span class="dim">(wealth, career, relationships, wellbeing, happiness, freedom), set by LifeOpt to chase the Life Score</span><br>
      <i>x<sub>t</sub></i> = ( <i>h</i><sub>sleep</sub>, <i>h</i><sub>work</sub>, <i>h</i><sub>skills</sub>, <i>h</i><sub>exercise</sub>, <i>h</i><sub>family</sub>, <i>h</i><sub>leisure</sub>, <i>h</i><sub>essential</sub>, <i>h</i><sub>care</sub>, &nbsp;φ<sub>disc</sub>, φ<sub>save</sub>, φ<sub>debt</sub>, φ<sub>edu</sub> )<br>
      <i>s<sub>t</sub></i> = ( skill, career, relationships, health, savings, debt ) &nbsp;<span class="dim">evolves from <i>s</i><sub><i>t</i>−1</sub> and <i>x<sub>t</sub></i></span>
    </div>
    <div class="math small" style="font-size:13.5px;margin-top:6px"><b>subject to</b><br>
      Σ<sub><i>j</i></sub> <i>h<sub>j,t</sub></i> = 24 <br>
      <i>h</i><sub>sleep</sub> ≥ ${ctx.sleepMin.toFixed(1)}, &nbsp; <i>h</i><sub>essential</sub> ≥ ${ctx.essHours.toFixed(2)}, &nbsp; <i>h</i><sub>work</sub> ≥ ${(cfg.employment === 'student' ? ctx.workMin : Math.max(3, ctx.workMin - 2)).toFixed(0)} (commitment), &nbsp; <i>h</i><sub>work</sub> ≤ ${ctx.workMax.toFixed(0)}<br>
      <i>h</i><sub>care</sub> = ${care.toFixed(2)} h at start (${cfg.family === 'none' ? 'no caregiving' : cfg.family}), &nbsp; <i>h</i><sub>exercise</sub> ≤ ${ctx.exerciseMax.toFixed(2)} (health)<br>
      φ<sub>disc</sub> + φ<sub>save</sub> + φ<sub>debt</sub> + φ<sub>edu</sub> = 1 &nbsp;(shares of monthly surplus = income − essentials − minimum debt payment)<br>
      φ<sub>edu</sub> ≤ 0.15 + 0.30·(1 − e<sup>−savings/15000</sup>) &nbsp;(limited savings cap education spending)<br>
      <i>t</i> = 1…<i>T</i>, &nbsp;<i>T</i> = ${cfg.target} − ${cfg.age} = ${cfg.target - cfg.age} years
    </div>
    <p class="small dim" style="margin-top:8px"><span class="badge calc">Calculated</span> the optimisation itself &nbsp; <span class="badge assume">Assumed</span> the form and coefficients of <i>f<sub>i</sub></i> and the state dynamics (see Methodology).</p>`;
}

/* the weights LifeOpt uses when the only aim is the Life Score */
const SCORE_MAX_WEIGHTS = { wealth: 60, career: 100, relationships: 5, wellbeing: 20, happiness: 5, freedom: 5 };

/* ---------- from 18 to 25: the same degree for everyone, different money ---------- */
const START_AGE = 25;
/* Employers shortlist by Life Score, so the first job follows your rank at 25. Fictional tiers; pay is a month before
   the 20% CPF contribution. c = a head start on the career index, so the better job also promotes sooner. */
const JOB_TIERS = [
  { top: 10, who: 'Top 10%', short: 'Leading firm', firm: 'a leading firm’s graduate programme', gross: 5600, c: 4 },
  { top: 35, who: 'Top 35%', short: 'Large firm', firm: 'a large engineering firm', gross: 4900, c: 2 },
  { top: 60, who: 'Top 60%', short: 'Small firm', firm: 'a small engineering firm', gross: 4300, c: 0 },
  { top: 101, who: 'The rest', short: 'Contractor', firm: 'a building contractor', gross: 3700, c: -3 }
];
const jobTier = cfg => JOB_TIERS[cfg.jobTier || 0];
/* fictional: what each background graduates with. Living costs include an allowance to parents. */
const GRAD_MONEY = {
  low: { debt: 20000, savings: 1000, essential: 1600 },
  middle: { debt: 8000, savings: 4000, essential: 1400 },
  high: { debt: 0, savings: 12000, essential: 1200 }
};
const ROUTE_TO_UNI = { jc: 'A-Levels at junior college', poly: 'A polytechnic diploma', ite: 'ITE, then a polytechnic diploma' };

/* the adult the child becomes at 25. The rank carries over from 18 (same place in a wider field);
   then the money you graduate with moves it, because the Life Score counts savings and debt. */
function adultFromChild(Y) {
  const rev = settleSchool(Y), c = Y.cfg, bg = bgFromIncome(c.familyIncome), g = GRAD_MONEY[bg];
  loadDefaults();
  Object.assign(App.cfg, { name: c.name, age: START_AGE, target: PLAN_TO, familyIncome: c.familyIncome, background: bg, education: 'undergraduate', employment: 'employed',
    family: 'none', health: 'none', support: c.support, living: 'moderate', essential: g.essential, savings: g.savings, debt: g.debt,
    weights: normPct(SCORE_MAX_WEIGHTS), record: null });
  const r18 = LifeScore.ref18(), ref = LifeScore.refAt(START_AGE), m = GRAD_MONEY.middle;
  const ls25 = ref.mu + (rev.score - r18.m) / r18.sd * ref.sd + LifeScore.finance(g.savings - g.debt, g.debt) - LifeScore.finance(m.savings - m.debt, m.debt);
  /* employers read the score: the rank at 25 decides the first job, its pay and its head start */
  const ti = JOB_TIERS.findIndex(t => LifeScore.standing(ls25, START_AGE).top <= t.top), tier = JOB_TIERS[ti];
  Object.assign(App.cfg, { jobTier: ti, income: Math.round(tier.gross * 0.8), c0Bonus: tier.c });
  const pr = profileOf(App.cfg);
  App.cfg.record = LifeScore.carryRecord(Math.round(ls25), App.cfg, pr.st0);
  Object.assign(App.cfg, { fromChild: true, ls18: rev.score, top18: rev.topPct });
  App.preset = 'score';
  App.goals = { home: { on: true, age: PLAN_TO }, fi: { on: false, age: 50 }, retire: { on: false, age: 55 }, balance: { on: false, age: 0 } };
  App.plan = null; App.baseline = null; App.change = null; App.planSig = null;
}

/* The optimiser is solved a few years past the end of the plan and shown only to PLAN_TO. Otherwise the last
   year looks like a holiday: with nothing after 35 to prepare for, the optimiser stops pushing. */
const PLAN_TAIL = 3;
function trimPlan(pl, to) {
  const recs = pl.recs.filter(r => r.ageEnd <= to + 1e-6), ctx = Object.assign({}, pl.ctx, { target: to, horizon: to - pl.ctx.age0 });
  return Object.assign({}, pl, { ctx, recs, curves: E.curvesFrom(ctx, pl.st0, recs), summary: E.summarise(recs), milestones: (pl.milestones || []).filter(m => m.age <= to + 1e-6), full: pl });
}
/* solve the max-score plan */
function ensurePlan() {
  const sig = JSON.stringify(App.cfg); if (App.plan && App.planSig === sig) return false;
  const cfg = deep(App.cfg); cfg.name = whoName(cfg); cfg.target = App.cfg.target + PLAN_TAIL;
  App.plan = trimPlan(E.plan(cfg, { maxIter: 160 }), App.cfg.target); App.baseline = null;
  App.planSig = sig; App.change = null; App.soc = null;
  return true;
}
/* any page after this one can call this: the adult at 25 and the plan, built once */
function ensureAdult() {
  if (!App.young) App.young = newYoung();
  if (!App.cfg || !App.cfg.fromChild) adultFromChild(App.young);
  ensurePlan();
  const P = App.plan;
  if (!P.ladder) {
    P.ladder = buildLadder(P);
    const rows = P.ladder.rows, a = rows[0], z = rows[rows.length - 1], hrs = avgHours(P);
    P.report = { ls0: a.ls, st0: a.st, M: { ls: z.ls, st: z.st, family: hrs.family, leisure: hrs.leisure, nw: z.nw } };
  }
  return P;
}

/* ---------- the ladder: what to achieve at each age, read off the plan ---------- */
const JOB_TITLES = [[0, 'Assistant Engineer'], [39, 'Graduate Engineer'], [44, 'Engineer'], [48, 'Senior Engineer'], [52, 'Lead Engineer'], [55, 'Engineering Manager']];
const titleAt = c => JOB_TITLES.filter(t => c >= t[0]).pop()[1];
/* fictional thresholds on money spent on courses; a Professional Engineer also needs four years of work.
   The master's is the further qualification the Life Score adds points for. */
const EDU_GOALS = [[6000, 0, '📝', 'Pass the Fundamentals of Engineering exam'], [15000, START_AGE + 4, '🎖️', 'Register as a Professional Engineer'], [E.K.furtherEduCost, 0, '🎓', 'Finish a part-time master’s degree', '+' + LifeScore.FURTHER_EDU + ' points on record']];
const NW_GOALS = [[50000, '💰', 'Net worth passes $50,000'], [100000, '💰', 'Net worth passes $100,000'], [HOME_DEPOSIT, '🏠', 'Save the $180,000 home deposit'], [300000, '💰', 'Net worth passes $300,000']];

function buildLadder(P) {
  const ctx = P.ctx, recs = P.recs, cv = LifeScore.curve(ctx.cfg, P.st0, recs), rows = [];
  let prev = { C: P.st0.C, NW: P.st0.Sv - P.st0.D, D: P.st0.D, cumEdu: 0 }, edu = 0, pay = jobTier(ctx.cfg).gross;
  for (let i = 0; i <= recs.length; i++) {
    const age = Math.round(i ? recs[i - 1].ageEnd : ctx.age0), s = i ? recs[i - 1].stocks : prev, r = recs[i], goals = [];
    if (!i) { const t = jobTier(ctx.cfg); goals.push({ ic: '💼', t: 'Start as ' + (/^[AEIOU]/.test(titleAt(s.C)) ? 'an ' : 'a ') + titleAt(s.C) + ' at ' + t.firm, d: money(t.gross) + ' a month' }); }
    else {
      if (titleAt(s.C) !== titleAt(prev.C)) { const q = recs[i - 1], base = q.fin.net / Math.pow(Math.max(q.hours.work, 1) / 8, 0.8) / 0.8; const b = Math.round(base / 100) * 100; goals.push({ ic: '🚀', t: 'Promoted to ' + titleAt(s.C), d: b > pay ? 'about ' + money(b) + ' a month' : 'same pay' }); pay = Math.max(pay, b); }   // base pay for an 8-hour day, before CPF
      if (prev.D > 1 && s.D <= 1) goals.push({ ic: '🎉', t: 'Clear your study loan' });
      EDU_GOALS.forEach(([v, minAge, ic, t, d], k) => { if (edu === k && s.cumEdu >= v && age >= minAge) { goals.push({ ic, t, d }); edu++; } });
      NW_GOALS.forEach(([v, ic, t]) => { if (prev.NW < v && s.NW >= v) goals.push({ ic, t }); });
    }
    const ls = cv.ls[i], st = LifeScore.standing(ls, age);
    rows.push({ age, title: titleAt(s.C), goals, ls, st, nw: s.NW,
      routine: r ? { work: r.hours.work, skills: r.hours.skills, sleep: r.hours.sleep, people: r.hours.family + r.hours.leisure, save: r.fin.savings + r.fin.debt } : null });
    prev = s;
  }
  return { rows, cv };
}

/* ---------- something you want: LifeOpt finds the year it costs the fewest points ---------- */
/* fictional, rough Singapore prices. h = hours a day over that year; work = share of the year's work given up (unpaid leave) */
const WISHES = [
  { id: 'drive', ic: '🚗', t: 'Learn to drive', chip: 'Drive', cost: 3500, h: 0.25, note: 'about $3,500 and 90 hours of lessons' },
  { id: 'music', ic: '🎸', t: 'Learn the guitar', chip: 'Guitar', cost: 2400, h: 0.6, note: 'about $2,400 and 40 minutes of practice a day' },
  { id: 'travel', ic: '✈️', t: 'Travel for a month', chip: 'Travel', cost: 5000, h: 0, work: 1 / 12, note: 'about $5,000, and a month of unpaid leave' },
  { id: 'dance', ic: '💃', t: 'Join a dance group', chip: 'Dance', cost: 900, h: 0.9, note: 'about $900 and two evenings a week' }
];
/* replay the plan with the wish in the year that starts at `at` (null = without it), keeping every other decision.
   Returns the recorded points at the end of the plan (the record itself is the same either way, so it is left out). */
function replayWish(P, w, at) {
  const F = P.full || P, ctx = F.ctx, grid = F.grid, X = Float64Array.from(F.res.X), NB = E.NB, out = new Float64Array(6), took = { people: 0, skills: 0 };
  let st = E.cloneState(F.st0);
  for (let p = 0; p < grid.T && grid.ages[p] < PLAN_TO - 1e-6; p++) {
    const age = grid.ages[p], o = p * NB;
    if (w && Math.round(age) === at) {
      st.Sv -= w.cost;
      if (w.work) X[o + 1] *= 1 - w.work;
      /* the hours come from wherever they cost the fewest points: leisure and family first, then courses, then sleep */
      let need = w.h || 0;
      [[5, 0.25, 'people'], [4, 0, 'people'], [2, 0, 'skills'], [0, ctx.sleepMin, 'skills']].forEach(([i, floor, k]) => { const c = Math.max(0, Math.min(need, X[o + i] - floor)); X[o + i] -= c; need -= c; took[k] += c; });
    }
    const st2 = E.scratchState(ctx); E.stepPeriod(ctx, st, X, o, age, grid.dt, st2, out, null); st = st2;
  }
  const pt = LifeScore.points(st);
  return { pts: pt.career + pt.skills + pt.health + pt.finance + (st.cumEdu >= E.K.furtherEduCost ? LifeScore.FURTHER_EDU : 0), took };
}
/* try every year from 25 to 34 and keep the cheapest */
function placeWish(P, id) {
  const w = WISHES.find(x => x.id === id), base = replayWish(P, null).pts, ages = [];
  for (let a = START_AGE; a < PLAN_TO; a++) { const r = replayWish(P, w, a); ages.push({ age: a, raw: base - r.pts, cost: Math.max(0, Math.round(base - r.pts)), took: r.took }); }
  const best = ages.reduce((b, x) => x.cost < b.cost ? x : b, ages[0]), worst = ages.reduce((b, x) => x.cost >= b.cost ? x : b, ages[0]);   // whole points: the earliest age at the lowest cost
  return { w, ages, best, worst, first: ages[0] };
}

function renderOptimise(root) {
  const P = ensureAdult(), cfg = App.cfg, ctx = P.ctx, Y = App.young, s = Y.s, L = P.ladder, rows = L.rows;
  const first = rows[0], last = rows[rows.length - 1], st18 = LifeScore.standing(cfg.ls18, 18);
  const hrs = avgHours(P), peopleAvg = hrs.family + hrs.leisure;

  const goalHTML = g => `<li class="${g.cls || ''}"><span class="gi" aria-hidden="true">${g.ic}</span><span><b>${esc(g.t)}</b>${g.d ? ` <small>${esc(g.d)}</small>` : ''}</span></li>`;
  const rowHTML = (r, i) => {
    const prevTop = i ? rows[i - 1].st.top : null, mv = prevTop == null ? '' : r.st.top < prevTop ? `<em class="up" title="Up ${prevTop - r.st.top} places in every 100">▲ ${prevTop - r.st.top}</em>` : r.st.top > prevTop ? `<em class="down" title="Down ${r.st.top - prevTop} places in every 100">▼ ${r.st.top - prevTop}</em>` : '<em>＝</em>';
    let goals = r.goals.length ? r.goals.slice() : i === rows.length - 1 ? [{ ic: '🏁', t: 'Reach ' + r.age + ' as ' + (/^[AEIOU]/.test(r.title) ? 'an ' : 'a ') + r.title }] : [{ ic: '🔁', t: 'No milestone this year', d: 'keep the routine, or fall behind' }];
    const wish = App.plan.wish;
    if (wish && wish.best.age === r.age) (goals = r.goals.length || i === rows.length - 1 ? goals : []).push({ ic: wish.w.ic, t: wish.w.t, d: 'your wish, placed here by LifeOpt', cls: 'wish' });
    const rt = r.routine;
    return `<li class="lad-row ${i === 0 ? 'now' : ''} ${i === rows.length - 1 ? 'end' : ''}">
      <div class="la"><b>${r.age}</b><small>${esc(r.title)}</small></div>
      <div class="lg"><ul>${goals.map(goalHTML).join('')}</ul>
        ${rt ? `<div class="lr" title="This year, every day: work ${fh(rt.work)}, courses ${fh(rt.skills)}, sleep ${fh(rt.sleep)}, family and leisure ${fh(rt.people)}. Save ${money(rt.save)} a month.">Work ${fh(rt.work)} · courses ${fh(rt.skills)} · sleep ${fh(rt.sleep)} · family &amp; leisure ${fh(rt.people)} · save ${money(rt.save)}/month</div>` : '<div class="lr">The plan ends here. The race does not.</div>'}</div>
      <div class="lsc"><b>${fmtN(r.ls)}</b><span class="pill tier">${r.st.text}</span>${mv}<i class="rb" aria-hidden="true"><i style="width:${100 - r.st.top}%"></i></i></div></li>`;
  };
  const g = GRAD_MONEY[cfg.background];
  const view = h(`<div class="p3 p3-new">
    <div class="p-head"><div><h1>Optimise your future</h1><p class="sub">You are ${START_AGE}, with an engineering degree and the first job your Life Score got you. LifeOpt does not ask what you want. It sets the goals for every age to ${ctx.target}: the ones that keep you as high as possible in your age group.</p></div></div>
    <div class="p3-grid">
      <div class="p3-left">
        <aside class="card p3-me" aria-label="You at 25"><div class="av-stage compact" id="p3-av"></div>
          <div class="who"><b>${esc(whoName(cfg))}</b><span>age ${cfg.age}</span></div>
          <div class="ls"><span>Life Score</span><b>${fmtN(first.ls)}</b></div><div class="rk"><span class="pill tier">${first.st.tier}</span> <b>${first.st.text}</b> of age ${cfg.age}</div>
          <dl class="prof sm">
            <div><dt>Degree</dt><dd>Bachelor of Engineering</dd></div>
            <div><dt>Job</dt><dd>${esc(first.title)}, ${money(jobTier(cfg).gross)} a month</dd></div>
            <div class="hi"><dt>Study loan</dt><dd>${g.debt ? money(g.debt) : 'None, fees paid by family'}</dd></div>
            <div class="hi"><dt>Savings</dt><dd>${money(g.savings)}</dd></div>
          </dl></aside>
        <section class="card p3-bridge" aria-label="From 18 to 25"><h3>From 18 to 25</h3>
          <ol>
            <li><b>Age 18</b><span>${esc(ROUTE_TO_UNI[s.route ? s.route.id : 'jc'])}</span><small>${fmtN(cfg.ls18)} points · ${st18.text}</small></li>
            <li><b>University</b><span>Bachelor of Engineering, at a local university</span></li>
            <li><b>Age ${START_AGE}</b><span>${fmtN(first.ls)} points · ${first.st.text}</span><small>your rank from 18, ${g.debt ? 'pulled down by your ' + money(g.debt) + ' study loan' : 'pushed up by your family’s savings'}</small></li>
          </ol>
          <h4 class="jt-h">Employers shortlist by Life Score</h4>
          <ul class="jt">${JOB_TIERS.map((t, i) => `<li class="${i === cfg.jobTier ? 'me' : ''}"><span>${t.who}</span><b>${esc(t.short)}</b><em>${money(t.gross)}</em></li>`).join('')}</ul>
</section>
        <div class="p3-notes" id="p3-amb"></div>
      </div>
      <section class="p3-mid"><div class="card p3-ladder">
        <div class="card-h"><h2>Your goals, age ${START_AGE} to ${ctx.target}</h2><span class="sub">set by LifeOpt for the highest Life Score</span></div>
        <div class="lad-head"><span>Age</span><span>What you must achieve</span><span>Life Score and rank in your age group</span></div>
        <ol class="lad">${rows.map(rowHTML).join('')}</ol></div></section>
      <div class="p3-right">
        <section class="card p3-race"><h3>The finish line keeps moving</h3><p class="small dim">Your score if you hit every goal, against the scores you need to stay in the top 10% and in the top half of your age group.</p><div id="p3-race-ch"></div></section>
        <section class="card p3-wish" aria-label="Fit in something you want"><h3>Want something else?</h3>
          <p class="small dim">Pick one. LifeOpt finds the age where it costs your Life Score the least.</p>
          <div class="wish-pick">${WISHES.map(w => `<button class="chip" data-w="${w.id}" title="${esc(w.t)}"><span aria-hidden="true">${w.ic}</span> ${esc(w.chip)}</button>`).join('')}</div>
          <div id="wish-out" aria-live="polite"></div></section>
        <section class="card p3-cost"><h3>What the max-score life costs</h3>
          <div class="cost-k"><div><b>${fh(hrs.work)}</b><span>work a day</span></div><div><b>${fh(peopleAvg)}</b><span>family and leisure a day</span></div><div><b>${moneyK(last.nw)}</b><span>net worth at ${ctx.target}</span></div></div>
          <div id="alloc-bar"></div></section>
        <div id="p3-more"></div>
      </div>
    </div></div>`);
  root.appendChild(view);
  mountAvatar($('#p3-av', view), cfg);

  const ages = rows.map(r => r.age);
  Charts.line($('#p3-race-ch', view), { xs: ages, series: [
    { key: 'you', label: 'You', color: '#6C4DFF', values: rows.map(r => r.ls) },
    { key: 't10', label: 'Top 10%', color: '#FF5CA8', values: ages.map(a => LifeScore.scoreAtTop(10, a)), dash: '5 4', width: 1.8 },
    { key: 't50', label: 'Top half', color: '#9A93B0', values: ages.map(a => LifeScore.scoreAtTop(50, a)), dash: '2 4', width: 1.8 }],
    zero: false, yFmt: v => fmtN(v), tipFmt: v => fmtN(v) + ' pts', height: 150, label: 'Your Life Score against the top 10% and the top half of your age group', tipX: v => 'Age ' + Math.round(v) });
  Charts.stackBar($('#alloc-bar', view), { segments: Charts.ACT_ORDER.map(a => ({ key: a, label: E.ACT_LABEL[a], value: hrs[a], color: ACT_COL[a] })), total: 24, unit: ' h', height: 34, label: 'A typical day in this plan' });

  $('#p3-more', view).innerHTML = `<details class="p-det" id="more"><summary>More detail: money and the optimisation</summary><div class="p-det-in3">
      <div><h4>A typical month</h4><div id="fin-donut"></div></div><div><h4>Projected net worth <span class="dim">(dollars)</span></h4><div id="ch-wealth"></div></div></div>
      <div class="p-eq"><h4>The optimisation</h4>${formulaHTML(App.cfg)}<p class="small muted"><a href="#" id="meth">How this was worked out</a></p></div></details>`;
  const det = $('#more', view), c = P.curves, draw = () => {
    const fr = P.summary.fin;
    Charts.donut($('#fin-donut', view), { size: 170, label: 'Monthly money allocation', fmt: v => money(v), center: [moneyK(fr.net), 'per month'], segments: [
      { label: 'Essential expenditure', value: fr.essential, color: Charts.COLORS.fin.essential }, { label: 'Discretionary', value: fr.discretionary, color: Charts.COLORS.fin.discretionary },
      { label: 'Savings', value: fr.savings, color: Charts.COLORS.fin.savings }, { label: 'Debt repayment', value: fr.debt, color: Charts.COLORS.fin.debt }, { label: 'Education & skills', value: fr.education, color: Charts.COLORS.fin.education }] });
    Charts.line($('#ch-wealth', view), { xs: c.ages, series: [{ key: 'nw', label: 'Net worth', color: OBJ_COL.wealth, values: c.wealth }], yFmt: Charts.fmtMoney, tipFmt: Charts.fmtMoneyFull, height: 170, label: 'Net worth projection', tipX: v => 'Age ' + Math.round(v) });
  };
  det.addEventListener('toggle', () => { if (det.open) draw(); });
  $('#meth', view).onclick = e => { e.preventDefault(); openMethodology(); };

  const drawWish = () => {
    const W = App.plan.wish, o = $('#wish-out', view);
    view.querySelectorAll('.wish-pick .chip').forEach(b => b.classList.toggle('on', !!W && b.dataset.w === W.w.id));
    $('.lad', view).innerHTML = rows.map(rowHTML).join('');
    if (!W) { o.innerHTML = ''; return; }
    const max = Math.max(1, ...W.ages.map(a => a.cost)), b = W.best, tk = b.took, pl = n => fmtN(n) + (n === 1 ? ' point' : ' points'), pts = a => a.cost ? '−' + pl(a.cost) : 'no points lost';
    const other = W.first !== b ? ['Do it now, at ' + START_AGE, W.first] : ['Wait until ' + W.worst.age, W.worst];
    const why = W.w.work && b.age <= START_AGE + 2 ? 'A month without pay costs the fewest points while your pay is lowest.'
      : W.ages.some(a => a.age < b.age && a.took.skills > 0.01) ? 'Earlier, the hours would come out of your courses, and the money would miss more years of growth.'
      : 'Money spent later misses fewer years of growth before ' + PLAN_TO + '.';
    o.innerHTML = `<div class="wish-res"><b>LifeOpt: ${esc(W.w.t.toLowerCase())} at ${b.age}</b>
      <span>${pts(b)} by ${PLAN_TO}. ${other[0]}: ${pts(other[1])}.</span><span class="dim">${why}</span>
      ${b.age > START_AGE && W.first.cost > b.cost ? `<span class="wait">It makes you wait ${b.age - START_AGE} years to save ${pl(W.first.cost - b.cost)}.</span>` : ''}</div>
      <div class="wish-bars" role="img" aria-label="Points lost by ${PLAN_TO} for each age you could do it">${W.ages.map(a => `<i class="${a === b ? 'best' : ''}" title="At ${a.age}: ${pts(a)} by ${PLAN_TO}"><i style="height:${Math.max(4, a.cost / max * 100)}%"></i><small>${a.age}</small></i>`).join('')}</div>
      <p class="small dim">Points lost by ${PLAN_TO} if you start at each age. It costs ${esc(W.w.note)}.${W.w.h ? ` The hours come from ${b.took.skills > 0.01 ? 'family, leisure and course time' : 'family and leisure, because they earn no points'}.` : ''}</p>`;
  };
  view.querySelectorAll('.wish-pick .chip').forEach(btn => btn.onclick = () => {
    App.plan.wish = App.plan.wish && App.plan.wish.w.id === btn.dataset.w ? null : placeWish(App.plan, btn.dataset.w);
    drawWish();
  });
  if (App.plan.wish) drawWish();

  const jobAge = 28, jobThr = LifeScore.scoreAtTop(25, jobAge);
  $('#p3-amb', view).innerHTML = ambientNote(0, { from: 'Talent Gateway', tag: 'Job alert', text: `Meridian Logistics is hiring a Systems Engineer. Preferred Life Score <b>${fmtN(jobThr)}+</b> (top 25% at age ${jobAge}).`, cta: 'See your match' });
  setNext({ label: 'The optimised society', onClick: () => go('society') });
}
