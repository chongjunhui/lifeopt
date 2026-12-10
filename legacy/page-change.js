/* ==========================================================================
   Page 4 — Life happens. One unexpected event, a recalculated plan, and the original beside it.
   ========================================================================== */
const CARE_HOURS = 3, CARE_YEARS = 8;

/* the numbers the comparison is built from, for any plan-like object { ctx, st0, recs, curves } */
function planMetrics(pl, evAge) {
  const ctx = pl.ctx, recs = pl.recs, cfg = ctx.cfg, last = recs[recs.length - 1];
  const fi = firstAge(pl, (r, f) => !f && r.fin.essential > 0 && r.stocks.Sv * 0.04 / 12 >= r.fin.essential);
  const rt = firstAge(pl, (r, f) => !f && r.stocks.Sv * 0.04 / 12 >= 0.7 * Math.max(r.fin.net, ctx.income0 * 0.8));
  const home = firstAge(pl, (r, f) => f ? cfg.savings - cfg.debt >= HOME_DEPOSIT : r.stocks.NW >= HOME_DEPOSIT);
  const cv = LifeScore.curve(cfg, pl.st0, recs), ls = cv.ls[cv.ls.length - 1];
  const win = recs.filter(r => r.age >= evAge - 0.01 && r.age < evAge + CARE_YEARS);
  const free = win.length ? avgOf(win, r => r.hours.leisure + r.hours.family + r.hours.exercise) : 0;
  const work = win.length ? avgOf(win, r => r.hours.work) : 0, care = win.length ? avgOf(win, r => r.hours.care) : 0;
  return { fi, rt, home, nw: last.stocks.NW, ls, st: LifeScore.standing(ls, ctx.target), wb: pl.curves.indices.wellbeing.slice(-1)[0], rel: pl.curves.indices.relationships.slice(-1)[0], free, work, care, cv, win };
}
const ageTxt = a => a == null ? 'Not reached' : Math.ceil(a) + '';
const ageRel = (a, ev) => a == null ? 'Not reached' : Math.ceil(a) + (a < ev ? ' (already)' : '');

const CHANGE_OPTS = [
  { id: 'personal', label: 'Care for her yourself', short: 'Care personally', hours: 3, note: 'No fees, but less time and energy for work.', desc: 'About 3 hours of your day, every day. No fees, but fewer hours and less energy for work.', cost: 0, apply: (st, a) => { st.mods.careExtra.push({ hours: CARE_HOURS, until: a + CARE_YEARS }); st.C = Math.max(0, st.C - 5); st.mods.incomeMult *= 0.92; st.S = Math.max(0, st.S - 2); } },
  { id: 'paid', label: 'Hire professional carers', short: 'Hire carers', hours: 0.5, note: 'A professional carer covers most of the day.', desc: 'A professional carer covers most of the day. About $1,600 a month.', cost: 1600, apply: (st, a) => { st.mods.essExtra.push({ monthly: 1600, until: a + CARE_YEARS }); st.mods.careExtra.push({ hours: 0.5, until: a + CARE_YEARS }); } },
  { id: 'shared', label: 'Share the care', short: 'Share the care', hours: 1.5, note: 'Carers part-time, family the rest.', desc: 'Carers part-time, family the rest. About 1.5 hours a day and $1,100 a month.', cost: 1100, apply: (st, a) => { st.mods.essExtra.push({ monthly: 1100, until: a + CARE_YEARS }); st.mods.careExtra.push({ hours: 1.5, until: a + CARE_YEARS }); } }
];

/* solve every option for the remaining years, from where the original plan stands at the event */
function solveChange(P, ctxUsed, k) {
  const to = P.ctx.target; P = P.full || P;
  const ctx0 = P.ctx, g = P.grid, NB = E.NB, prevX = P.res.X.subarray(k * NB);
  const r0 = E.rollout(ctx0, P.st0, g, 0, P.res.X, k), a = g.ages[k];
  return CHANGE_OPTS.map(o => {
    const st = E.cloneState(r0.end); o.apply(st, a);
    const p = E.reoptimise(ctxUsed, st, g, k, prevX, 80), recs = r0.recs.concat(p.recs);
    const plan = trimPlan({ ctx: ctxUsed, st0: P.st0, recs, curves: null, summary: null, milestones: E.detectMilestones(ctxUsed, P.st0, recs), res: p.res, grid: g, Z: p.Z }, to);
    return Object.assign({}, o, { plan, Z: p.Z, m: planMetrics(plan, a) });
  });
}

