/* ==========================================================================
   LIFEOPT — optimisation engine
   --------------------------------------------------------------------------
   Everything in this file is real computation:
     • one-hot (dummy-variable) encoding of the categorical circumstances
     • a dynamic life model with stock variables (skill, career, relationships,
       health, savings, debt) and diminishing returns
     • a constrained numerical optimiser (projected gradient ascent with
       backtracking line search, projection onto bounded simplices)
   The COEFFICIENTS are fictional. The MATHEMATICS is not.
   ========================================================================== */
var LifeOptEngine = (function () {
  'use strict';

  /* ---------- categorical encoding ---------------------------------------- */
  const CATS = {
    background: ['low', 'middle', 'high'],
    education: ['secondary', 'diploma', 'undergraduate', 'postgraduate'],
    employment: ['student', 'employed', 'unemployed', 'selfemployed'],
    family: ['none', 'parents', 'children', 'both'],
    health: ['none', 'moderate', 'significant'],
    support: ['limited', 'moderate', 'strong'],
    living: ['low', 'moderate', 'high']
  };
  const REF = { background: 'middle', education: 'secondary', employment: 'employed', family: 'none', health: 'none', support: 'moderate', living: 'moderate' };

  function dummies(cfg) {
    const d = {};
    for (const k in CATS) for (const v of CATS[k]) if (v !== REF[k]) d[k + '_' + v] = cfg[k] === v ? 1 : 0;
    return d;
  }

  /* ---------- fictional coefficients (linear in the dummies) -------------- */
  const BETA = {
    access:      { _label: 'Structural opportunity access (multiplier)', intercept: 1.0, background_low: -0.06, background_high: 0.05, support_limited: -0.03, support_strong: 0.03 },
    borrowRate:  { _label: 'Annual borrowing cost', intercept: 0.055, background_low: 0.02, background_high: -0.012, support_limited: 0.005 },
    sleepMin:    { _label: 'Minimum sleep (h/day)', intercept: 6.0, health_moderate: 0.5, health_significant: 1.0 },
    essHours:    { _label: 'Essential daily activities (h/day)', intercept: 2.5, health_moderate: 0.25, health_significant: 0.75 },
    exerciseMax: { _label: 'Exercise ceiling (h/day)', intercept: 2.5, health_moderate: -0.75, health_significant: -1.5 },
    workMax:     { _label: 'Work/study ceiling (h/day)', intercept: 12, health_moderate: -2, health_significant: -4 },
    healthCap:   { _label: 'Health stock ceiling (0–100)', intercept: 96, health_moderate: -16, health_significant: -32 },
    careMult:    { _label: 'Caregiving time multiplier', intercept: 1.0, support_strong: -0.2, support_limited: 0.2 },
    relBase:     { _label: 'Baseline relationship level without effort', intercept: 14, support_strong: 10, support_limited: -8 },
    rel0:        { _label: 'Starting relationship stock (0–100)', intercept: 52, support_strong: 18, support_limited: -20 },
    tier:        { _label: 'Cost-of-living multiplier', intercept: 1.0, living_low: -0.06, living_high: 0.12 },
    skill0:      { _label: 'Starting skill stock', intercept: 1.0, education_diploma: 0.35, education_undergraduate: 0.8, education_postgraduate: 1.3 },
    gradBase:    { _label: 'Typical take-home pay after qualification ($/month)', intercept: 2300, education_diploma: 500, education_undergraduate: 1400, education_postgraduate: 2300 },
    workMin:     { _label: 'Committed work/study (h/day)', intercept: 8, employment_student: -3, employment_unemployed: -6, employment_selfemployed: -2 },
    autonomy:    { _label: 'Baseline autonomy of work arrangement (0–1)', intercept: 0.5, employment_student: 0.1, employment_unemployed: -0.2, employment_selfemployed: 0.5 },
    seekYears:   { _label: 'Expected job-search duration (years)', intercept: 1.0, support_strong: -0.3, support_limited: 0.4 }
  };
  function lin(name, d) {
    const b = BETA[name]; let v = b.intercept;
    for (const k in b) if (k !== 'intercept' && k !== '_label') v += b[k] * (d[k] || 0);
    return v;
  }

  /* ---------- fixed fictional constants ----------------------------------- */
  const K = {
    maxPeriods: 16, retireAge: 65, discount: 0.01, savingsReturn: 0.025,
    skillMax: 4.0, skillDecay: 0.012, careerRate: 0.12, relRate: 0.30, healthRate: 0.22,
    gradYears: { secondary: 2, diploma: 1.5, undergraduate: 1.5, postgraduate: 2 },
    pensionRate: 0.42, tax: null,
    parentsCareYears: 22, parentCost: 250, childCostStart: 600, childCostDecay: 28, childCostMin: 150,
    furtherEduCost: 48000, careHoursParents: [1.0, 0.07], careHoursChildren: [2.6, 0.17, 0.4]
  };

  const OBJ = ['wealth', 'career', 'relationships', 'wellbeing', 'happiness', 'freedom'];
  const OBJ_LABEL = { wealth: 'Financial wealth', career: 'Career & achievement', relationships: 'Relationships', wellbeing: 'Physical & mental wellbeing', happiness: 'Happiness & enjoyment', freedom: 'Personal freedom' };
  const ACT = ['sleep', 'work', 'skills', 'exercise', 'family', 'leisure', 'essential', 'care'];
  const ACT_LABEL = { sleep: 'Sleep', work: 'Work / study', skills: 'Skills development', exercise: 'Exercise', family: 'Family & relationships', leisure: 'Leisure & hobbies', essential: 'Essential daily activities', care: 'Caregiving' };
  const FIN = ['discretionary', 'savings', 'debt', 'education'];
  const FIN_LABEL = { essential: 'Essential expenditure', discretionary: 'Discretionary expenditure', savings: 'Savings', debt: 'Debt repayment', education: 'Education & skills investment' };

  const PRESETS = {
    career:        { label: 'Career-focused',       w: [55, 95, 30, 40, 30, 35] },
    wealth:        { label: 'Wealth-focused',       w: [100, 55, 25, 30, 30, 45] },
    relationships: { label: 'Relationship-focused', w: [25, 30, 100, 55, 60, 40] },
    wellbeing:     { label: 'Wellbeing-focused',    w: [25, 25, 55, 100, 65, 50] },
    balanced:      { label: 'Balanced life',        w: [50, 50, 50, 50, 50, 50] }
  };

  /* ---------- small helpers ----------------------------------------------- */
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const sat = (x, tau) => 1 - Math.exp(-Math.max(0, x) / tau);

  function normaliseWeights(raw) {
    const arr = OBJ.map(k => Math.max(0, +raw[k] || 0));
    const s = arr.reduce((a, b) => a + b, 0);
    return s <= 0 ? arr.map(() => 1 / 6) : arr.map(v => v / s);
  }
  function weightsToObj(arr) { const o = {}; OBJ.forEach((k, i) => o[k] = arr[i]); return o; }

  /* ---------- context ------------------------------------------------------ */
  function makeContext(cfg) {
    const d = dummies(cfg);
    const age0 = cfg.age, target = cfg.target;
    const ctx = {
      cfg, d, age0, target, horizon: target - age0,
      w: normaliseWeights(cfg.weights),
      access: lin('access', d), rd: lin('borrowRate', d), rs: K.savingsReturn,
      sleepMin: lin('sleepMin', d), essHours: lin('essHours', d), exerciseMax: lin('exerciseMax', d),
      workMax: lin('workMax', d), healthCap: lin('healthCap', d), careMult: lin('careMult', d),
      relBase: lin('relBase', d), rel0: lin('rel0', d), tier: lin('tier', d),
      H0: lin('skill0', d), gradBase: lin('gradBase', d), workMin: lin('workMin', d), autonomy: lin('autonomy', d),
      seekYears: lin('seekYears', d),
      income0: cfg.income, essOwn: cfg.essential,
      parentsActive: (cfg.family === 'parents' || cfg.family === 'both') ? 1 : 0,
      childrenActive: (cfg.family === 'children' || cfg.family === 'both') ? 1 : 0,
      gradYears: K.gradYears[cfg.education], selfEmp: cfg.employment === 'selfemployed'
    };
    const eduC = { secondary: 0, diploma: 3, undergraduate: 6, postgraduate: 10 }[cfg.education];
    ctx.C0 = (cfg.employment === 'student' ? 10 : cfg.employment === 'unemployed' ? 12 : 32 + Math.min(25, 0.6 * Math.max(0, age0 - 22))) + eduC + (cfg.c0Bonus || 0);
    ctx.P0 = cfg.employment === 'student' ? ctx.gradBase : cfg.employment === 'unemployed' ? Math.max(cfg.income, 0.85 * ctx.gradBase) : cfg.income;
    return ctx;
  }
  function withWeights(ctx, rawObjOrArr) {
    const raw = Array.isArray(rawObjOrArr) ? weightsToObj(rawObjOrArr) : rawObjOrArr;
    const c = Object.assign({}, ctx); c.w = normaliseWeights(raw);
    c.cfg = Object.assign({}, ctx.cfg, { weights: Object.assign({}, raw) });
    return c;
  }

  function defaultMods() {
    return { incomeMult: 1, essExtra: [], careExtra: [], leisureFloor: 0.25, familyFloor: 0, exFloor: 0,
      rBonus: 0, sPenalty: 0, hBonus: 0, fBonus: 0, cBonus: 0, hobby: 0, workCap: null, notes: [] };
  }
  function initialState(ctx) {
    const age = ctx.age0, cfg = ctx.cfg;
    const retired = age >= K.retireAge;
    return {
      Sv: cfg.savings, D: cfg.debt, H: ctx.H0, C: ctx.C0, R: ctx.rel0,
      S: clamp(ctx.healthCap - 12 - 0.38 * Math.max(0, age - 42), 5, 100),
      cumEdu: 0, peakNet: retired ? ctx.income0 / K.pensionRate : ctx.P0, mods: defaultMods()
    };
  }
  function cloneState(st) {
    const c = Object.assign({}, st);
    const m = st.mods;
    c.mods = Object.assign({}, m, { essExtra: m.essExtra.slice(), careExtra: m.careExtra.slice(), notes: m.notes.slice() });
    return c;
  }

  function stageAt(ctx, age) {
    if (age >= K.retireAge) return 'retired';
    const e = ctx.cfg.employment;
    if (e === 'student') return age < ctx.age0 + ctx.gradYears ? 'student' : 'working';
    if (e === 'unemployed') return age < ctx.age0 + ctx.seekYears ? 'seeking' : 'working';
    return 'working';
  }

  /* ---------- time-varying obligations ------------------------------------ */
  function careReq(ctx, st, age) {
    const yrs = Math.max(0, age - ctx.age0);
    let h = 0;
    if (ctx.parentsActive && yrs < K.parentsCareYears) h += K.careHoursParents[0] + K.careHoursParents[1] * yrs;
    if (ctx.childrenActive) h += Math.max(K.careHoursChildren[2], K.careHoursChildren[0] - K.careHoursChildren[1] * yrs);
    h *= ctx.careMult;
    for (const e of st.mods.careExtra) if (age < e.until) h += e.hours;
    return Math.max(0, h);
  }
  function depCost(ctx, st, age) {
    const yrs = Math.max(0, age - ctx.age0);
    let c = 0;
    if (ctx.parentsActive && yrs < K.parentsCareYears) c += K.parentCost;
    if (ctx.childrenActive) c += Math.max(K.childCostMin, K.childCostStart - K.childCostDecay * yrs);
    for (const e of st.mods.essExtra) if (age < e.until) c += e.monthly;
    return c;
  }
  function essentialMonthly(ctx, st, age) { return ctx.essOwn * ctx.tier + depCost(ctx, st, age); }

  /* ---------- bounds ------------------------------------------------------- */
  // Layout of one period block: [sleep,work,skills,exercise,family,leisure,essential,care | discretionary,savings,debt,education]
  const NB = 12;
  function bounds(ctx, st, age) {
    const stage = stageAt(ctx, age), m = st.mods;
    const lb = new Float64Array(NB), ub = new Float64Array(NB);
    const notes = [];
    let wLb, wUb;
    if (stage === 'student') { wLb = ctx.workMin; wUb = Math.min(ctx.workMax, 11); }
    else if (stage === 'seeking') { wLb = 2; wUb = Math.min(ctx.workMax, 8); }
    else if (stage === 'retired') { wLb = 0; wUb = 3; }
    else { wLb = ctx.cfg.employment === 'student' || ctx.cfg.employment === 'unemployed' ? 6 : Math.max(3, ctx.workMin - 2); wUb = ctx.workMax; }
    if (m.workCap != null) wUb = Math.min(wUb, Math.max(wLb, m.workCap));
    const care = careReq(ctx, st, age);
    const lbs = [ctx.sleepMin, wLb, 0, m.exFloor, m.familyFloor, m.leisureFloor + m.hobby, ctx.essHours, care];
    const sumOther = () => lbs.reduce((a, b) => a + b, 0);
    if (sumOther() > 23.5) {   // infeasible → relax work commitment first
      const over = sumOther() - 23.5;
      const cut = Math.min(lbs[1], over); lbs[1] -= cut;
      notes.push('Work commitment reduced by ' + cut.toFixed(1) + ' h/day to remain feasible alongside caregiving and rest.');
      wLb = lbs[1];
    }
    const ubs = [9.5, Math.max(wUb, lbs[1]), 4, Math.max(ctx.exerciseMax, lbs[3]), 6, 9, ctx.essHours + 0.5, care];
    for (let i = 0; i < 8; i++) { lb[i] = lbs[i]; ub[i] = Math.max(ubs[i], lbs[i]); }
    // finance fractions (share of monthly surplus)
    lb[8] = 0; ub[8] = 1; lb[9] = 0; ub[9] = 1; lb[10] = 0; ub[10] = 1; lb[11] = 0; ub[11] = stage === 'retired' ? 0 : 0.45;
    return { lb, ub, stage, notes, care };
  }

  /* projection of y[o..o+n) onto { sum = target, lb <= x <= ub } by bisection on the shift */
  function project(X, o, n, lb, lo, ub, target) {
    let a = -1e3, b = 1e3;
    for (let it = 0; it < 60; it++) {
      const lam = 0.5 * (a + b); let s = 0;
      for (let i = 0; i < n; i++) { const v = X[o + i] - lam; s += v < lb[lo + i] ? lb[lo + i] : v > ub[lo + i] ? ub[lo + i] : v; }
      if (s > target) a = lam; else b = lam;
    }
    const lam = 0.5 * (a + b);
    for (let i = 0; i < n; i++) { const v = X[o + i] - lam; X[o + i] = v < lb[lo + i] ? lb[lo + i] : v > ub[lo + i] ? ub[lo + i] : v; }
  }
  function projectBlock(X, o, bnd) {
    project(X, o, 8, bnd.lb, 0, bnd.ub, 24);
    project(X, o + 8, 4, bnd.lb, 8, bnd.ub, 1);
  }

  /* ---------- one period of the life model -------------------------------- */
  function softWealth(nw) {
    return nw >= 0 ? Math.min(1.15, Math.log1p(nw / 50000) / Math.log1p(60))
                   : -0.25 * clamp(-nw / 100000, 0, 1.5);
  }
  // st2 and out are scratch targets. det (optional) receives reporting detail.
  function stepPeriod(ctx, st, X, o, age, dt, st2, out, det) {
    const m = st.mods;
    const sleep = X[o], work = X[o + 1], skills = X[o + 2], ex = X[o + 3], fam = X[o + 4], leis = X[o + 5], care = X[o + 7];
    const fDisc = X[o + 8], fSav = X[o + 9], fDebt = X[o + 10], fEdu = X[o + 11];
    const stage = stageAt(ctx, age);

    // ---- income and costs (monthly, take-home) ----
    let net;
    if (stage === 'student' || stage === 'seeking') net = ctx.income0;
    else if (stage === 'retired') net = K.pensionRate * st.peakNet + (work > 0 ? 0.55 * st.peakNet * work / 8 : 0);
    else {
      const growth = Math.max(0.6, 1 + 0.55 * (st.C - ctx.C0) / 100) * Math.pow(st.H / ctx.H0, 0.4);
      net = ctx.P0 * growth * Math.pow(Math.max(work, 1) / 8, ctx.selfEmp ? 1.0 : 0.8) * (ctx.selfEmp ? 0.95 : 1);
    }
    net *= m.incomeMult;
    const ess = essentialMonthly(ctx, st, age);
    const minDebt = st.D > 0 ? Math.min(st.D, Math.max(40, 0.012 * st.D)) : 0;
    const surplusRaw = net - ess - minDebt;
    const surplus = surplusRaw > 0 ? surplusRaw : 0;
    const eduCap = 0.15 + 0.30 * sat(Math.max(st.Sv, 0), 15000);
    const fEduEff = fEdu < eduCap ? fEdu : eduCap;
    const disc = fDisc * surplus;
    const sav = (fSav + (fEdu - fEduEff)) * surplus;
    const extraDebt = fDebt * surplus;
    const eduSpend = fEduEff * surplus;
    const svFlow = sav + (surplusRaw < 0 ? surplusRaw : 0);

    // ---- stocks: savings & debt (closed-form compounding) ----
    const rS = st.Sv >= 0 ? ctx.rs : ctx.rd;
    const gS = Math.pow(1 + rS, dt), annS = (gS - 1) / Math.log(1 + rS);
    let Sv2 = st.Sv * gS + 12 * svFlow * annS;
    const gD = Math.pow(1 + ctx.rd, dt), annD = (gD - 1) / Math.log(1 + ctx.rd);
    let D2 = st.D * gD - 12 * (minDebt + extraDebt) * annD;
    if (D2 < 0) { Sv2 += -D2; D2 = 0; }

    // sleep adequacy (needed early: tired people learn and perform less)
    const sleepAdq0 = 1 - Math.pow(clamp(8 - sleep, 0, 4) / 4, 1.2);
    const prod = 0.75 + 0.25 * sleepAdq0;
    // ---- skill (linear ODE, closed form) ----
    const eff = ctx.access;
    const gH = (0.11 * sat(skills, 1.0) * eff + 0.025 * sat(work, 6) * (stage === 'student' ? 1.8 : 1) + 0.10 * sat(eduSpend, 700) * eff) * prod;
    const kH = gH / K.skillMax + K.skillDecay, Hs = gH / kH;
    const H2 = Hs + (st.H - Hs) * Math.exp(-kH * dt);

    // ---- career ----
    const drive = sat((work + 0.6 * skills) * prod, 7.5);
    let Cs = 112 * drive * (0.45 + 0.55 * clamp((st.H - 0.9) / 2.2, 0, 1)) * Math.min(1.05, ctx.access);
    if (stage === 'retired') Cs *= 0.35;
    Cs = clamp(Cs + m.cBonus, 0, 100);
    const C2 = Cs + (st.C - Cs) * Math.exp(-K.careerRate * dt);

    // ---- relationships ----
    const effFam = fam + 0.55 * care + 0.25 * leis;
    const Rs = clamp(ctx.relBase + (96 - ctx.relBase) * sat(effFam, 2.6) + m.rBonus, 0, 100);
    const R2 = Rs + (st.R - Rs) * Math.exp(-K.relRate * dt);

    // ---- health ----
    const overwork = clamp((work - 9) / 3, 0, 1.2);
    const sleepAdq = 1 - Math.pow(clamp(8 - sleep, 0, 4) / 4, 1.2);
    const ageDec = 0.38 * Math.max(0, age + dt / 2 - 42);
    const Ss = clamp(ctx.healthCap * (0.30 + 0.70 * (0.5 * sat(ex, 1.0) + 0.5 * sleepAdq)) - 18 * overwork - ageDec - m.sPenalty, 0, 100);
    const S2 = Ss + (st.S - Ss) * Math.exp(-K.healthRate * dt);

    // ---- outcomes (0..1) ----  (hobby hours are only partly credited: the model cannot see their value)
    computeOut(ctx, m, Sv2, D2, H2, C2, R2, S2, sleepAdq, overwork, ex, fam, Math.max(0, leis - 0.5 * m.hobby), disc, ess, net, surplusRaw, out);

    st2.Sv = Sv2; st2.D = D2; st2.H = H2; st2.C = C2; st2.R = R2; st2.S = S2;
    st2.cumEdu = st.cumEdu + 12 * eduSpend * dt;
    st2.peakNet = stage === 'working' && net > st.peakNet ? net : st.peakNet;
    st2.mods = m;
    if (det) {
      det.net = net; det.ess = ess; det.minDebt = minDebt; det.surplusRaw = surplusRaw; det.stage = stage;
      det.disc = disc; det.sav = sav; det.debt = minDebt + extraDebt; det.edu = eduSpend; det.eduCap = eduCap;
      det.eduClamped = fEdu > eduCap + 1e-6; det.care = care; det.overwork = overwork; det.sleepAdq = sleepAdq;
      det.stress = clamp(1 - Math.max(0, Sv2) / (ess + 1) / 4, 0, 1) * 0.6 + (surplusRaw < 0 ? 0.4 : 0);
    }
  }
  function computeOut(ctx, m, Sv, D, H, C, R, S, sleepAdq, overwork, ex, fam, leis, disc, ess, net, surplusRaw, out) {
    const nw = Sv - D;
    const bufferM = Math.max(0, Sv) / (ess + 1);
    const stress = clamp(1 - bufferM / 4, 0, 1) * 0.6 + (surplusRaw < 0 ? 0.4 : 0);
    out[0] = softWealth(nw);
    out[1] = 0.75 * C / 100 + 0.25 * clamp((H - 0.9) / 2.4, 0, 1);
    out[2] = R / 100;
    const mental = clamp(0.35 * sleepAdq + 0.25 * sat(ex, 0.8) + 0.25 * sat(leis, 1.5) + 0.15 * (1 - stress) - 0.4 * overwork, 0, 1);
    out[3] = 0.55 * S / 100 + 0.45 * mental;
    out[4] = clamp(0.34 * sat(leis, 2.2) + 0.22 * R / 100 + 0.14 * S / 100 + 0.16 * sat(disc, 900) + 0.14 * sat(fam, 1.5) - 0.25 * stress - 0.3 * overwork + m.hBonus, 0, 1);
    out[5] = clamp(0.35 * sat(leis + 0.5 * fam, 5.0) + 0.35 * sat(bufferM, 24) + 0.2 * (1 - clamp(D / (24 * Math.max(net, 300)), 0, 1)) + 0.1 * ctx.autonomy + m.fBonus, 0, 1);
  }

  /* ---------- grid / rollout ---------------------------------------------- */
  function makeGrid(age0, target) {
    const H = Math.max(1, target - age0);
    const T = Math.min(K.maxPeriods, Math.max(1, Math.ceil(H)));
    const dt = H / T, ages = [];
    for (let p = 0; p <= T; p++) ages.push(age0 + p * dt);
    return { T, dt, ages, age0, target };
  }

  const SC = { a: null, b: null, out: new Float64Array(6) };
  function scratchState(ctx) {
    const s = { Sv: 0, D: 0, H: 0, C: 0, R: 0, S: 0, cumEdu: 0, peakNet: 0, mods: null };
    return s;
  }
  function copyInto(dst, src) { dst.Sv = src.Sv; dst.D = src.D; dst.H = src.H; dst.C = src.C; dst.R = src.R; dst.S = src.S; dst.cumEdu = src.cumEdu; dst.peakNet = src.peakNet; dst.mods = src.mods; }

  // discounted weighted objective contribution of the tail p0..n-1, starting from st
  function tailZ(ctx, grid, k, st, X, p0, n, scr) {
    let a = scr.a, b = scr.b, z = 0;
    copyInto(a, st);
    const w = ctx.w, out = scr.out;
    for (let p = p0; p < n; p++) {
      const age = grid.ages[k + p];
      stepPeriod(ctx, a, X, p * NB, age, grid.dt, b, out, null);
      const disc = Math.exp(-K.discount * (age - grid.ages[k]));
      z += disc * grid.dt * (w[0] * out[0] + w[1] * out[1] + w[2] * out[2] + w[3] * out[3] + w[4] * out[4] + w[5] * out[5]);
      const t = a; a = b; b = t;
    }
    return z;
  }
  function normaliser(grid, k) {
    let s = 0; for (let p = k; p < grid.T; p++) s += Math.exp(-K.discount * (grid.ages[p] - grid.ages[k])) * grid.dt; return s;
  }

  /* ---------- the optimiser ------------------------------------------------ */
  function optimise(ctx, st0, grid, k, opts) {
    opts = opts || {};
    const n = grid.T - k, len = n * NB;
    const bnds = [];
    // bounds depend on mods only (not on evolving stocks), so they can be fixed up-front
    for (let p = 0; p < n; p++) bnds.push(bounds(ctx, st0, grid.ages[k + p]));
    const X = new Float64Array(len);
    const guessT = [7.5, 8.5, 1.0, 0.7, 1.2, 1.5, 2.5, 0], guessF = [0.3, 0.4, 0.2, 0.1];
    for (let p = 0; p < n; p++) {
      const o = p * NB;
      if (opts.x0 && opts.x0.length >= (p + 1) * NB) for (let i = 0; i < NB; i++) X[o + i] = opts.x0[o + i];
      else { for (let i = 0; i < 8; i++) X[o + i] = guessT[i]; for (let i = 0; i < 4; i++) X[o + 8 + i] = guessF[i]; }
      projectBlock(X, o, bnds[p]);
    }
    const scr = { a: scratchState(ctx), b: scratchState(ctx), out: new Float64Array(6) };
    const scrG = { a: scratchState(ctx), b: scratchState(ctx), out: new Float64Array(6) };
    const norm = normaliser(grid, k);
    const maxIter = opts.maxIter || 140;
    const free = [];
    for (let p = 0; p < n; p++) for (let i = 0; i < NB; i++) if (bnds[p].ub[i] - bnds[p].lb[i] > 1e-9) free.push([p, i]);

    // states at the start of each period for prefix reuse in the gradient
    const pre = []; for (let p = 0; p <= n; p++) pre.push(scratchState(ctx));
    const tmp = scratchState(ctx), outv = new Float64Array(6);
    function prefixStates(Xv) {
      copyInto(pre[0], st0);
      let z = 0; const w = ctx.w;
      for (let p = 0; p < n; p++) {
        const age = grid.ages[k + p];
        stepPeriod(ctx, pre[p], Xv, p * NB, age, grid.dt, pre[p + 1], outv, null);
        z += Math.exp(-K.discount * (age - grid.ages[k])) * grid.dt * (w[0] * outv[0] + w[1] * outv[1] + w[2] * outv[2] + w[3] * outv[3] + w[4] * outv[4] + w[5] * outv[5]);
      }
      return z / norm;
    }
    let Z = prefixStates(X);
    const trace = [Z];
    let alpha = 0.8, stall = 0, it = 0;
    const G = new Float64Array(len), Xn = new Float64Array(len);
    for (it = 0; it < maxIter; it++) {
      // gradient by forward differences (tail only)
      const base = new Float64Array(n + 1);   // base tail Z from p
      for (let p = 0; p < n; p++) base[p] = tailZ(ctx, grid, k, pre[p], X, p, n, scrG);
      G.fill(0);
      for (let f = 0; f < free.length; f++) {
        const p = free[f][0], i = free[f][1], idx = p * NB + i;
        const eps = i < 8 ? 0.02 : 0.01, old = X[idx];
        X[idx] = old + eps;
        const z1 = tailZ(ctx, grid, k, pre[p], X, p, n, scrG);
        X[idx] = old;
        G[idx] = (z1 - base[p]) / eps / norm;
      }
      // block-wise gradient projected onto the tangent space of the sum constraint, normalised
      let moved = false, trial = 0;
      while (trial < 14) {
        for (let p = 0; p < n; p++) {
          const o = p * NB;
          for (let part = 0; part < 2; part++) {
            const lo = part ? 8 : 0, m = part ? 4 : 8;
            let mean = 0, mx = 1e-14;
            for (let i = 0; i < m; i++) mean += G[o + lo + i]; mean /= m;
            for (let i = 0; i < m; i++) { const g = G[o + lo + i] - mean; if (Math.abs(g) > mx) mx = Math.abs(g); }
            const sc = (part ? 0.12 : 1.0) * alpha / mx;
            for (let i = 0; i < m; i++) Xn[o + lo + i] = X[o + lo + i] + sc * (G[o + lo + i] - mean);
          }
          projectBlock(Xn, o, bnds[p]);
        }
        const Zn = prefixStatesTry(Xn);
        if (Zn > Z + 1e-10) { Z = Zn; X.set(Xn); moved = true; alpha = Math.min(alpha * 1.35, 3); prefixStates(X); break; }
        alpha *= 0.5; trial++;
      }
      trace.push(Z);
      if (!moved) { stall++; if (stall >= 2 || alpha < 1e-4) break; }
      else if (trace.length > 4 && trace[trace.length - 1] - trace[trace.length - 4] < 1e-7) break;
    }
    function prefixStatesTry(Xv) { return tailZ(ctx, grid, k, st0, Xv, 0, n, scr) / norm; }
    return { X, Z, trace, iterations: it, k, n, bnds, grid };
  }

  /* ---------- trajectories ------------------------------------------------- */
  function rollout(ctx, st0, grid, k, X, nPeriods) {
    const n = nPeriods == null ? grid.T - k : nPeriods;
    const recs = [];
    let st = cloneState(st0);
    for (let p = 0; p < n; p++) {
      const o = p * NB, age = grid.ages[k + p];
      const st2 = scratchState(ctx), out = new Float64Array(6), det = {};
      stepPeriod(ctx, st, X, o, age, grid.dt, st2, out, det);
      recs.push(makeRecord(ctx, grid, k + p, X, o, st, st2, out, det));
      st = st2;
    }
    return { recs, end: st };
  }
  function makeRecord(ctx, grid, idx, X, o, st, st2, out, det) {
    const hours = {}; ACT.forEach((a, i) => hours[a] = X[o + i]);
    const fin = { essential: det.ess, discretionary: det.disc, savings: det.sav, debt: det.debt, education: det.edu, net: det.net, surplus: det.surplusRaw, minDebt: det.minDebt };
    return {
      idx, age: grid.ages[idx], ageEnd: grid.ages[idx] + grid.dt, dt: grid.dt, stage: det.stage,
      hours, fin, eduClamped: det.eduClamped, stress: det.stress,
      stocks: { Sv: st2.Sv, D: st2.D, NW: st2.Sv - st2.D, H: st2.H, C: st2.C, R: st2.R, S: st2.S, cumEdu: st2.cumEdu },
      out: Array.from(out), raw: Array.from(X.slice(o, o + NB))
    };
  }
  // initial-point outcomes (age0) using the first period's decisions
  function startOutcomes(ctx, st, firstRec) {
    const out = new Float64Array(6), h = firstRec.hours;
    const sleepAdq = 1 - Math.pow(clamp(8 - h.sleep, 0, 4) / 4, 1.2);
    const overwork = clamp((h.work - 9) / 3, 0, 1.2);
    computeOut(ctx, st.mods, st.Sv, st.D, st.H, st.C, st.R, st.S, sleepAdq, overwork, h.exercise, h.family, Math.max(0, h.leisure - 0.5 * st.mods.hobby), firstRec.fin.discretionary, firstRec.fin.essential, firstRec.fin.net, firstRec.fin.surplus, out);
    return Array.from(out);
  }
  function curvesFrom(ctx, st0, recs) {
    const ages = [recs.length ? recs[0].age : ctx.age0], nw = [st0.Sv - st0.D];
    const idx = { career: [], relationships: [], wellbeing: [], happiness: [], freedom: [] };
    const s0 = recs.length ? startOutcomes(ctx, st0, recs[0]) : [0, 0, 0, 0, 0, 0];
    const idxFrom = o => [o[1], o[2], o[3], o[4], o[5]].map(v => Math.round(clamp(v, 0, 1) * 1000) / 10);
    const keys = ['career', 'relationships', 'wellbeing', 'happiness', 'freedom'];
    const f0 = idxFrom(s0); keys.forEach((k, i) => idx[k].push(f0[i]));
    const skill = [st0.H], sv = [st0.Sv], debt = [st0.D];
    recs.forEach(r => {
      ages.push(r.ageEnd); nw.push(r.stocks.NW); skill.push(r.stocks.H); sv.push(r.stocks.Sv); debt.push(r.stocks.D);
      const f = idxFrom(r.out); keys.forEach((k, i) => idx[k].push(f[i]));
    });
    return { ages, wealth: nw, indices: idx, skill, savings: sv, debt };
  }

  /* ---------- summaries ---------------------------------------------------- */
  function summarise(recs) {
    const tot = recs.reduce((a, r) => a + r.dt, 0) || 1;
    const hours = {}; ACT.forEach(a => hours[a] = recs.reduce((s, r) => s + r.hours[a] * r.dt, 0) / tot);
    const fin = {}; ['essential', 'discretionary', 'savings', 'debt', 'education', 'net'].forEach(a => fin[a] = recs.reduce((s, r) => s + r.fin[a] * r.dt, 0) / tot);
    const outAvg = OBJ.map((_, i) => recs.reduce((s, r) => s + r.out[i] * r.dt, 0) / tot);
    const last = recs[recs.length - 1];
    return { hours, fin, outAvg, last };
  }
  function objectiveValue(ctx, outAvg) { return OBJ.reduce((s, _, i) => s + ctx.w[i] * outAvg[i], 0); }

  /* ---------- constraint analysis ------------------------------------------ */
  function analyseConstraints(ctx, st0, res) {
    const n = res.n, notes = [];
    const stat = ACT.map(() => ({ lb: 0, ub: 0 }));
    let relaxNotes = new Set(), eduClampPeriods = 0;
    for (let p = 0; p < n; p++) {
      const b = res.bnds[p], o = p * NB;
      b.notes.forEach(x => relaxNotes.add(x));
      for (let i = 0; i < 8; i++) {
        if (b.ub[i] - b.lb[i] < 1e-9) continue;
        if (res.X[o + i] - b.lb[i] < 0.03) stat[i].lb++;
        if (b.ub[i] - res.X[o + i] < 0.03) stat[i].ub++;
      }
    }
    return { stat, n, relaxNotes: Array.from(relaxNotes), bnds: res.bnds };
  }

  /* ---------- milestones --------------------------------------------------- */
  function interp(a0, v0, a1, v1, target) { if (v1 === v0) return a1; return a0 + (a1 - a0) * clamp((target - v0) / (v1 - v0), 0, 1); }
  function detectMilestones(ctx, st0, recs, opts) {
    opts = opts || {};
    const ms = [], cfg = ctx.cfg;
    if (!recs.length) return ms;
    let prev = { age: recs[0].age, ...recs[0].stocks, Sv: st0.Sv, D: st0.D, NW: st0.Sv - st0.D, H: st0.H, C: st0.C, R: st0.R, S: st0.S, cumEdu: st0.cumEdu || 0 };
    const crossed = new Set();
    const add = (age, key, title, detail, type) => { if (crossed.has(key)) return; crossed.add(key); ms.push({ age, key, title, detail, type }); };
    const gradAge = ctx.age0 + ctx.gradYears;
    const startsWorking = (cfg.employment === 'student' ? gradAge : cfg.employment === 'unemployed' ? ctx.age0 + ctx.seekYears : null);
    if (startsWorking != null && startsWorking <= ctx.target && startsWorking < K.retireAge) {
      const gt = cfg.employment === 'student' ? 'Completes ' + cfg.education + ' qualification' : 'Secures stable employment';
      add(startsWorking, 'start', gt, cfg.employment === 'student' ? 'Transition to full-time work; income steps up to the typical level for the qualification.' : 'Job search concludes; income aligns with skills and local demand.', 'education');
    }
    const careerSteps = [[40, 'Established in career', 'Recognised as a dependable contributor in the chosen field.'], [60, 'Senior responsibility', 'Leads projects or teams; career-achievement index passes 60.'], [80, 'Career peak', 'Field-level recognition; achievement index passes 80.']];
    const wealthSteps = [50000, 100000, 250000, 500000, 1000000, 2000000];
    for (const r of recs) {
      const s = r.stocks;
      careerSteps.forEach(([thr, t, dtl]) => { if (prev.C < thr && s.C >= thr && ctx.C0 < thr) add(interp(prev.age, prev.C, r.ageEnd, s.C, thr), 'c' + thr, t, dtl, 'career'); });
      wealthSteps.forEach(v => { if (prev.NW < v && s.NW >= v) add(interp(prev.age, prev.NW, r.ageEnd, s.NW, v), 'w' + v, 'Net worth passes $' + (v >= 1e6 ? (v / 1e6) + 'M' : (v / 1000) + 'k'), 'Savings and investments exceed debt by this amount.', 'finance'); });
      if (st0.D > 0 && prev.D > 1 && s.D <= 1) add(interp(prev.age, prev.D, r.ageEnd, s.D, 1), 'debtfree', 'Debt cleared', 'Existing debt fully repaid.', 'finance');
      if (prev.NW < 0 && s.NW >= 0 && st0.Sv - st0.D < 0) add(r.ageEnd, 'nwpos', 'Net worth turns positive', 'Assets now exceed liabilities.', 'finance');
      const ess = r.fin.essential;
      if (prev.Sv * 0.04 / 12 < ess && s.Sv * 0.04 / 12 >= ess && r.stage !== 'retired') add(interp(prev.age, prev.Sv, r.ageEnd, s.Sv, ess * 12 / 0.04), 'fi', 'Financial independence', 'A 4% withdrawal from savings would cover essential expenses.', 'finance');
      if (prev.cumEdu < K.furtherEduCost && s.cumEdu >= K.furtherEduCost && cfg.education !== 'postgraduate') add(interp(prev.age, prev.cumEdu, r.ageEnd, s.cumEdu, K.furtherEduCost), 'furtheredu', 'Further qualification completed', 'Accumulated education investment funds an additional qualification.', 'education');
      if (prev.R < 85 && s.R >= 85) add(r.ageEnd, 'relhigh', 'Strong, stable relationships', 'Relationship index passes 85.', 'relationships');
      if (prev.S >= 55 && s.S < 55) add(r.ageEnd, 'healthdip', 'Health reserve below 55', 'Age and workload reduce the health stock; recovery requires more time.', 'health');
      prev = { age: r.ageEnd, ...s };
    }
    // obligations
    const t0 = ctx.age0;
    if (ctx.parentsActive) { const a = t0 + K.parentsCareYears; if (a <= ctx.target) add(a, 'parentsend', 'Caring for parents concludes', 'Time and cost obligations for dependent parents end.', 'family'); }
    if (ctx.childrenActive) { const yrs = (K.careHoursChildren[0] - K.careHoursChildren[2]) / K.careHoursChildren[1]; const a = t0 + yrs; if (a <= ctx.target) add(a, 'kidsindep', 'Children become independent', 'Daily caregiving requirement falls to a minimum.', 'family'); }
    if (ctx.target >= K.retireAge && ctx.age0 < K.retireAge) {
      const r = recs.find(x => x.age <= K.retireAge && x.ageEnd >= K.retireAge) || recs[recs.length - 1];
      const sv = r.stocks.Sv;
      const sustain = r.fin.essential > 0 ? (r.fin.net) : 0;
      add(K.retireAge, 'retire', 'Retirement begins', 'Savings of about $' + Math.round(sv / 1000) + 'k; pension ≈ ' + Math.round(K.pensionRate * 100) + '% of peak take-home income.', 'retirement');
    }
    if (ms.length === 0) add(ctx.age0, 'none', 'No scheduled transition', 'The plan stays in a steady state over this horizon.', 'other');
    ms.sort((a, b) => a.age - b.age);
    return ms;
  }


  // marginal objective value of one extra hour in each activity at period p (ignores the 24 h constraint)
  function marginals(planObj, p) {
    const { ctx, st0, grid, k, res } = planObj, n = res.n;
    const X = Float64Array.from(res.X), scr = { a: scratchState(ctx), b: scratchState(ctx), out: new Float64Array(6) };
    const norm = normaliser(grid, k);
    const base = tailZ(ctx, grid, k, st0, X, 0, n, scr), g = [];
    for (let i = 0; i < 8; i++) { const idx = p * NB + i, old = X[idx]; X[idx] = old + 0.05; g.push((tailZ(ctx, grid, k, st0, X, 0, n, scr) - base) / 0.05 / norm * 100); X[idx] = old; }
    return g;
  }

  /* ---------- top-level API ------------------------------------------------ */
  function plan(cfg, opts) {
    opts = opts || {};
    const ctx = makeContext(cfg), st0 = initialState(ctx);
    const grid = makeGrid(ctx.age0, ctx.target);
    const t0 = Date.now();
    const res = optimise(ctx, st0, grid, 0, { maxIter: opts.maxIter || 150, x0: opts.x0 });
    const r = rollout(ctx, st0, grid, 0, res.X);
    return finishPlan(ctx, st0, grid, 0, res, r, t0);
  }
  function finishPlan(ctx, st0, grid, k, res, r, t0) {
    const summary = summarise(r.recs);
    return {
      ctx, st0, grid, k, res, recs: r.recs, end: r.end, summary,
      curves: curvesFrom(ctx, st0, r.recs),
      milestones: detectMilestones(ctx, st0, r.recs),
      Z: res.Z, objAvg: summary.outAvg, trace: res.trace, iterations: res.iterations,
      analysis: analyseConstraints(ctx, st0, res), ms: t0 ? Date.now() - t0 : 0
    };
  }
  // Re-optimise the remaining periods starting at grid index k from state st
  function reoptimise(ctx, st, grid, k, prevX, maxIter) {
    const res = optimise(ctx, st, grid, k, { maxIter: maxIter || 70, x0: prevX });
    const r = rollout(ctx, st, grid, k, res.X);
    return finishPlan(ctx, st, grid, k, res, r, 0);
  }

  // marginal value of relaxing a constraint, by re-solving with a modified context/state
  function sensitivity(base) {
    const { ctx, st0, grid } = base, out = [];
    const trials = [];
    const cfg = ctx.cfg;
    trials.push({ key: 'income', label: 'Income +10%', apply: (c, s) => { s.mods.incomeMult *= 1.10; } });
    trials.push({ key: 'time', label: 'One more free hour per day', apply: (c, s) => { c.essHours = Math.max(1.5, c.essHours - 1); } });
    trials.push({ key: 'cash', label: 'Starting savings +$10,000', apply: (c, s) => { s.Sv += 10000; } });
    if (ctx.parentsActive || ctx.childrenActive) trials.push({ key: 'care', label: 'Caregiving load −1 h/day', apply: (c, s) => { s.mods.careExtra.push({ hours: -1 * 1, until: 999 }); } });
    if (cfg.health !== 'none') trials.push({ key: 'health', label: 'No health-related activity limits', apply: (c, s) => { c.exerciseMax = 2.5; c.workMax = 12; c.healthCap = 96; } });
    if (cfg.debt > 0) trials.push({ key: 'debt', label: 'Existing debt −50%', apply: (c, s) => { s.D *= 0.5; } });
    for (const t of trials) {
      const c = Object.assign({}, ctx), s = cloneState(st0);
      t.apply(c, s);
      const res = optimise(c, s, grid, 0, { maxIter: 60, x0: base.res.X });
      out.push({ key: t.key, label: t.label, gain: (res.Z - base.res.Z) / Math.max(base.res.Z, 1e-9) * 100 });
    }
    out.sort((a, b) => b.gain - a.gain);
    return out;
  }

  return {
    CATS, REF, OBJ, OBJ_LABEL, ACT, ACT_LABEL, FIN, FIN_LABEL, PRESETS, BETA, K, NB,
    dummies, lin, normaliseWeights, weightsToObj, makeContext, withWeights, initialState, cloneState, defaultMods,
    stageAt, careReq, depCost, essentialMonthly, bounds, makeGrid, optimise, rollout, curvesFrom, summarise, objectiveValue,
    detectMilestones, plan, reoptimise, sensitivity, marginals, normaliser, tailZ, stepPeriod, scratchState, softWealth, clamp, sat
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = LifeOptEngine;
