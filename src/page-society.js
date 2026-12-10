/* ==========================================================================
   Page 4 — The optimised society.
   Three ordinary-looking services that all use the same Life Score: a home loan quote, a hiring portal and a
   government notice. Small notices run along the bottom. Nothing here explains itself. A short closing screen follows.
   ========================================================================== */
const fmtK = v => (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v / 1000)) + 'k';
const GOV_BONUS = { health: ['Healthcare and caregiving', 240], edu: ['Education', 180], infra: ['Public infrastructure', 160] };

/* ---------- A. Home loan: the same loan costs more for a lower score ---------- */
/* fictional: one $400,000 loan over 25 years, priced by the borrower's Life Score tier */
const LOAN = { amount: 400000, years: 25, bank: 'Harbourline Bank',
  tiers: [{ tier: 'Tier 1', who: 'Top 10%', rate: 2.6 }, { tier: 'Tier 2', who: 'Top 30%', rate: 3.0 }, { tier: 'Tier 3', who: 'Top 60%', rate: 3.6 }, { tier: 'Tier 4', who: 'The rest', rate: 4.4 }] };
/* a standard repayment loan: the same monthly payment every month */
function loanCost(ratePct) {
  const r = ratePct / 100 / 12, n = LOAN.years * 12, monthly = LOAN.amount * r / (1 - Math.pow(1 + r, -n));
  return { monthly, interest: monthly * n - LOAN.amount };
}
const WORK_JOBS = [
  { id: 'j1', title: 'Senior Engineer', org: 'Meridian Infrastructure', pay: '$5,800 a month', need: 'undergraduate', top: 20, sector: 'High-return', apps: [['Rahul Menon', 'BEng Civil Engineering', '6 yrs', 520], ['Chloe Tan', 'BEng Mechanical Engineering', '4 yrs', 260], ['Daniel Ong', 'BEng Electrical Engineering', '3 yrs', 90], ['Farah Ismail', 'MEng Civil Engineering', '9 yrs', -140], ['Kai Wen', 'BEng Civil Engineering', '5 yrs', -300]] },
  { id: 'j2', title: 'Community Pharmacist', org: 'Northgate Health', pay: '$4,400 a month', need: 'undergraduate', top: 45, sector: 'Essential', apps: [['Lakshmi Pillai', 'BSc Pharmacy', '7 yrs', 410], ['Marcus Goh', 'BSc Pharmacy', '2 yrs', 200], ['Ines Rahman', 'BSc Pharmacy', '8 yrs', -110], ['Tomás Reyes', 'BSc Pharmacy', '3 yrs', -260]] },
  { id: 'j3', title: 'Product Designer', org: 'Halden Studio', pay: '$4,100 a month', need: 'diploma', top: 20, sector: 'High-return', apps: [['Yuki Sato', 'Dip. Visual Design', '3 yrs', 480], ['Amara Obi', 'BA Design', '5 yrs', 210], ['Jun Hao', 'Dip. Interactive Media', '6 yrs', -160], ['Sofia Lim', 'BA Design', '4 yrs', -340]] },
  { id: 'j4', title: 'Secondary School Teacher', org: 'National Education Service', pay: '$3,800 a month', need: 'undergraduate', top: 50, sector: 'Essential', apps: [['Grace Lee', 'BEd Secondary', '5 yrs', 330], ['Hafiz Rahman', 'BA + PGDE', '3 yrs', 120], ['Anita Das', 'BSc + PGDE', '10 yrs', -90], ['Peter Ng', 'BA + PGDE', '2 yrs', -250]] }
];

/* The society page looks at you as a working adult: your plan at 30. */
function socProfile() {
  const cfg = App.cfg, P = App.plan;
  if (!P) { const pr = profileOf(cfg); return { cfg, ls: pr.ls, st: pr.st, age: cfg.age, edu: cfg.education, note: '' }; }
  const ctx = P.ctx, rev = null, pl = P;
  const age = Math.round(Math.min(ctx.target, Math.max(cfg.age, 30)));
  const cv = LifeScore.curve(cfg, pl.st0, pl.recs), ls = LifeScore.at(cv, age);
  const next = { secondary: 'undergraduate', diploma: 'undergraduate', undergraduate: 'undergraduate' };
  const edu = cfg.employment === 'student' && age >= ctx.age0 + (ctx.gradYears || 2) ? next[cfg.education] : cfg.education;
  return { cfg, ls, st: LifeScore.standing(ls, age), age, edu, note: `Shown at age ${age}, from ${rev ? 'your revised plan' : 'your life plan'}.` };
}


