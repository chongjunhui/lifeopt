/* ==========================================================================
   LIFEOPT — application core: state, helpers, router, shared components
   ========================================================================== */
const E = LifeOptEngine, C = LifeOptContent;

const App = {
  page: 'young', young: null, cfg: null, preset: 'balanced', goals: null,
  plan: null, baseline: null, change: null, soc: null, profileSel: 'random'
};

/* ---------- helpers ---------------------------------------------------------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const h = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = v => (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
const moneyK = v => Charts.fmtMoney(v);
const pct = v => Math.round(v * 100) + '%';
const f1 = v => (+v).toFixed(1);
const fh = v => Charts.fmtHrs(v);
const clone = o => JSON.parse(JSON.stringify(o));
const OBJ = E.OBJ, OBJ_COL = Charts.COLORS.obj, ACT_COL = Charts.COLORS.act;
const deep = o => JSON.parse(JSON.stringify(o));
const OBJ_SHORT = { wealth: 'Wealth', career: 'Career', relationships: 'Relationships', wellbeing: 'Wellbeing', happiness: 'Happiness', freedom: 'Freedom' };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const later = (fn, ms) => setTimeout(fn, ms == null ? 20 : ms);

function setSliderFill(inp, color) {
  const mn = +inp.min || 0, mx = +inp.max || 100, v = +inp.value;
  inp.style.setProperty('--pct', ((v - mn) / (mx - mn) * 100) + '%'); if (color) inp.style.setProperty('--fill', color);
}

/* Starting point: the person's own inputs. Neutral defaults, every field editable. */
/* Family household income (per year) is what the person enters; the model sees it as a low / middle / high band. */
const INCOME_BANDS = { lowMax: 40000, midMax: 120000 };
const bgFromIncome = v => v < INCOME_BANDS.lowMax ? 'low' : v < INCOME_BANDS.midMax ? 'middle' : 'high';
const BG_LABEL = { low: 'Lower income', middle: 'Middle income', high: 'Higher income' };
/* page 3 plans to a fixed age: far enough to see a career and a home, near enough to imagine at 18 */
const PLAN_TO = 35;
const DEFAULT_CFG = { name: '', age: 25, target: PLAN_TO, familyIncome: 70000, background: 'middle', education: 'undergraduate', employment: 'employed', family: 'none', health: 'none', support: 'moderate', living: 'moderate', savings: 10000, income: 3000, essential: 2000, debt: 0 };
function loadDefaults() {
  App.cfg = Object.assign(deep(DEFAULT_CFG), { weights: normPct(presetWeights('balanced')) }); App.preset = 'balanced'; App.goals = goalsFromPreset('balanced', App.cfg);
}
/* Milestone icons: by specific milestone first, then by type. */
function milestoneIcon(m) {
  const byKey = { debtfree: '🎉', nwpos: '📈', fi: '🏖️', furtheredu: '🎓', relhigh: '❤️', healthdip: '🩺', parentsend: '🏡', kidsindep: '🎈', retire: '🌴', start: m.type === 'education' ? '🎓' : '💼', none: '⭐' };
  if (byKey[m.key]) return byKey[m.key];
  if (/^w\d/.test(m.key)) return '💰';
  if (/^c\d/.test(m.key)) return '🚀';
  return { education: '🎓', career: '🚀', finance: '💰', family: '🏡', relationships: '❤️', health: '🩺', retirement: '🌴' }[m.type] || '⭐';
}
const whoName = cfg => (cfg.name && cfg.name.trim()) || 'You';
const possessive = cfg => { const n = whoName(cfg); return n === 'You' ? 'Your' : n + '’s'; };
function normPct(w) {
  const s = OBJ.reduce((a, k) => a + Math.max(0, w[k]), 0) || 1, o = {};
  OBJ.forEach(k => o[k] = Math.max(0, w[k]) / s * 100); return o;
}
// move one weight; the others are rescaled proportionally so the total stays 100
function setWeight(w, key, v) {
  v = Math.max(0, Math.min(100, v)); const others = OBJ.filter(k => k !== key), so = others.reduce((a, k) => a + w[k], 0), rest = 100 - v, o = {};
  o[key] = v;
  others.forEach(k => o[k] = so > 0 ? w[k] / so * rest : rest / others.length);
  return o;
}
function presetWeights(key) { const p = (UI_PRESETS[key] || E.PRESETS[key]).w, o = {}; OBJ.forEach((k, i) => o[k] = p[i]); return normPct(o); }
/* a citizen's recorded Life Score and age-adjusted standing, from their circumstances */
function profileOf(cfg) {
  const c = deep(cfg); c.name = whoName(c); c.background = bgFromIncome(c.familyIncome); if (!c.weights) c.weights = presetWeights('balanced');
  const ctx = E.makeContext(c), st0 = E.initialState(ctx), n = LifeScore.now(c, st0);
  return { ctx, st0, ls: n.total, parts: n.parts, st: LifeScore.standing(n.total, c.age) };
}

