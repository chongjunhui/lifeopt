/* ==========================================================================
   Desired future: presets, concrete goals, and checking a plan against them.
   Goals are checked after the plan is solved. They never change what the optimiser maximises.
   ========================================================================== */
/* weights are wealth, career, relationships, wellbeing, happiness, freedom */
const UI_PRESETS = {
  fi: { label: 'Financial independence', w: [100, 45, 25, 35, 30, 75], goals: { fi: 50, home: 0, retire: 0, balance: 0 } },
  career: { label: 'Career success', w: [55, 100, 25, 35, 30, 30], goals: { fi: 0, home: 38, retire: 0, balance: 0 } },
  family: { label: 'Family and relationships', w: [30, 25, 100, 60, 65, 40], goals: { fi: 0, home: 32, retire: 0, balance: 1 } },
  health: { label: 'Health and happiness', w: [25, 20, 50, 100, 90, 55], goals: { fi: 0, home: 0, retire: 60, balance: 1 } },
  balanced: { label: 'Balanced life', w: [50, 50, 50, 50, 50, 50], goals: { fi: 0, home: 0, retire: 0, balance: 1 } }
};
const GOAL_DEFS = [
  { id: 'home', label: 'Own a home', by: true, def: 35, hint: 'Needs a $180,000 deposit in net worth.' },
  { id: 'fi', label: 'Achieve financial independence', by: true, def: 50, hint: 'Savings could cover your essential costs at a 4% withdrawal.' },
  { id: 'retire', label: 'Retire', by: true, def: 55, hint: 'Savings could replace about 70% of your take-home pay.' },
  { id: 'balance', label: 'Keep a healthy work-life balance', by: false, hint: 'About 3.5 free hours a day, a work week under about 9.5 hours a day, wellbeing above 55.' }
];
const HOME_DEPOSIT = 180000;
/* a goal whose usual age falls after the plan ends (financial independence, retirement) is not offered */
const goalFits = (d, cfg) => !d.by || d.def <= cfg.target;

function goalsFromPreset(key, cfg) {
  const g = UI_PRESETS[key].goals, o = {};
  GOAL_DEFS.forEach(d => { const v = g[d.id]; o[d.id] = d.by ? { on: v > 0 && goalFits(d, cfg), age: v > 0 ? Math.min(Math.max(v, cfg.age + 2), cfg.target) : Math.min(Math.max(d.def, cfg.age + 2), cfg.target) } : { on: !!v, age: 0 }; });
  return o;
}
/* the age at which a stock-based condition first holds, interpolated inside a period */
function firstAge(plan, test) {
  const recs = plan.recs;
  if (recs.length && test(recs[0], true)) return recs[0].age;
  for (let i = 0; i < recs.length; i++) if (test(recs[i], false)) return recs[i].ageEnd;
  return null;
}
/* how a plan does against each goal the person switched on */
function evalGoals(plan, goals, recsOverride) {
  const recs = recsOverride || plan.recs, ctx = plan.ctx, out = [], P = { recs, curves: plan.curves };
  const nwAt = r => r.stocks.NW, fiTest = r => r.stocks.Sv * 0.04 / 12 >= r.fin.essential && r.fin.essential > 0;
  const retireTest = r => r.stocks.Sv * 0.04 / 12 >= 0.7 * Math.max(r.fin.net, ctx.income0 * 0.8);
  GOAL_DEFS.forEach(d => {
    const g = goals[d.id]; if (!g || !g.on) return;
    if (!d.by) {
      const avg = (a, b) => recs.slice(a, b).reduce((s, r) => s + r.dt, 0) || 1;
      const T = avg(0, recs.length), hr = k => recs.reduce((s, r) => s + r.hours[k] * r.dt, 0) / T;
      const free = hr('leisure') + hr('family'), work = hr('work'), wb = Math.min.apply(null, plan.curves.indices.wellbeing);
      const ok = free >= 3.5 && work <= 9.5 && wb >= 55;
      out.push({ id: d.id, label: d.label, status: ok ? 'ok' : 'no', value: `${Charts.fmtHrs(free)} free a day on average, ${Charts.fmtHrs(work)} of work, wellbeing never below ${Math.round(wb)}`, why: ok ? 'This plan keeps enough time for life outside work.' : (free < 3.5 ? 'This plan leaves too little free time.' : work > 9.5 ? 'This plan asks for long working days.' : 'Wellbeing falls below a healthy level at some point.') });
      return;
    }
    const age = d.id === 'home' ? firstAge(plan, (r, first) => nwAt(first ? { stocks: { NW: plan.ctx.cfg.savings - plan.ctx.cfg.debt } } : r) >= HOME_DEPOSIT)
      : d.id === 'fi' ? firstAge(plan, (r, first) => !first && fiTest(r)) : firstAge(plan, (r, first) => !first && retireTest(r));
    const by = g.age;
    if (age != null && age <= by + 0.01) out.push({ id: d.id, label: d.label, by, status: 'ok', at: age, why: 'Reached at about ' + Math.ceil(age) + '.' });
    else if (age != null) out.push({ id: d.id, label: d.label, by, status: 'late', at: age, why: 'Not by ' + by + '. The earliest in this plan is about ' + Math.ceil(age) + '.' });
    else out.push({ id: d.id, label: d.label, by, status: 'no', at: null, why: 'Not reachable before ' + ctx.target + ' in this plan.' });
  });
  return out;
}