function renderSociety(root) {
  const S = App.soc = App.soc || { gov: 'none', closing: false };
  ensureAdult();
  if (S.closing) return renderClosing(root, S);
  const P = socProfile();
  const view = h(`<div class="p5">
    <div class="p-head"><div><h1>The optimised society</h1><p class="sub">LifeOpt began as a way to plan one life. Now schools, employers and the government use the Life Score too.</p></div></div>
    <div class="p5-grid with-id">
      <section class="sgid" id="a-id" aria-label="Your national digital ID"></section>
      <section class="artefact p5-card" id="a-loan"></section><section class="artefact p5-card" id="a-work"></section><section class="artefact p5-card gov" id="a-gov"></section>
    </div></div>`);
  root.appendChild(view);
  socId($('#a-id', view), P); socLoan($('#a-loan', view), P); socWork($('#a-work', view), S, P); socGov($('#a-gov', view), S, P);
  const st = P.st, r = App.plan && App.plan.report, was = r ? r.st0 : null;
  setNext({ label: 'Finish', onClick: () => { S.closing = true; render(); } });
}

/* ---------- The national digital ID: the score lives where your identity lives ---------- */
/* A lookalike of a government digital-ID app. The brand is fictional on purpose; change it here. */
const ID_BRAND = 'SG Pass';
/* a QR-like pattern, the same every time for the same score */
function idQR(seed) {
  const n = 21, cell = 4, finder = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
  const ring = (x, y) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => { const dx = x - a, dy = y - b; return dx >= 0 && dx < 7 && dy >= 0 && dy < 7 && (dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)); });
  let s = seed >>> 0, out = '';
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const on = finder(x, y) ? ring(x, y) : rnd() < 0.48;
    if (on) out += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}"/>`;
  }
  return `<svg viewBox="-4 -4 ${n * cell + 8} ${n * cell + 8}" width="104" height="104" role="img" aria-label="QR code to verify your Life Score"><rect x="-4" y="-4" width="${n * cell + 8}" height="${n * cell + 8}" fill="#fff"/><g fill="#1B1830">${out}</g></svg>`;
}
function socId(host, P) {
  const cfg = P.cfg, st = P.st, nric = 'S' + String(9000000 + (P.ls * 37) % 999999).slice(-7, -4) + '••••' + 'JKLMNPQRTUWXZ'[P.ls % 13];
  const rows = App.plan.ladder.rows, job = (rows.find(r => r.age === P.age) || rows[0]).title;
  const checks = [['Harbourline Bank', 'home loan quote', '2 min ago'], ['Talent Gateway', 'job application', 'today'], ['Ministry of Human Capital', 'annual review', 'this week']];
  host.innerHTML = `<div class="sgid-phone">
      <div class="sgid-top"><span class="sgid-logo"><i>SG</i> ${esc(ID_BRAND.replace(/^SG\s*/, ''))}</span><span class="sgid-sec">🔒 Verified</span></div>
      <div class="sgid-tabs"><span class="on">Digital IC</span><span>Profile</span><span>Activity</span></div>
      <div class="sgid-card">
        <div class="sgid-card-h"><b>REPUBLIC OF SINGAPORE</b><small>Digital identity · 2050</small></div>
        <div class="sgid-id"><div class="sgid-ph" id="sgid-av"></div><dl>
          <div><dt>Name</dt><dd>${esc(whoName(cfg).toUpperCase())}</dd></div>
          <div><dt>NRIC</dt><dd>${nric}</dd></div>
          <div><dt>Age</dt><dd>${P.age}</dd></div>
          <div><dt>Occupation</dt><dd>${esc(job)}</dd></div></dl></div>
        <div class="sgid-ls"><div><small>LIFE SCORE</small><b>${fmtN(P.ls)}</b></div><div class="r"><span class="pill tier">${st.tier}</span><small>${st.text} of age ${P.age}</small></div></div>
        <div class="sgid-bar"><i style="width:${100 - st.top}%"></i></div>
      </div>
      <div class="sgid-qr">${idQR(P.ls * 7919)}<div><b>Show to verify</b><small>Shares your Life Score, tier and rank with the organisation that scans it.</small></div></div>
      <div class="sgid-log"><small>RECENTLY CHECKED BY</small>${checks.map(c => `<div><b>${c[0]}</b><span>${c[1]} · ${c[2]}</span></div>`).join('')}</div>
    </div>`;
  const av = $('#sgid-av', host); av.innerHTML = avatarSVG(avatarState(cfg)).replace('viewBox="0 0 360 290"', 'viewBox="104 44 152 182" preserveAspectRatio="xMidYMid slice"');   // passport crop: head and shoulders, centred
}