/* a reusable objective-weights editor; onChange(newWeights) */
function weightsEditor(host, weights, onChange, opts) {
  opts = opts || {};
  host.innerHTML = '';
  const w = Object.assign({}, weights);
  const rows = {};
  OBJ.forEach(k => {
    const row = h(`<div class="wslider"><span class="n"><i style="background:${OBJ_COL[k]}"></i>${E.OBJ_LABEL[k]}</span><input type="range" min="0" max="100" step="0.5" aria-label="${E.OBJ_LABEL[k]} weight"><b></b></div>`);
    const inp = $('input', row); inp.value = w[k]; setSliderFill(inp, OBJ_COL[k]); $('b', row).textContent = Math.round(w[k]) + '%';
    inp.addEventListener('input', () => {
      const nw = setWeight(w, k, +inp.value); Object.assign(w, nw);
      OBJ.forEach(j => { const r = rows[j]; if (j !== k) r.inp.value = w[j]; r.out.textContent = Math.round(w[j]) + '%'; setSliderFill(r.inp, OBJ_COL[j]); });
      setSliderFill(inp, OBJ_COL[k]); $('b', row).textContent = Math.round(w[k]) + '%';
      onChange(Object.assign({}, w), false);
    });
    inp.addEventListener('change', () => onChange(Object.assign({}, w), true));
    rows[k] = { inp, out: $('b', row) }; host.appendChild(row);
  });
  return { set(nw) { Object.assign(w, nw); OBJ.forEach(k => { rows[k].inp.value = w[k]; rows[k].out.textContent = Math.round(w[k]) + '%'; setSliderFill(rows[k].inp, OBJ_COL[k]); }); } };
}

/* ---------- modal & toast ------------------------------------------------------ */
function modal(opts) {
  const ov = h(`<div class="overlay" role="dialog" aria-modal="true" aria-label="${esc(opts.title || 'Dialog')}"><div class="modal" style="${opts.width ? 'width:' + opts.width : ''}"><header><div>${opts.tag ? `<div class="society-tag">${esc(opts.tag)}</div>` : ''}<h3>${esc(opts.title || '')}</h3></div><button class="btn ghost sm" data-x aria-label="Close">✕</button></header><div class="body"></div><footer></footer></div></div>`);
  const close = (v) => { ov.remove(); document.removeEventListener('keydown', onKey); if (opts.onClose) opts.onClose(v); };
  const onKey = e => { if (e.key === 'Escape' && !opts.noEsc) close('esc'); };
  document.addEventListener('keydown', onKey);
  $('[data-x]', ov).onclick = () => close('x');
  if (!opts.noBackdrop) ov.addEventListener('mousedown', e => { if (e.target === ov) close('backdrop'); });
  const foot = $('footer', ov);
  (opts.buttons || []).forEach(b => { const btn = h(`<button class="btn ${b.primary ? 'primary' : ''}">${b.label}</button>`); btn.onclick = () => { if (b.onClick) b.onClick(close); else close(b.value); }; foot.appendChild(btn); });
  if (!(opts.buttons || []).length) foot.remove();
  document.body.appendChild(ov);
  if (opts.render) opts.render($('.body', ov), close);
  const first = $('button.primary', ov) || $('button', ov); if (first) first.focus();
  return { close, el: ov };
}
function toast(msg, ms) {
  const t = h(`<div role="status" style="position:fixed;top:78px;left:50%;transform:translateX(-50%);background:var(--panel-3);border:1px solid var(--teal-d);padding:10px 16px;border-radius:10px;z-index:90;font-size:13px;max-width:min(560px,90vw);text-align:center;line-height:1.4;box-shadow:0 8px 30px rgba(0,0,0,.4)">${msg}</div>`);
  document.body.appendChild(t); setTimeout(() => t.remove(), ms || 3200);
}
/* ---------- logo ----------------------------------------------------------------- */
const LOGO = `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 24 L4 8 L20 4 L26 16 L12 26 Z" fill="none" stroke="#5DB5AC" stroke-width="1.6" stroke-linejoin="round"/><circle cx="17" cy="14" r="3.2" fill="#5DB5AC"/></svg>`;