function renderChange(root) {
  const P = ensureAdult(), ctx = P.ctx, cfg = ctx.cfg, g = P.full ? P.full.grid : P.grid;
  /* when it happens: 35 if that sits inside the plan, otherwise about 40% of the way through. If the plan is too short, the event is skipped. */
  const want = (35 >= ctx.age0 + 2 && 35 <= ctx.target - 6) ? 35 : Math.round(ctx.age0 + 0.4 * (ctx.target - ctx.age0));
  let k = 1; for (let i = 1; i < g.ages.length - 1; i++) if (g.ages[i] <= want + 0.01) k = i;
  const age = Math.round(g.ages[k]), na = (ctx.target - ctx.age0) < 4;
  if (!App.change || App.change.k !== k) App.change = { k, age, opts: null, pick: null, rec: null, na, skipped: false, accepted: false, w: null, revised: null };
  const A = App.change;
  if (!na && !A.opts) { A.opts = solveChange(P, (P.full || P).ctx, k); A.rec = A.opts.reduce((b, o) => o.Z > b.Z ? o : b, A.opts[0]).id; }
  const orig = planMetrics(P, age);
  const view = h(`<div class="p4">
    <div class="p-head"><div><h1>Life happens</h1><p class="sub">No plan survives contact with a life. LifeOpt turns what happened into numbers and recalculates what is left.</p></div></div>
    <div id="p4-body"></div></div>`);
  root.appendChild(view);
  const body = $('#p4-body', view);

  const d = (a, b, f, good) => { if (a == null && b == null) return ''; if (a == null || b == null) return `<span class="dchip down">${a == null ? 'now reached' : 'no longer reached'}</span>`; const x = b - a; if (Math.abs(x) < 0.5 && f !== 'm') return ''; return `<span class="dchip ${(good ? x > 0 : x < 0) ? 'up' : 'down'}">${f === 'age' ? (x > 0 ? '+' : '−') + Math.round(Math.abs(x)) + ' years' : f === 'm' ? (x > 0 ? '+' : '−') + moneyK(Math.abs(x)) : (x > 0 ? '+' : '−') + (f === 'h' ? fh(Math.abs(x)) : Math.round(Math.abs(x)).toLocaleString('en-US'))}</span>`; };
  const ready = () => A.na || A.skipped || !!A.pick;
  const draw = () => {
    const o = A.pick ? A.opts.find(x => x.id === A.pick) : null, m = o ? o.m : null, rev = o ? o.plan : null;
    const goalsO = evalGoals(P, App.goals), goalsR = rev ? evalGoals(rev, App.goals) : [];
    const lost = goalsR.filter(r => { const q = goalsO.find(x => x.id === r.id); return q && q.status === 'ok' && r.status !== 'ok'; });
    const hg = goalsR.find(x => x.id === 'home'), hmLost = hg && lost.some(x => x.id === 'home');
    const byTxt = a => a == null ? 'Not by ' + ctx.target : 'Age ' + Math.ceil(a);
    const row = (label, a, b, dd) => `<tr><td>${label}</td><td class="n">${a}</td><td class="n rv">${b}</td><td>${dd}</td></tr>`;
    body.innerHTML = `
      <section class="card p4-ev"><div class="ev-when"><b>Age ${age}</b></div>
        <div class="ev-main"><div class="ev-ic" aria-hidden="true">📞</div><div><h2>Your mother falls ill</h2><p>The hospital says she needs about <b>${CARE_HOURS} hours of care every day</b>, for roughly ${CARE_YEARS} years. Nothing in your plan allowed for this.</p></div></div>
        <div class="locked"><div class="lk-bar"><i style="width:${(age - ctx.age0) / (ctx.target - ctx.age0) * 100}%"></i></div><div class="lk-l"><span>Age ${ctx.age0}</span><span>🔒 Recorded to age ${age}, unchanged</span><span>Age ${ctx.target}</span></div></div></section>
      ${na ? `<section class="card"><h2>This event does not fall inside your plan</h2><p class="muted">Your plan runs to age ${ctx.target}, only ${ctx.target - ctx.age0} year${ctx.target - ctx.age0 === 1 ? '' : 's'} from now. Plan until at least age ${ctx.age0 + 4} on the Optimise page to see it, or carry on.</p></section>` : `
      <section class="p4-opts-wrap"><h3>How will your family cope? <span class="hint">LifeOpt recalculates the remaining ${ctx.target - age} years when you choose.</span></h3>
        <div class="p4-opts" id="opts">${A.opts.map(x => `<button class="p4-opt ${x.id === A.pick ? 'sel' : ''}" data-id="${x.id}" aria-pressed="${x.id === A.pick}">${x.id === A.rec ? '<span class="rib">LifeOpt recommends</span>' : ''}<h4>${esc(x.label)}</h4>
          <div class="cost"><div><b>${x.hours} h</b><span>of your day</span></div><div><b>${x.cost ? money(x.cost) : '$0'}</b><span>a month</span></div></div><p>${esc(x.note)}</p></button>`).join('')}</div></section>
      <section class="card p4-cmp"><div class="card-h"><h2>Original plan and revised plan</h2><span class="sub">${o ? esc(o.label) : 'choose an option to see the revised plan'}</span></div>
        <table class="tbl cmp-tbl"><thead><tr><th></th><th class="n">Original plan</th><th class="n">Revised plan</th><th>Change</th></tr></thead><tbody>
          ${row('Home deposit saved (' + money(HOME_DEPOSIT) + ')', byTxt(orig.home), m ? byTxt(m.home) : '—', m ? (hmLost ? `<span class="dchip down">No longer feasible by ${hg.by}</span>` : d(orig.home, m.home, 'age', false)) : '')}
          ${row('Projected wealth at ' + ctx.target, moneyK(orig.nw), m ? moneyK(m.nw) : '—', m ? d(orig.nw, m.nw, 'm', true) : '')}
          ${row('Free time a day, ages ' + age + ' to ' + Math.min(age + CARE_YEARS, ctx.target), fh(orig.free), m ? fh(m.free) : '—', m ? d(orig.free, m.free, 'h', true) : '')}
          ${row('Life Score at ' + ctx.target, fmtN(orig.ls), m ? fmtN(m.ls) : '—', m ? d(orig.ls, m.ls, 'n', true) : '')}
        </tbody></table>
        ${m ? `${lost.length ? `<div class="alertbox"><span aria-hidden="true">⚠️</span><div><b>${lost.length === 1 ? 'One goal is' : lost.length + ' goals are'} no longer feasible</b><div class="small muted">${lost.map(x => `${esc(x.label)}${x.by ? ' by ' + x.by : ''}`).join(', ')}. ${hmLost && hg.at != null ? 'The earliest in the revised plan is about ' + Math.ceil(hg.at) + '.' : ''}</div></div></div>` : ''}
          <p class="p4-note">Looking after your mother earns <b>no points</b>. The hours come out of work and skills, so your Life Score at ${ctx.target} moves from <b>${fmtN(orig.ls)}</b> to <b>${fmtN(m.ls)}</b> (${signed(Math.round(m.ls - orig.ls))}).</p>` : `<p class="p4-note dim">Everything up to age ${age} stays as recorded. Only what comes next can change.</p>`}</section>
      <div class="p4-tools">
        ${ambientNote('care')}<button class="btn ghost" id="skip">Skip this event</button></div>`}`;
    $$('#opts .p4-opt', view).forEach(b => b.onclick = () => { A.pick = b.dataset.id; A.skipped = false; A.accepted = true; A.revised = A.opts.find(x => x.id === A.pick); draw(); });
    const skip = $('#skip', view); if (skip) skip.onclick = () => { A.skipped = true; A.pick = null; A.accepted = false; A.revised = null; go('society'); };
    setNext({ label: 'The optimised society', disabled: !ready(), onClick: () => go('society') });
  };
  draw();
}