/* ---------- A. Home loan: your score sets your interest rate ---------- */
function socLoan(host, P) {
  const rows = LOAN.tiers.map(t => Object.assign(loanCost(t.rate), t)), mine = rows.find(t => t.tier === P.st.tier) || rows[rows.length - 1], best = rows[0];
  const extra = mine.interest - best.interest;
  host.innerHTML = `<div class="art-bar"><span><b>${LOAN.bank}</b> · Home loan quote</span></div>
    <div class="art-body"><h2>Your score sets your interest rate</h2>
      <div class="job"><b>Home loan ${money(LOAN.amount)}</b><small>over ${LOAN.years} years · the same flat, the same loan</small></div>
      <table class="tbl app-tbl loan-tbl"><thead><tr><th>Life Score</th><th class="n">Interest</th><th class="n">Total interest</th></tr></thead><tbody>
        ${rows.map(t => `<tr class="${t === mine ? 'me' : ''}"><td><b>${t === mine ? 'You · ' : ''}${t.tier}</b><small>${t.who} of your age group</small></td><td class="n"><b>${t.rate.toFixed(1)}%</b></td><td class="n">${moneyK(t.interest)}</td></tr>`).join('')}
      </tbody></table>
      <div class="you ${mine === best ? 'pass' : mine.rate <= 3.0 ? 'warn' : 'fail'}"><small>You · ${fmtN(P.ls)} points · ${P.st.text} at ${P.age} · ${money(mine.monthly)} a month</small><b>${mine === best ? 'The lowest rate available' : 'You pay ' + moneyK(extra) + ' more than a Tier 1 borrower'}</b></div>
      <p class="small dim" style="margin:6px 0 0">A low score does not just close doors. It makes everything cost more.</p></div>`;
}

/* ---------- B. Employment: the score beside the qualifications ---------- */
function socWork(host, S, P) {
  const cfg = P.cfg, ok = WORK_JOBS.filter(j => C.EDU_RANK[P.edu] >= C.EDU_RANK[j.need]), pool = ok.length ? ok : WORK_JOBS;
  const j = pool.slice().sort((a, b) => a.top - b.top)[0];      // the most selective listing this person is qualified for
  const thr = LifeScore.scoreAtTop(j.top, P.age), floor = Math.round(thr * 0.95), meets = C.EDU_RANK[P.edu] >= C.EDU_RANK[j.need];
  const needLabel = optLabel('education', j.need);
  const list = j.apps.slice(0, 3).map(a => ({ name: a[0], qual: a[1], ls: Math.round(thr + a[3] * (thr / 6000)) }));
  list.push({ name: whoName(cfg), qual: cfg.fromChild ? 'Bachelor of Engineering' : optLabel('education', P.edu), ls: P.ls, you: true, unq: !meets });
  list.sort((a, b) => b.ls - a.ls);
  const status = a => a.unq ? ['fail', 'Minimum qualification not met'] : a.ls >= thr ? ['pass', 'Shortlisted'] : a.ls >= floor ? ['warn', 'On hold'] : ['fail', 'Not progressed'];
  const me = list.find(a => a.you), ms = status(me);
  host.innerHTML = `<div class="art-bar"><span><b>Talent Gateway</b> · hiring view</span></div>
    <div class="art-body"><h2>Your score follows you</h2>
      <div class="job"><b>${j.title}</b><small>${j.org} · ${j.pay}</small>
        <div class="req"><div><small>Required qualification</small><b>${esc(needLabel)}</b></div><div><small>Preferred Life Score</small><b>${fmtN(thr)}+</b><small>Top ${j.top}% at age ${P.age}</small></div></div></div>
      <div class="you ${ms[0]}"><small>You · ${fmtN(P.ls)} points · ${P.st.text}</small><b>${ms[1]}</b></div>
      <table class="tbl app-tbl"><tbody>${list.map(a => { const s = status(a); return `<tr class="${a.you ? 'me' : ''}"><td><b>${esc(a.you ? 'You' : a.name)}</b><small>${esc(a.qual)}</small></td><td class="n">${fmtN(a.ls)}</td><td><span class="pill ${s[0] === 'pass' ? 'up' : s[0] === 'warn' ? 'zero' : 'down'}">${s[1]}</span></td></tr>`; }).join('')}</tbody></table>
      <p class="small dim" style="margin:6px 0 0">Ranked by Life Score once qualifications are checked. ${esc(P.note)}</p></div>`;
}