/* ---------- navigation: four pages, a progress indicator at the top, Previous / Next fixed at the bottom ---------- */
const PAGES = [['young', 'Growing up with numbers', 'Growing up'], ['standing', 'Your place in society', 'Your place'], ['optimise', 'Optimise your future', 'Optimise'], ['society', 'The optimised society', 'Society']];
const pageIx = p => PAGES.findIndex(x => x[0] === p);
/* 'intro' is the start page: before page 1 and not numbered. */
/* what has been completed decides where you can go; going back is always allowed */
function canGo(p) {
  const Y = App.young, ix = pageIx(p), here = pageIx(App.page);
  if (ix <= here || p === 'young') return true;
  const childDone = !!(Y && (Y.skipped || Y.done));
  if (p === 'standing') return childDone;
  if (p === 'optimise') return childDone;
  if (p === 'society') return childDone && !!App.plan;
  return false;
}
function go(p, force) {
  if (!force && !canGo(p)) return;
  App.page = p; if (location.hash !== '#' + p) { try { history.replaceState(null, '', '#' + p); } catch (e) { } }
  render(); window.scrollTo(0, 0);
}
function renderNav() {
  const nav = $('#steps'); nav.innerHTML = '';
  const here = pageIx(App.page);
  PAGES.forEach(([id, label, short], i) => {
    const ok = canGo(id), done = i < here && ok;
    const b = h(`<button class="step ${here === i ? 'active' : ''} ${done ? 'done' : ''}" ${ok ? '' : 'disabled'} aria-current="${here === i ? 'step' : 'false'}" title="${esc(label)}"><i>${done ? '✓' : i + 1}</i><span class="lg-l">${esc(label)}</span><span class="sm-l">${esc(short)}</span></button>`);
    b.onclick = () => go(id); nav.appendChild(b);
  });
}
/* the fixed bar at the bottom. A page may replace the Next button (label, disabled, action) */
let NEXT = null, PREV = null;
function setNext(o) { NEXT = o; drawPager(); }
function setPrev(o) { PREV = o; drawPager(); }
function drawPager() {
  const bar = $('#pager'); if (!bar) return;
  const i = pageIx(App.page), intro = i < 0, prev = intro ? null : PAGES[i - 1], next = PAGES[i + 1];
  const p = Object.assign({ label: 'Previous', disabled: !prev && !PREV, onClick: () => prev && go(prev[0]) }, PREV || {});
  const n = Object.assign({ label: next ? 'Next' : 'Finish', disabled: !next && !NEXT, onClick: () => next && go(next[0]) }, NEXT || {});
  bar.innerHTML = `<button class="btn lg" id="pg-prev" ${p.disabled ? 'disabled' : ''}>← ${esc(p.label)}</button>
    <div class="pg-mid">${intro ? `<b>Start</b><span>Welcome to LifeOpt</span>` : `<b>${i + 1} of ${PAGES.length}</b><span>${esc(PAGES[i][1])}</span>`}</div>
    <button class="btn primary lg" id="pg-next" ${n.disabled ? 'disabled' : ''}>${esc(n.label)} →</button>`;
  $('#pg-prev').onclick = p.onClick; $('#pg-next').onclick = n.onClick;
}
function render() {
  document.body.dataset.page = App.page; NEXT = null; PREV = null;
  renderNav(); drawPager();
  const app = $('#app'); app.innerHTML = '';
  ({ intro: renderIntro, young: renderYoung, standing: renderStanding, optimise: renderOptimise, society: renderSociety }[App.page])(app);
}
/* one click: everything is cleared and you are back on the start page to choose a background */
function restartAll() {
  App.plan = null; App.baseline = null; App.change = null; App.soc = null; App.young = null; App.planSig = null; loadDefaults(); go('intro', true);
}
/* ---------- demo guide ------------------------------------------------------------------ */
/* ---------- methodology ------------------------------------------------------------------- */
function openMethodology() {
  modal({
    title: 'Methodology & assumptions', width: '920px',
    render: body => {
      const LS = LifeScore, K = E.K;
      const rows = Object.keys(E.BETA).map(k => {
        const b = E.BETA[k], keys = Object.keys(b).filter(x => x !== 'intercept' && x !== '_label');
        if (keys.length && keys.every(x => x.startsWith('living'))) return '';
        const terms = keys.filter(x => !x.startsWith('living')).map(x => `<span class="badge">${x.replace('_', ' = ')}: ${b[x] > 0 ? '+' : ''}${b[x]}</span>`).join(' ');
        return `<tr><td>${b._label}</td><td class="n">${b.intercept}</td><td>${terms || '<span class="dim">—</span>'}</td></tr>`;
      }).join('');
      const r30 = LS.refAt(30), r50 = LS.refAt(50), fa = '<span class="badge assume">Fictional assumption</span>', ca = '<span class="badge calc">Calculated</span>';
      const sec = (t, inner) => `<h3 style="margin:18px 0 6px">${t}</h3>${inner}`;
      body.innerHTML = `
        <div class="callout red" style="margin-bottom:6px"><b>Speculative simulation.</b> LifeOpt is a fictional product built for a design and worldbuilding project set in Singapore in 2050. It is not a validated life-planning model and must not be used to make real decisions. Everything runs in your browser; nothing is sent anywhere.</div>

        ${sec('1. The Life Score ' + fa, `<p class="muted">One number, used everywhere in the story: at school, in the plan, by employers and by the government. It adds points for what the system records and values: <b>education and academic record, career achievement, skill development, financial responsibility, physical wellbeing and contribution to society</b>. Time with family, rest, hobbies and enjoyment earn little or nothing. That is deliberate, and it is what the project is about.</p>
        <ul class="muted">
          <li><b>Adults:</b> Life Score = recorded education + ${LS.W.career} × career stock + ${LS.W.skills} × skill stock + ${LS.W.health} × health stock + finance + service. Finance = ${LS.W.finA} × ln(1 + net worth ÷ $5,000), minus up to 500 for debt. Recorded education starts at ${Object.entries(LS.EDU_RECORD).map(([k, v]) => k + ' ' + v).join(', ')} and rises when a qualification is completed.</li>
          <li><b>Children:</b> school record, the four choices before PSLE, and PSLE points (32 minus your aggregate, times ${16}). The total is hidden until PSLE, then continues to age 18.</li>
          <li><b>One system:</b> the score at 18 becomes the education record of the adult profile, so what happened in childhood is carried forward exactly.</li>
          <li><b>Age-adjusted standing:</b> a score is compared with a fictional reference population of the same age. At 18 this is a cohort of 1,000 simulated peers. Afterwards the reference mean rises from the cohort mean by up to ${LS.GROWTH || 4000} points with a ${9}-year time constant, and the spread widens. For reference, the average score at 30 is about ${Math.round(r30.mu).toLocaleString('en-US')} and at 50 about ${Math.round(r50.mu).toLocaleString('en-US')}.</li>
          <li><b>Tiers:</b> top 10% is Tier 1 (priority), top 30% Tier 2 (preferred), top 60% Tier 3 (standard), the rest Tier 4 (developing).</li>
        </ul>`)}

        ${sec('2. Circumstances, objectives and the Life Score are different things', `<p class="muted"><b>Circumstances</b> (income band, education, health, family, caring duties, savings) are given and change what is possible. <b>Objectives</b> (wealth, career, relationships, wellbeing, happiness, freedom) are what you say matters to you. The optimiser maximises a weighted sum of objectives. On the plan page LifeOpt sets those weights itself, heavily on career and wealth, because that is what raises the Life Score. The Life Score is what the world records about the life that results. On the Life happens page you can put in your own weights and see how far the two come apart.</p>`)}

        ${sec('3. Growing up, ages 10 to 18 ' + fa, `<p class="muted">A random background is assigned: lower ($30,000 a year, no tuition), middle ($80,000, some subjects) or higher ($180,000, all subjects) household income. Ability is average and family support moderate for everyone, so only money differs. Income sets readiness for the exams (tuition adds 0, 2 or 4 points; income adds roughly +5 or −4) and the savings you start adult life with (${typeof START_SAVINGS !== 'undefined' ? '$' + START_SAVINGS.low.toLocaleString('en-US') + ' / $' + START_SAVINGS.middle.toLocaleString('en-US') + ' / $' + START_SAVINGS.high.toLocaleString('en-US') : 'fictional amounts'}).</p>
        <p class="muted">You decide what to eat before PSLE (chicken rice by the library, or pizza with friends), choose between LifeOpt’s plan for secondary school and CCA and your own way, and decide whether to have dinner at Grandma’s before O-Levels. The other school years are filled in following your pattern so far. PSLE and O-Level results become Life Score points, and after O-Levels you see your rank among 1,000 simulated students your age. The pathway to 18 is then simulated. Recommendations pick the option with the highest predicted Life Score; they do not weigh interests, friends or family.</p>`)}

        ${sec('4. Optimise your future: the goal ladder ' + ca, `<p class="muted">The page starts at 25. Everyone has a Bachelor of Engineering. The first job follows the Life Score, because employers shortlist by it: top 10% a graduate programme at a leading firm ($5,600 a month), top 35% a large firm ($4,900), top 60% a small firm ($4,300), everyone else an assistant engineer at a building contractor ($3,700), all fictional. A better job also starts higher on the career index, so it promotes sooner, and pay grows from the starting pay. The background sets the money you graduate with (fictional): lower income a $20,000 study loan and $1,000 saved, middle income $8,000 and $4,000, higher income no loan and $12,000. Your rank at 25 is your rank at 18 placed in the wider field of 25-year-olds, then moved by that money, because the Life Score counts savings and debt. The plan from 25 to 35 is the optimiser run with weights that chase the Life Score (career 51%, wealth 31%, wellbeing 10%, the rest about 3% each). Each age shows what the plan reaches that year: job titles from the career index (fictional thresholds), the loan cleared, net-worth steps and the $180,000 home deposit, and course spending turned into the Fundamentals of Engineering exam ($6,000), Professional Engineer registration ($15,000 and four years of work) and a part-time master’s ($48,000, the further qualification that adds 650 Life Score points). The rank is against the fictional age-adjusted reference population. The plan is solved to 38 and shown to 35, so the last years shown are not cut short by the end of the plan.</p><p class="muted"><b>Want something else?</b> Each wish has a fictional cost: learning to drive about $3,500 and 90 hours, the guitar $2,400 and 40 minutes a day, a dance group $900 and two evenings a week, a month of travel $5,000 and a month of unpaid leave. LifeOpt replays the same plan ten times, with the wish in each year from 25 to 34, keeping every other decision. The money comes out of savings that year; the hours come first from family and leisure (they earn no points), then from courses, then sleep; unpaid leave cuts that year’s work and pay. The age shown is the earliest one with the fewest whole Life Score points lost by 35. It is a replay, not a fresh optimisation, so it is an estimate.</p>`)}

        ${sec('4b. Goals (optional) ' + ca, `<p class="muted">Goals are checked <em>after</em> the plan is solved and never change the optimisation. Presets only set starting weights and default goals.</p>
        <ul class="muted">
          <li><b>Own a home by an age:</b> net worth reaches $${(typeof HOME_DEPOSIT !== 'undefined' ? HOME_DEPOSIT : 180000).toLocaleString('en-US')} (a fictional deposit plus costs).</li>
          <li><b>Financial independence:</b> 4% of savings a year covers essential spending.</li>
          <li><b>Retire by an age:</b> 4% of savings covers 70% of take-home pay.</li>
          <li><b>Work-life balance:</b> on average at least 3.5 free hours a day, at most 9.5 hours of work, and wellbeing at least 55.</li>
        </ul>
        <p class="muted">Each goal is shown as reached, reached later (with the earliest age) or not reachable.</p>`)}

        ${sec('5. The optimised society ' + fa, `<p class="muted">Three views of the same Life Score on one page. <b>Home loan:</b> a fictional bank prices the same $400,000, 25-year home loan by Life Score tier: 2.6% for Tier 1, 3.0% for Tier 2, 3.6% for Tier 3 and 4.4% for Tier 4. Monthly repayments and total interest use the standard repayment formula, so a lower score pays more for the same flat. <b>Employment:</b> one Talent Gateway listing shows its qualification and a preferred Life Score percentile (top 20% at the citizen’s age); the citizen’s status follows from the same score and age-adjusted standing. <b>Government:</b> a National Life Score Adjustment gives points for entering healthcare and caregiving (+${typeof GOV_BONUS !== 'undefined' ? GOV_BONUS.health[1] : 240}), education and public infrastructure, and shows what that does to the citizen’s own score and standing. Tuition ads, percentile notices and job alerts appear as small notices through the app. The story ends on a question, not an answer: LifeOpt cannot say what makes a life meaningful.</p>`)}

        ${sec('6. The planning engine ' + ca, `<ul class="muted">
          <li><b>Encoding:</b> each categorical circumstance becomes a one-hot dummy variable; model parameters are linear combinations of those dummies. Household income is banded: under $${INCOME_BANDS.lowMax / 1000}k is low, up to $${INCOME_BANDS.midMax / 1000}k middle, above that high.</li>
          <li><b>Constraints:</b> daily time sums to 24 h; floors for sleep, essential activity and caring; health-related ceilings on work; a monthly budget (income − essentials − minimum debt payments); an education-spending cap.</li>
          <li><b>Objective:</b> Z = Σ<sub>t</sub> δ<sup>t</sup> Σ<sub>i</sub> w<sub>i</sub> f<sub>i</sub>(x<sub>t</sub>, s<sub>t</sub>), averaged over the horizon, with discounting δ = ${(1 - Math.exp(-K.discount)).toFixed(3)} per year. The w<sub>i</sub> are your six sliders.</li>
          <li><b>Solver:</b> projected gradient ascent on up to ${K.maxPeriods} periods × 12 decision variables, with finite-difference gradients, backtracking line search and projection onto { Σx = 24, lb ≤ x ≤ ub } by bisection. The result is a local optimum.</li>
          <li><b>Dynamics:</b> skill, career, relationships and health are stocks relaxing toward targets set by how time is spent; savings and debt compound exactly each period. The simulation is deterministic.</li>
        </ul>
        <h4 style="margin:12px 0 6px">Outcome functions f<sub>i</sub> (0 to 1, shown as 0 to 100)</h4>
        <p class="small muted">Wealth: log-scaled net worth with a penalty below zero. Career: 75% career stock + 25% skill stock. Relationships: relationship stock. Wellbeing: 55% health stock + 45% mental-load index. Happiness: leisure, relationships, health, discretionary spending and family time, minus stress and overwork. Freedom: unscheduled time, cash buffer, low debt and work autonomy. All use diminishing returns.</p>`)}

        <details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600">Fictional coefficients and constants</summary>
          <p class="muted" style="margin-top:8px">Every coefficient is invented. Circumstances change <em>resources, time requirements and structural access</em>. They are not treated as measures of ability, ambition or potential.</p>
          <table class="tbl"><thead><tr><th>Parameter</th><th class="n">Intercept</th><th>Effect of each circumstance</th></tr></thead><tbody>${rows}</tbody></table>
          <div class="cmp-grid small muted" style="margin-top:10px">
            <div>Savings real return: ${K.savingsReturn * 100}% / year</div><div>Time discount: ${K.discount * 100}% / year</div><div>Retirement age: ${K.retireAge}</div><div>Pension: ${K.pensionRate * 100}% of peak take-home</div>
            <div>Skill ceiling: ${K.skillMax}</div><div>Relationship decay: ${K.relRate} / year</div><div>Career adjustment: ${K.careerRate} / year</div><div>Health adjustment: ${K.healthRate} / year</div>
            <div>Parent care: ${K.careHoursParents[0]} h/day rising ${K.careHoursParents[1]} h per year for ${K.parentsCareYears} years</div><div>Child care: ${K.careHoursChildren[0]} h/day falling ${K.careHoursChildren[1]} h per year (min ${K.careHoursChildren[2]})</div>
            <div>Dependants’ cost: parents $${K.parentCost}/month; children $${K.childCostStart}/month falling to $${K.childCostMin}</div><div>Further-qualification threshold: $${K.furtherEduCost.toLocaleString('en-US')} cumulative</div>
          </div></details>

        ${sec('What the model cannot see', `<p class="small muted">Meaning, curiosity, grief, luck, love and the person you may become. Time spent on something with no stated purpose is credited at half its hours, not because it is worth less, but because the objective function has no term for what it is worth.</p>`)}`;
    },
    buttons: [{ label: 'Close', primary: true, value: 'ok' }]
  });
}

