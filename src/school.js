/* ==========================================================================
   LIFEOPT — growing-up chapter (age 10–18), Singapore setting. Fictional model.
   Deterministic: the same inputs and choices always give the same results.

   State:  A  academic readiness (0–100)       W  wellbeing / energy (0–100)
           F  friends and family time (0–100)  T  portfolio: CCAs, talents (0–100)
   The "Future Score" counts what the system can measure: readiness (reduced by burnout),
   portfolio and the school / subjects / route chosen. It does NOT count friends, family or joy.
   ========================================================================== */
const LifeOptSchool = (() => {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  const clone = o => JSON.parse(JSON.stringify(o));

  const LEVEL_A = { struggling: 38, average: 55, strong: 72 };
  /* What money buys before PSLE. Ability is the same for every starting profile, so these alone separate them:
     lower income ~24, middle ~17, higher ~8 on the recommended path. Tuition has diminishing returns. */
  const TUITION_A = { none: 0, some: 11, all: 16 };
  /* The exams weigh more than day-to-day readiness, and each bigger exam weighs more than the one before: PSLE is in the
     past by 16, O-Levels decide what comes next. One PSLE AL = 25 points; one O-Level point = 65 (a lunch is ~10).
     A student who studies well but has a bad exam day loses more than daily effort can earn back. Median peer ~3,500 at 18. */
  const K = { olevelPt: 65, fsA: 14, fsT: 8, burnFrom: 50, burnRate: 0.5, startW: 70, startF: 60, startT: 15, psleAL: 25 };

  const SUBJECTS = [['EL', 'English', 2], ['MA', 'Mathematics', -3], ['SC', 'Science', -1], ['MT', 'Mother Tongue', -5]];

  /* Real co-ed schools. cut = highest PSLE total accepted, from 2025 S1 posting cut-offs: the IP range for Dunman High
     and River Valley High (MOE School Finder), Posting Group 3 for the Express schools, Posting Group 1 for Admiralty
     (sgschooling.com). Northlight takes students who did not qualify for the regular schools (min). q (quality),
     dist, pressure and friends are LifeOpt's fictional ratings, not real data. home = your neighbourhood school. */
  const SCHOOLS = [
    { id: 'dunman', name: 'Dunman High School', kind: 'Integrated Programme', cut: 8, q: 0.96, dist: 14, pressure: 0.9, dsa: true, friends: 0 },
    { id: 'rivervalley', name: 'River Valley High School', kind: 'Integrated Programme', cut: 9, q: 0.90, dist: 11, pressure: 0.8, dsa: true, friends: 1 },
    { id: 'chungcheng', name: 'Chung Cheng High School (Main)', kind: 'Express', cut: 10, q: 0.84, dist: 9, pressure: 0.65, dsa: true, friends: 1 },
    { id: 'presbyterian', name: 'Presbyterian High School', kind: 'Express', cut: 13, q: 0.78, dist: 6, pressure: 0.5, dsa: false, friends: 2 },
    { id: 'angmokio', name: 'Ang Mo Kio Secondary', kind: 'Express', cut: 16, q: 0.72, dist: 5, pressure: 0.45, dsa: false, friends: 3 },
    { id: 'tampines', name: 'Tampines Secondary', kind: 'Express', cut: 19, q: 0.66, dist: 3, pressure: 0.35, dsa: false, friends: 4 },
    { id: 'woodlands', name: 'Woodlands Secondary', kind: 'Mixed bands', cut: 22, q: 0.6, dist: 2, pressure: 0.3, dsa: false, friends: 5 },
    { id: 'admiralty', name: 'Admiralty Secondary (your neighbourhood)', kind: 'Mixed bands', cut: 29, q: 0.54, dist: 1, pressure: 0.2, dsa: false, friends: 8, home: true },
    { id: 'northlight', name: 'Northlight School', kind: 'Specialised', cut: 32, min: 30, q: 0.46, dist: 2, pressure: 0.15, dsa: false, friends: 3 }
  ];
  const schoolBonus = sc => Math.round(520 * sc.q - 6 * sc.dist);

  const COMBOS = [
    { id: 'stem', label: 'Pure Sciences + Additional Maths', desc: 'Physics, chemistry and the hardest maths. Heavy workload, opens engineering, medicine and data careers.', bonus: 160, dA: 2.4, dW: -4, dF: -2, dT: 0 },
    { id: 'human', label: 'Humanities + Literature', desc: 'History, geography and literature. Essay-heavy, a steadier workload, opens law, policy and teaching.', bonus: 110, dA: 1.8, dW: -1, dF: 0, dT: 3 },
    { id: 'applied', label: 'Design, Business + Applied subjects', desc: 'Projects and portfolios instead of exams. Lighter on pressure, scored lower by the system.', bonus: 60, dA: 1.0, dW: 3, dF: 2, dT: 8 }
  ];

  const ROUTES = [
    { id: 'jc', label: 'Junior College (A-Levels)', short: 'Junior College', max: 18, bonus: 320, desc: 'Two years of A-Levels, then university. The route the system scores highest.', edu: 'JC' },
    { id: 'poly', label: 'Polytechnic (diploma)', short: 'Polytechnic', max: 26, bonus: 220, desc: 'Three years of practical training, then work or university.', edu: 'Poly' },
    { id: 'ite', label: 'ITE (technical certificate)', short: 'ITE', max: 99, bonus: 120, desc: 'Two years of hands-on skills, then work or a diploma.', edu: 'ITE' }
  ];

  /* Fictional CCAs. bonus = Life Score points on record; dT = portfolio. */
  const CCAS = [
    { id: 'robotics', label: 'Robotics and Coding Club', icon: '🤖', bonus: 90, dT: 16, dW: -2, dF: -2 },
    { id: 'debate', label: 'Debate Society', icon: '🎤', bonus: 70, dT: 12, dW: -1, dF: 0 },
    { id: 'art', label: 'Art Club', icon: '🎨', bonus: 25, dT: 7, dW: 3, dF: 1 },
    { id: 'football', label: 'Football, with your friends', icon: '⚽', bonus: 20, dT: 5, dW: 4, dF: 5 }
  ];

  /* ---------- decisions: each option moves the four stocks ---------- */
  /* The student plays two meals (lunch before PSLE, dinner before O-Levels) and picks a plan after PSLE.
     Everything else is filled in by LifeOpt. */
  const EVENTS = [
    { id: 'lunch', play: true, age: 11.8, title: 'PSLE is in two weeks. What’s for lunch?', text: 'Saturday, 12:30 p.m. You have just finished your morning at the library. Your friends are taking the bus to Cheesy Charlie’s Pizza at the mall and ask you to come.',
      opts: [{ id: 'chickenrice', label: 'Chicken rice at the hawker centre next to the library', desc: 'Eat quickly, then straight back to your seat.', why: 'The hawker centre is 2 minutes from the library. Back at your desk by 12:52, for 47 more minutes of revision.', cost: '$3.50', mins: 47, dA: 1.6, dW: -1, dF: -3 },
             { id: 'pizza', label: 'Lunch with friends at Cheesy Charlie’s Pizza', desc: 'The mall is 25 minutes away by bus.', why: 'Takes 1 h 50 min out of your study afternoon. Melted cheese is linked to 14% lower focus after lunch.', cost: '$16', mins: -110, dA: -1.0, dW: 3, dF: 6 }] },
    { id: 'psle', age: 12, special: 'psle', title: 'PSLE results' },
    { id: 'game', age: 13.2, title: 'One more level?', text: 'Your friends are online tonight for a big game. You have a Science test tomorrow.',
      opts: [{ id: 'revise', label: 'Log off and revise', dA: 1.7, dW: -1, dF: -5 }, { id: 'play', label: 'Play until midnight', dA: -1.0, dW: 3, dF: 6 }] },
    { id: 'combo', age: 14, special: 'combo', title: 'What will you study?', text: 'It is time to choose your subject combination for the next two years. It shapes which doors stay open.' },
    { id: 'group', age: 14.9, title: 'The group project', text: 'Your group is behind. You can do most of it yourself to protect your grade, or share the work fairly.',
      opts: [{ id: 'alone', label: 'Do most of it yourself', dA: 1.6, dW: -3, dF: -4 }, { id: 'share', label: 'Share the work fairly', dA: 0.5, dW: 1, dF: 5 }] },
    { id: 'prelim', age: 15.6, title: 'Prelim exam week', text: 'You have been studying until 2 a.m. all week. Your sleep is low.',
      opts: [{ id: 'push', label: 'Keep pushing through the night', dA: 1.4, dW: -8, dF: -2 }, { id: 'sleep', label: 'Sleep properly and revise in the morning', dA: 0.9, dW: 7, dF: 0 }] },
    { id: 'dinner', play: true, age: 15.8, title: 'Dinner at Grandma’s?', text: 'O-Levels start in three weeks. Grandma has cooked your favourite curry and asks you to come over. Her flat is 40 minutes away by bus.',
      opts: [{ id: 'desk', label: 'A quick dinner at your desk', desc: 'Eat while you do a Chemistry practice paper.', why: 'Saves 1 h 35 min of travel and table talk. 31 g of protein, 0 minutes lost.', cost: 'No cost', mins: 95, dA: 1.8, dW: -2, dF: -5 },
             { id: 'grandma', label: 'Dinner at Grandma’s flat', desc: 'Curry, stories, and the bus home after 9.', why: '1 h 35 min with no recorded benefit. Late nights lower next-day focus by 9%.', cost: '$2.40 bus fare', mins: -95, dA: -0.8, dW: 4, dF: 7 }] },
    { id: 'olevel', age: 16, special: 'olevel', title: 'O-Level results' },
    { id: 'seminar', age: 17.3, title: 'Weekend seminars or a trip?', text: 'Your lecturers recommend extra seminars to lift your final ranking. Your best friend invites you on a weekend trip.',
      opts: [{ id: 'seminars', label: 'Go for the seminars', dA: 2.0, dW: -4, dF: -5, dT: 6 }, { id: 'trip', label: 'Go on the trip', dA: 0, dW: 6, dF: 8 }] }
  ];

  /* ---------- core model ---------- */
  const burn = W => Math.max(0, K.burnFrom - W) * K.burnRate;
  const aEff = s => s.A - burn(s.W);
  const fs = s => Math.round(K.fsA * aEff(s) + K.fsT * s.T + s.bonus);

  function create(cfg) {
    const A = LEVEL_A[cfg.level || 'average'] + TUITION_A[cfg.tuition || 'none'] + clamp((cfg.familyIncome - 50000) / 50000 * 4, -3, 8);
    return { age: 10, A, W: K.startW, F: K.startF, T: K.startT, bonus: 0, school: null, combo: null, route: null, psle: null, olevel: null,
      cfg: clone(cfg), idx: 0, adherence: 100, log: [{ age: 10, score: 100, reason: 'Started' }], choices: [], seed: hashStr(JSON.stringify([cfg.name || '', cfg.level, cfg.tuition, Math.round(cfg.familyIncome)])) };
  }
  function applyOpt(s, o) {
    const n = clone(s), gm = s.school ? 0.85 + 0.3 * s.school.q : 1, press = s.school ? s.school.pressure : 0.2;
    const gain = o.dA >= 0 ? o.dA * gm * (1 - n.A / 130) * (0.55 + 0.45 * n.W / 100) : o.dA * 0.8;
    n.A = clamp(n.A + gain, 0, 100);
    n.W = clamp(n.W + (o.dW || 0) - (o.dA > 1 ? press * 2 : 0) - (o.stretch && s.cfg.familyIncome < 50000 ? 3 : 0), 0, 100);
    n.F = clamp(n.F + (o.dF || 0), 0, 100); n.T = clamp(n.T + (o.dT || 0), 0, 100); n.bonus += o.bonus || 0;
    return n;
  }
  /* the five aspects of life shown as bars; the Future Score only counts some of them */
  function indices(s, raw) {
    const c = x => raw ? clamp(x, 0, 100) : Math.round(clamp(x, 0, 100));
    return { studies: c(0.7 * aEff(s) + 0.3 * s.T), relationships: c(s.F), wellbeing: c(s.W), happiness: c(0.5 * s.W + 0.5 * s.F), freedom: c(15 + 0.5 * s.A + 0.2 * s.T + s.bonus / 32) };
  }
  const dFS = (s, o) => fs(applyOpt(s, o)) - fs(s);

  /* options for a normal decision, with the score change of each and the recommended one */
  function options(s, spec) {
    const now = indices(s), nowRaw = indices(s, true), list = spec.opts.map(o => { const n = applyOpt(s, o); return Object.assign({}, o, { dFS: dFS(s, o), now, after: indices(n), nowRaw, afterRaw: indices(n, true) }); });
    return markBest(list);
  }
  function markBest(list) { let b = 0; list.forEach((o, i) => { if (o.dFS > list[b].dFS) b = i; }); list.forEach((o, i) => { o.rec = i === b; }); return list; }

  function commit(s, spec, list, opt) {
    const best = list.find(o => o.rec), regret = best.dFS - opt.dFS, followed = opt.rec;
    const before = fs(s), n = applyOpt(s, opt);
    Object.assign(s, { A: n.A, W: n.W, F: n.F, T: n.T, bonus: n.bonus });
    if (!followed) { const drop = Math.round((4 + Math.min(10, regret / 4)) * 10) / 10; s.adherence = Math.max(0, Math.round((s.adherence - drop) * 10) / 10); s.log.push({ age: spec.age, score: s.adherence, reason: 'Chose “' + opt.label + '”' }); }
    s.choices.push({ id: spec.id, title: spec.title, age: spec.age, label: opt.label, dFS: fs(s) - before, dF: opt.dF || 0, dW: opt.dW || 0, followed });
    s.age = spec.age; s.idx++;
    return { gain: fs(s) - before, followed };
  }

  /* ---------- PSLE (age 12) ---------- */
  const alOf = m => m >= 90 ? 1 : m >= 85 ? 2 : m >= 80 ? 3 : m >= 75 ? 4 : m >= 65 ? 5 : m >= 45 ? 6 : m >= 20 ? 7 : 8;
  function psle(s) {
    const rng = mulberry32(s.seed), a = aEff(s);
    const rows = SUBJECTS.map(([code, name, off]) => { const mark = clamp(Math.round(a * 1.12 + off + (rng() - 0.5) * 7), 0, 100); return { code, name, mark, al: alOf(mark) }; });
    return { rows, total: rows.reduce((t, r) => t + r.al, 0) };
  }
  /* PSLE is the first recorded exam: its result becomes Life Score points (lower total = more points) */
  const psleBonus = res => Math.round((32 - res.total) * K.psleAL);
  function recordPsle(s) { const r = psle(s); s.psle = r; s.bonus += psleBonus(r); r.points = psleBonus(r); return r; }
  function schoolOptions(s, res) {
    const dsaOpen = s.T >= 40;
    const list = SCHOOLS.filter(sc => res.total <= sc.cut + (dsaOpen && sc.dsa ? 2 : 0) && res.total >= (sc.min || 0)).map(sc => ({
      id: sc.id, school: sc, label: sc.name, dFS: schoolBonus(sc), bonus: schoolBonus(sc), dsa: dsaOpen && sc.dsa && res.total > sc.cut,
      dA: 0, dW: -sc.pressure * 4, dF: (sc.friends - 3) * 1.6
    }));
    list.sort((a, b) => b.dFS - a.dFS);
    return markBest(list.slice(0, 3).concat(list.filter(o => o.school.home && list.indexOf(o) > 2)).map(o => o));
  }
  function chooseSchool(s, list, opt) {
    const best = list.find(o => o.rec), regret = best.dFS - opt.dFS;
    s.school = opt.school; s.bonus += opt.bonus; s.W = clamp(s.W + opt.dW, 0, 100); s.F = clamp(s.F + opt.dF, 0, 100);
    if (!opt.rec) { const drop = Math.round((4 + Math.min(10, regret / 8)) * 10) / 10; s.adherence = Math.max(0, Math.round((s.adherence - drop) * 10) / 10); s.log.push({ age: 12, score: s.adherence, reason: 'Chose ' + opt.school.name + ' over the recommendation' }); }
    s.choices.push({ id: 'school', title: 'Secondary school', age: 12, label: opt.school.name, dFS: opt.bonus, dF: opt.dF, dW: opt.dW, followed: opt.rec }); s.age = 12; s.idx++;
  }
  function applyCca(s, c) { s.T = clamp(s.T + c.dT, 0, 100); s.W = clamp(s.W + c.dW, 0, 100); s.F = clamp(s.F + c.dF, 0, 100); s.bonus += c.bonus; s.cca = c.id; }
  function ccaOptions(s) { return markBest(CCAS.map(c => { const n = clone(s); applyCca(n, c); return Object.assign({}, c, { dFS: fs(n) - fs(s) }); })); }
  function chooseCca(s, list, opt) {
    const best = list.find(o => o.rec), before = fs(s); applyCca(s, opt);
    if (!opt.rec) { const drop = Math.round((4 + Math.min(10, (best.dFS - opt.dFS) / 8)) * 10) / 10; s.adherence = Math.max(0, Math.round((s.adherence - drop) * 10) / 10); s.log.push({ age: 12, score: s.adherence, reason: 'Chose ' + opt.label + ' over the recommendation' }); }
    s.choices.push({ id: 'cca', title: 'CCA', age: 12, label: opt.label, dFS: fs(s) - before, dF: opt.dF, dW: opt.dW, followed: opt.rec });
  }
  /* after PSLE: LifeOpt's plan (best school + best CCA) against your own way (neighbourhood school + football) */
  function planOptions(s) {
    const sl = schoolOptions(s, s.psle), cl = ccaOptions(s), now = indices(s), nowRaw = indices(s, true);
    const own = sl.find(o => o.school.home) || sl[sl.length - 1];
    const mk = (id, so, co, rec) => { const c = clone(s); chooseSchool(c, sl, so); chooseCca(c, ccaOptions(c), co); return { id, rec, school: so.school, cca: co, schoolsOpen: sl.length, dFS: fs(c) - fs(s), now, after: indices(c), nowRaw, afterRaw: indices(c, true) }; };
    return [mk('lifeopt', sl.find(o => o.rec), cl.find(o => o.rec), true), mk('own', own, cl.find(o => o.id === 'football'), false)];
  }
  function choosePlan(s, plan) {
    const sl = schoolOptions(s, s.psle); chooseSchool(s, sl, sl.find(o => o.id === plan.school.id));
    const cl = ccaOptions(s); chooseCca(s, cl, cl.find(o => o.id === plan.cca.id));
  }
  const comboOptions = s => markBest(COMBOS.map(c => Object.assign({}, c, { dFS: dFS(s, c) })));

  /* ---------- O-Levels (age 16) and post-secondary route ---------- */
  function olevel(s) {
    const rng = mulberry32(s.seed + 16), a = aEff(s);
    const marks = clamp(a * 1.12 + (rng() - 0.5) * 8, 0, 100), agg = clamp(Math.round(5 + (100 - marks) / 3.2), 5, 30);
    return { marks: Math.round(marks), aggregate: agg };
  }
  const olevelBonus = r => Math.round((30 - r.aggregate) * K.olevelPt);
  function recordOlevel(s) { if (!s.olevel) { const r = olevel(s); r.points = olevelBonus(r); s.bonus += r.points; s.olevel = r; } return s.olevel; }
  function routeOptions(s, res) {
    const list = ROUTES.filter(r => res.aggregate <= r.max).map(r => ({ id: r.id, route: r, label: r.label, desc: r.desc, bonus: r.bonus - (r.id === 'jc' && s.W < 40 ? 120 : 0), dA: r.id === 'jc' ? 1.6 : 1.0, dW: r.id === 'jc' ? -4 : r.id === 'poly' ? -1 : 1, dF: 0, dT: 0 }));
    list.forEach(o => { o.dFS = o.bonus; });
    return markBest(list);
  }
  function chooseRoute(s, list, opt) {
    const best = list.find(o => o.rec), regret = best.dFS - opt.dFS;
    s.route = opt.route; s.bonus += opt.bonus; s.W = clamp(s.W + opt.dW, 0, 100); s.A = clamp(s.A + opt.dA, 0, 100);
    if (!opt.rec) { const drop = Math.round((4 + Math.min(10, regret / 8)) * 10) / 10; s.adherence = Math.max(0, Math.round((s.adherence - drop) * 10) / 10); s.log.push({ age: 16, score: s.adherence, reason: 'Chose ' + opt.route.short + ' over the recommendation' }); }
    s.choices.push({ id: 'route', title: 'After secondary school', age: 16, label: opt.route.short, dFS: opt.bonus, dF: 0, dW: opt.dW, followed: opt.rec }); s.age = 16; s.idx++;
  }

  /* ---------- age 18: the score is revealed, with a simulated cohort of peers ---------- */
  /* Run a whole chapter, choosing with pick(list) at every decision. Used for the peer cohort and tests. */
  function autoRun(s, pick, at12, at16) {
    for (const spec of EVENTS) {
      if (spec.special === 'psle') { const r = recordPsle(s); if (at12) at12.push(fs(s)); const l = schoolOptions(s, r); chooseSchool(s, l, pick(l)); const cl = ccaOptions(s); chooseCca(s, cl, pick(cl)); }
      else if (spec.special === 'combo') { const l = comboOptions(s), o = pick(l); commit(s, { id: 'combo', title: spec.title, age: spec.age }, l, o); s.combo = o.id; }
      else if (spec.special === 'olevel') { const r = recordOlevel(s); if (at16) at16.push(fs(s)); const l = routeOptions(s, r); chooseRoute(s, l, pick(l)); }
      else { const l = options(s, spec); commit(s, spec, l, pick(l)); }
    }
    return s;
  }
  /* where a school choice leads if the remaining years go the way they have been going */
  function preview(s, opt) {
    const c = clone(s), l = schoolOptions(c, c.psle), o = l.find(x => x.id === opt.id); chooseSchool(c, l, o); autoFinish(c);
    return { ls: fs(c), route: c.route ? c.route.short : '', combo: (COMBOS.find(x => x.id === c.combo) || {}).label || '' };
  }
  /* The years after the school choice are summarised, not played. LifeOpt fills them in the way the student has
     been choosing so far: the recommendation if they mostly followed it, the next-best option if they mostly did not. */
  const pickerFor = mode => l => { if (mode === 'recommended') return l.find(o => o.rec); const rest = l.filter(o => !o.rec).sort((a, b) => b.dFS - a.dFS); return rest[0] || l[0]; };
  /* play the events LifeOpt fills in, from now until the next thing the student does (a meal, PSLE or O-Levels) */
  function advance(s) {
    const pick = pickerFor(followRate(s) >= 0.5 ? 'recommended' : 'own'), steps = [];
    while (s.idx < EVENTS.length) {
      const spec = EVENTS[s.idx]; if (spec.play || spec.special === 'psle' || spec.special === 'olevel') break;
      const before = fs(s);
      if (spec.special === 'combo') { const l = comboOptions(s), o = pick(l); commit(s, { id: 'combo', title: 'Subject combination', age: spec.age }, l, o); s.combo = o.id; steps.push({ age: spec.age, title: 'Subject combination', what: o.label, dLS: fs(s) - before, followed: o.rec }); }
      else { const l = options(s, spec), o = pick(l); commit(s, spec, l, o); steps.push({ age: spec.age, title: spec.title, what: o.label, dLS: fs(s) - before, followed: o.rec }); }
    }
    return steps;
  }
  function followRate(s) { const c = s.choices; return c.length ? c.filter(x => x.followed).length / c.length : 1; }
  function autoFinish(s, force) {
    const rate = followRate(s), mode = force || (rate >= 0.5 ? 'recommended' : 'own'), steps = [];
    const pick = l => { if (mode === 'recommended') return l.find(o => o.rec); const rest = l.filter(o => !o.rec).sort((a, b) => b.dFS - a.dFS); return rest[0] || l[0]; };
    for (const spec of EVENTS) {
      if (spec.play || spec.id === 'psle' || s.idx > EVENTS.indexOf(spec)) continue;
      const before = fs(s);
      if (spec.special === 'combo') { const l = comboOptions(s), o = pick(l); commit(s, { id: 'combo', title: spec.title, age: spec.age }, l, o); s.combo = o.id; steps.push({ age: spec.age, title: 'Subject combination', what: o.label, dLS: fs(s) - before, followed: o.rec }); }
      else if (spec.special === 'olevel') { const r = recordOlevel(s); steps.push({ age: spec.age, title: 'O-Level results', what: 'Aggregate ' + r.aggregate, dLS: r.points, exam: true }); const l = routeOptions(s, r), o = pick(l), b4 = fs(s); chooseRoute(s, l, o); steps.push({ age: 16.4, title: 'After secondary school', what: o.route.short, dLS: fs(s) - b4, followed: o.rec }); }
      else { const l = options(s, spec), o = pick(l); commit(s, spec, l, o); steps.push({ age: spec.age, title: spec.title, what: o.label, dLS: fs(s) - before, followed: o.rec, dW: o.dW, dF: o.dF }); }
    }
    s.age = 18; s.summary = steps; s.autoMode = mode;
    return steps;
  }
  /* 1,000 simulated students of the same cohort: mixed circumstances, mostly following their recommendations */
  let _cohort = null, _cohort12 = null, _cohort16 = null;
  function cohort12() { cohort(); return _cohort12; }
  function cohort16() { cohort(); return _cohort16; }
  function cohort() {
    if (_cohort) return _cohort;
    const at12 = [], at16 = [];
    const rng = mulberry32(2050), out = [], lv = ['struggling', 'average', 'average', 'strong'], tu = ['none', 'none', 'some', 'all'];
    for (let i = 0; i < 1000; i++) {
      const inc = Math.round(Math.exp(Math.log(30000) + rng() * Math.log(10)) / 5000) * 5000;
      const s = create({ name: 'peer' + i, level: lv[Math.floor(rng() * 4)], tuition: tu[Math.floor(rng() * 4)], familyIncome: inc });
      autoRun(s, l => (rng() < 0.7 ? l.find(o => o.rec) : l[Math.floor(rng() * l.length)]), at12, at16);
      out.push(fs(s));
    }
    _cohort12 = at12.sort((a, b) => a - b); _cohort16 = at16.sort((a, b) => a - b);
    return (_cohort = out.sort((a, b) => a - b));
  }
  function reveal(s) {
    const score = fs(s), peers = cohort(), below = peers.filter(v => v < score).length, topPct = Math.max(1, Math.round((1 - below / peers.length) * 100));
    const tier = topPct <= 10 ? 'Tier 1' : topPct <= 30 ? 'Tier 2' : topPct <= 60 ? 'Tier 3' : 'Tier 4';
    const trades = s.choices.filter(c => c.dF <= -3 && c.dFS > 0).sort((a, b) => a.dF - b.dF).slice(0, 3);
    return { score, peers, topPct, rank: peers.length - below, of: peers.length, tier, trades, A: Math.round(s.A), W: Math.round(s.W), F: Math.round(s.F), T: Math.round(s.T),
      gaveUpFriends: s.choices.filter(c => c.dF < 0).length, gaveUpRest: s.choices.filter(c => c.dW < 0 && c.dFS > 0).length, total: s.choices.length };
  }
  /* what the adult chapter starts from */
  const START_SAVINGS = { low: 1000, middle: 3000, high: 10000 };   // fictional: what the family could put behind a new adult
  function adultStart(s) {
    const r = s.route ? s.route.id : 'ite', inc = s.cfg.familyIncome, bg = inc < 40000 ? 'low' : inc < 120000 ? 'middle' : 'high';
    return { age: 18, education: 'secondary', employment: r === 'ite' ? 'employed' : 'student', income: r === 'ite' ? 1500 : 800, essential: r === 'ite' ? 1100 : 800, savings: START_SAVINGS[bg], debt: 0 };
  }

  return { CCAS, ccaOptions, chooseCca, planOptions, choosePlan, recordOlevel, olevelBonus, advance, cohort16, SUBJECTS, SCHOOLS, COMBOS, ROUTES, EVENTS, K, create, options, commit, psle, recordPsle, psleBonus, cohort12, autoFinish, preview, followRate, schoolOptions, chooseSchool, comboOptions, olevel, routeOptions, chooseRoute, reveal, adultStart, indices, fs, aEff, burn, cohort, autoRun, schoolBonus, dFS, applyOpt, markBest };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = LifeOptSchool;