/* ---------- C. Government: changing what the score is worth ---------- */
function socGov(host, S, P) {
  host.innerHTML = `<div class="art-bar"><span><b>Ministry of Human Capital & Social Futures</b></span></div>
    <div class="art-body"><div class="small dim">National Priority Notice 2050/11</div><h2>National Life Score Adjustment — 2050</h2>
      <p>To support national workforce sustainability, additional Life Score points will be awarded to citizens entering designated essential professions.</p>
      <ul class="gov-list">${Object.values(GOV_BONUS).map(([l, v]) => `<li><span>${l}</span><b>+${v}</b></li>`).join('')}</ul>
      <div class="small dim" style="margin:10px 0 4px">If you moved into…</div>
      <div class="presets" id="gv"><button class="chip ${S.gov === 'none' ? 'on' : ''}" data-g="none">My current field</button>${Object.entries(GOV_BONUS).map(([k, v]) => `<button class="chip ${S.gov === k ? 'on' : ''}" data-g="${k}">${v[0].split(' and ')[0]}</button>`).join('')}</div>
      <div id="gv-out" class="gv-out"></div></div>`;
  const draw = () => {
    const add = S.gov === 'none' ? 0 : GOV_BONUS[S.gov][1], ls2 = P.ls + add, st2 = LifeScore.standing(ls2, P.age);
    $('#gv-out', host).innerHTML = `<div><span class="small dim">Your Life Score</span><b>${fmtN(P.ls)}</b></div><div class="ar">→</div><div><span class="small dim">${add ? 'With the adjustment' : 'No change'}</span><b>${fmtN(ls2)}</b></div>
      <div class="gv-st"><span class="pill tier">${st2.tier}</span> <b>${st2.text}</b> of age ${P.age}${add && st2.top !== P.st.top ? ` <small>(was top ${P.st.top}%)</small>` : ''}</div>`;
  };
  $$('#gv .chip', host).forEach(b => b.onclick = () => { S.gov = b.dataset.g; $$('#gv .chip', host).forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
}

/* ---------- the closing screen ---------- */
function renderClosing(root, S) {
  const P = App.plan, ctx = P.ctx, R = P.report || {}, me = socProfile(), M = R.M || {};
  const ls = M.ls, st = LifeScore.standing(ls || 0, ctx.target);
  const view = h(`<div class="p5c">
    <div class="p5c-tiles">
      <section class="card"><span>Your standing</span><b>${fmtN(me.ls)}</b><small><span class="pill tier">${me.st.tier}</span> ${me.st.text} of age ${me.age}</small></section>
      <section class="card"><span>The life LifeOpt chose for you</span><b>${fmtN(ls || 0)}</b><small>Life Score at ${ctx.target}, ${st.text.toLowerCase()} of your age group</small></section>
      <section class="card"><span>What it left for you</span><b>${fh((M.family || 0) + (M.leisure || 0))}</b><small>a day for family and leisure, ages ${ctx.age0} to ${ctx.target}</small></section>
    </div>
    <section class="closing"><h2>Your future has been optimised.</h2><h2 class="q">Can a society truly be meritocratic when not everyone starts from the same starting line?</h2></section></div>`);
  root.appendChild(view);
  setPrev({ label: 'Back to society', onClick: () => { S.closing = false; render(); } });
  setNext({ label: 'Start again', onClick: restartAll });
}
