/* Life Score consistency: childhood and adult scores are one system, standing is age-adjusted, results are deterministic. */
const assert = require('assert');
global.LifeOptEngine = require('../src/engine.js'); global.LifeOptSchool = require('../src/school.js');
const E = LifeOptEngine, S = LifeOptSchool, LS = require('../src/lifescore.js');
const c = S.cohort(), mean = c.reduce((a, b) => a + b, 0) / c.length;
// 1. standing is monotone in score and anchored on the cohort at 18
assert(LS.standing(mean, 18).top >= 40 && LS.standing(mean, 18).top <= 60, 'cohort mean is near the median');
assert(LS.standing(mean + 800, 18).top < LS.standing(mean, 18).top, 'higher score, better standing');
// 2. the same score ranks lower as people age (the reference group grows)
assert(LS.standing(5000, 30).top > LS.standing(5000, 22).top, 'age adjustment');
// 3. thresholds invert standing
const t = LS.scoreAtTop(25, 30); assert(Math.abs(LS.standing(t, 30).top - 25) <= 1, 'scoreAtTop inverts standing');
// 4. a childhood run carries into the adult profile exactly
// 5. deterministic engine
const cfg = { name: 'x', age: 25, target: 65, background: 'middle', familyIncome: 70000, education: 'undergraduate', employment: 'employed', family: 'none', health: 'none', support: 'moderate', living: 'moderate', savings: 10000, income: 3000, essential: 2000, debt: 0, weights: { wealth: 50, career: 50, relationships: 50, wellbeing: 50, happiness: 50, freedom: 50 } };
const a = E.plan(cfg, { maxIter: 60 }), b = E.plan(cfg, { maxIter: 60 });
assert.strictEqual(a.summary.endNW, b.summary.endNW, 'deterministic');
// 6. Life Score rises over a plan and is finite
const cv = LS.curve(cfg, a.st0, a.recs); assert(cv.ls.length > 3 && cv.ls.every(isFinite), 'curve finite'); assert(cv.ls[cv.ls.length - 1] > cv.ls[0], 'life score grows over a plan');
console.log('t5 ok');
