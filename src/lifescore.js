/* ==========================================================================
   LIFEOPT — the Life Score. One fictional scoring system for the whole life.
   Points are earned for what the system records and values: academic results, qualifications,
   career, financial responsibility, physical wellbeing, skills and contribution to society.
   Time with family, rest, hobbies and enjoyment earn little or nothing. That is intentional.
   Ranking is age-adjusted: a score is only ever compared with people of the same age.
   ========================================================================== */
var LifeScore = (function () {
  'use strict';
  const E = (typeof LifeOptEngine !== 'undefined') ? LifeOptEngine : require('./engine.js');
  const S = (typeof LifeOptSchool !== 'undefined') ? LifeOptSchool : require('./school.js');
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* what the recorded points are made of */
  const CATS = [
    ['record', 'Education and academic record'], ['career', 'Career achievement'], ['skills', 'Skill development'],
    ['finance', 'Financial responsibility'], ['health', 'Physical wellbeing'], ['service', 'Contribution to society']
  ];
  /* fictional weights: points per unit of each stock */
  const W = { career: 34, skills: 260, health: 11, finA: 500, finDebt: 220 };
  /* recorded education points for a citizen who did not grow up in this app */
  const EDU_RECORD = { secondary: 1400, diploma: 2000, undergraduate: 2800, postgraduate: 3600 };
  /* points added when a qualification is completed during the plan */
  const EDU_STEP = { secondary: 700, diploma: 800, undergraduate: 900, postgraduate: 600 };
  const FURTHER_EDU = 650;

  /* ---------- the age-adjusted reference population (fictional) ------------------ */
  function ref18() { const c = S.cohort(), m = c.reduce((a, b) => a + b, 0) / c.length, sd = Math.sqrt(c.reduce((a, b) => a + (b - m) * (b - m), 0) / c.length); return { m, sd }; }
  /* how the typical score grows and spreads with age. Tuned so a life that follows LifeOpt to the letter climbs, but slowly. */
  const GROWTH = 2600, TAU = 12, SPREAD = 1.2, STAU = 12;
  function refAt(age) {
    const r = ref18(), t = Math.max(0, age - 18);
    return { mu: r.m + GROWTH * (1 - Math.exp(-t / TAU)), sd: r.sd * (1 + SPREAD * (1 - Math.exp(-t / STAU))) };
  }
  /* a standard-normal CDF */
  function phi(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  const TIERS = [[10, 'Tier 1', 'Priority standing'], [30, 'Tier 2', 'Preferred standing'], [60, 'Tier 3', 'Standard standing'], [101, 'Tier 4', 'Developing standing']];
  /* where a score sits among people of the same age. top = "Top x%", rank 0–100 from the bottom */
  function standing(score, age) {
    let below;
    if (age <= 12) { const c = S.cohort12(); below = c.filter(v => v < score).length / c.length; }
    else if (age <= 18) { const c = S.cohort(); below = c.filter(v => v < score).length / c.length; }
    else { const r = refAt(age); below = phi((score - r.mu) / r.sd); }
    const top = clamp(Math.round((1 - below) * 100), 1, 99), rank = clamp(Math.round(below * 100), 1, 99);
    const t = TIERS.find(x => top <= x[0]);
    return { top, rank, tier: t[1], label: t[2], text: top > 60 ? 'Bottom ' + clamp(100 - top + 1, 1, 99) + '%' : 'Top ' + top + '%' };
  }
  /* the score that sits at a given "top x%" for this age, used for employer thresholds */
  function scoreAtTop(topPct, age) {
    const r = refAt(age); let lo = -4, hi = 4;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (1 - phi(mid) > topPct / 100) lo = mid; else hi = mid; }
    return Math.round(r.mu + r.sd * (lo + hi) / 2);
  }

  /* ---------- scoring a state --------------------------------------------------- */
  function finance(NW, D) { return W.finA * Math.log(1 + Math.max(0, NW) / 40000) - Math.min(500, W.finDebt * Math.max(0, D) / 10000 * 1); }
  function points(st, extra) {
    extra = extra || {};
    const o = {
      career: W.career * st.C, skills: W.skills * st.H, health: W.health * st.S,
      finance: finance(st.Sv - st.D, st.D), service: extra.service || 0
    };
    return o;
  }
  /* the part of the score that is already on record before the plan starts */
  function recordFor(cfg) { return cfg.record != null ? cfg.record : (EDU_RECORD[cfg.education] || EDU_RECORD.undergraduate); }
  /* Life Score of a citizen today */
  function now(cfg, st0) {
    const p = points(st0), rec = recordFor(cfg), parts = { record: rec };
    let total = rec; Object.keys(p).forEach(k => { parts[k] = Math.round(p[k]); total += p[k]; });
    return { total: Math.round(total), parts };
  }
  /* childhood: the score after the school years becomes the record that adult life starts from */
  function carryRecord(ls18, cfg, st0) { const p = points(st0); return Math.round(ls18 - Object.keys(p).reduce((a, k) => a + p[k], 0)); }
  /* Life Score along a plan: [ages, scores] */
  function curve(cfg, st0, recs, opts) {
    opts = opts || {};
    const rec0 = recordFor(cfg), ages = [recs.length ? recs[0].age : cfg.age], out = [now(cfg, st0).total];
    let stepped = false, further = false;
    recs.forEach(r => {
      if (!stepped && r.stage !== 'student' && cfg.employment === 'student') { stepped = true; }
      if (!further && r.stocks.cumEdu >= E.K.furtherEduCost) further = true;
      const p = points(r.stocks), svc = (opts.service ? opts.service(r) : 0);
      const total = rec0 + (stepped ? EDU_STEP[cfg.education] || 0 : 0) + (further ? FURTHER_EDU : 0) + p.career + p.skills + p.health + p.finance + svc;
      ages.push(r.ageEnd); out.push(Math.round(total));
    });
    return { ages, ls: out };
  }
  const at = (curveObj, age) => { const a = curveObj.ages; let i = 0; while (i < a.length - 1 && a[i + 1] <= age) i++; return curveObj.ls[Math.min(i + (age >= a[a.length - 1] ? 0 : 0), curveObj.ls.length - 1)]; };
  /* what unlocks at each standing (percent from the top) */
  const OPPORTUNITIES = [
    { id: 'skills', top: 100, label: 'Skills credit for approved courses', who: 'All citizens' },
    { id: 'employer', top: 35, label: 'Shortlisting by employers who set a preferred range', who: 'Top 35% of your age group' },
    { id: 'housing', top: 20, label: 'Priority housing grant', who: 'Top 20% of your age group' },
    { id: 'fast', top: 10, label: 'Fast-track admissions and leadership programmes', who: 'Top 10% of your age group' },
    { id: 'plus', top: 5, label: 'LifeOpt Plus at no cost', who: 'Top 5% of your age group' }
  ];
  /* at 18 the doors are about university, not jobs or housing. Same thresholds as for adults. */
  const OPPORTUNITIES_18 = [
    { id: 'loan', top: 100, label: 'Tuition fee loan for a local university or polytechnic', who: 'All citizens' },
    { id: 'interview', top: 35, label: 'Interview shortlisting for competitive university courses', who: 'Top 35% of your age group' },
    { id: 'bursary', top: 20, label: 'Life Score bursary for university fees', who: 'Top 20% of your age group' },
    { id: 'early', top: 10, label: 'Early offers for medicine, law and other competitive courses', who: 'Top 10% of your age group' },
    { id: 'scholar', top: 5, label: 'Overseas university scholarship, with a bond', who: 'Top 5% of your age group' }
  ];
  const opportunities = (top, age) => (age != null && age <= 18 ? OPPORTUNITIES_18 : OPPORTUNITIES).map(o => Object.assign({ open: top <= o.top }, o));

  /* ---------- objective achievement: separate from the Life Score ----------------- */
  /* how well a plan serves what the person asked for, 0 to 100, under their own weights */
  function objectiveScore(ctx, plan) { const w = ctx.w, o = plan.summary.outAvg; return Math.round(w.reduce((a, x, i) => a + x * o[i], 0) * 1000) / 10; }

  return { CATS, W, ref18, EDU_RECORD, EDU_STEP, FURTHER_EDU, refAt, standing, scoreAtTop, points, now, carryRecord, curve, at, opportunities, OPPORTUNITIES, OPPORTUNITIES_18, objectiveScore, TIERS, finance, recordFor };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = LifeScore;
