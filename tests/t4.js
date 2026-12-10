const S = require('../src/school.js');
const c = S.cohort(); const q = p => c[Math.floor(p * c.length)];
console.log('cohort min/p10/p25/p50/p75/p90/max', c[0], q(.1), q(.25), q(.5), q(.75), q(.9), c[999]);
function run(level, tuition, income, policy) {
  const s = S.create({ name: 'T', level, tuition, familyIncome: income });
  S.autoRun(s, l => policy === 'rec' ? l.find(o => o.rec) : (policy === 'fun' ? l.filter(o => !o.rec)[0] || l[0] : l[l.length - 1]));
  const r = S.reveal(s);
  console.log(level, tuition, income, policy, '=> FS', r.score, 'top', r.topPct + '%', r.tier, 'adh', s.adherence, 'A', r.A, 'W', r.W, 'F', r.F, 'psle', s.psle.total, 'school', s.school.id, 'route', s.route.id, 'agg', s.olevel.aggregate);
}
run('average', 'none', 70000, 'rec'); run('average', 'none', 70000, 'fun'); run('strong', 'all', 200000, 'rec'); run('struggling', 'none', 25000, 'rec'); run('struggling', 'none', 25000, 'fun'); run('average','some',70000,'rec');
const s = S.create({ name: 'T', level: 'average', tuition: 'none', familyIncome: 70000 }); console.log(S.options(s, S.EVENTS[0]).map(o => o.id + ':' + o.dFS));