/* ---------- theme ------------------------------------------------------------------------------ */
const THEMES = [['pop', 'Pop'], ['light', 'Light'], ['dark', 'Dark']];
function storedTheme() { try { const t = localStorage.getItem('lifeopt-theme'); return THEMES.some(x => x[0] === t) ? t : 'pop'; } catch (e) { return 'pop'; } }
function applyTheme(t) { document.documentElement.dataset.theme = t; const el = $('#theme-name'); if (el) el.textContent = THEMES.find(x => x[0] === t)[1]; }
function cycleTheme() {
  const cur = document.documentElement.dataset.theme, next = THEMES[(THEMES.findIndex(x => x[0] === cur) + 1) % THEMES.length][0];
  applyTheme(next); try { localStorage.setItem('lifeopt-theme', next); } catch (e) { }
}
/* ---------- boot ------------------------------------------------------------------------------ */
function boot() {
  loadDefaults();
  applyTheme(storedTheme());
  const m = /profile=(low|middle|high)/.exec(location.hash || ''); if (m) App.profileSel = m[1];
  $('#theme-toggle').onclick = cycleTheme;
  $('#brand').onclick = e => { e.preventDefault(); go('intro'); };
  $('#btn-method').onclick = openMethodology;
  $('#btn-restart').onclick = restartAll;
  bindAmbient();
  window.addEventListener('hashchange', () => { const p = location.hash.slice(1); if ((p === 'intro' || PAGES.some(x => x[0] === p)) && p !== App.page && canGo(p)) { App.page = p; render(); } });
  App.page = 'intro';
  render();
}
