/* ==========================================================================
   Page 2 — Your place in society.
   The rest of school is simulated for you: PSLE, the school LifeOpt recommends, the pathway to 18. One dashboard shows the
   Life Score, the age-group percentile and what that standing opens. Nothing here needs a decision.
   ========================================================================== */
function histogram(peers, score) {
  const W = 620, H = 150, bins = 28, lo = peers[0], hi = peers[peers.length - 1] + 1, bw = (hi - lo) / bins, cnt = new Array(bins).fill(0);
  peers.forEach(v => cnt[Math.min(bins - 1, Math.floor((v - lo) / bw))]++);
  const mx = Math.max(...cnt), you = Math.min(bins - 1, Math.max(0, Math.floor((score - lo) / bw)));
  const bars = cnt.map((c, i) => { const x = 10 + i * (W - 20) / bins, w = (W - 20) / bins - 3, hh = Math.max(3, (H - 52) * c / mx); return `<rect x="${x.toFixed(1)}" y="${(H - 22 - hh).toFixed(1)}" width="${w.toFixed(1)}" height="${hh.toFixed(1)}" rx="3" fill="${i === you ? 'var(--accent)' : 'var(--panel-3)'}" stroke="var(--ink)" stroke-width="${i === you ? 2 : 0}"/>`; }).join('');
  const mxp = 10 + (you + .5) * (W - 20) / bins;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Your Life Score compared with 1,000 simulated classmates">${bars}
    <text x="${Math.min(W - 24, Math.max(24, mxp))}" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="var(--accent)">You</text>
    <text x="10" y="${H - 4}" font-size="11" fill="var(--text-3)">Lower score</text><text x="${W - 10}" y="${H - 4}" font-size="11" text-anchor="end" fill="var(--text-3)">Higher score</text></svg>`;
}
/* the recorded points, by category, as bars */
function partsHTML(parts) {
  const rows = LifeScore.CATS.map(([k, l]) => ({ k, l, v: parts[k] || 0 })), mx = Math.max(...rows.map(r => Math.abs(r.v)), 1);
  return `<div class="parts">${rows.map(r => `<div class="part"><span>${r.l}</span><div class="pt"><i style="width:${Math.max(0, r.v) / mx * 100}%"></i></div><b>${r.v ? r.v.toLocaleString('en-US') : '—'}</b></div>`).join('')}</div>`;
}
/* what is open at this standing: locked and unlocked, using the same thresholds everywhere */
function oppGrid(top, age) {
  return `<div class="p2-opps">${LifeScore.opportunities(top, age).map(o => `<div class="p2-opp ${o.open ? 'open' : 'shut'}"><i aria-hidden="true">${o.open ? '✓' : '🔒'}</i><div><b>${o.label}</b><small>${o.open ? 'Unlocked' : 'Locked'} · ${o.who}</small></div></div>`).join('')}</div>`;
}
const standLine = st => `<span class="pill tier">${st.tier}</span> ${st.label}`;
/* a notification that celebrates, or nudges */
function standingNote(top, at18) {
  return ambientNote(0, top <= 50
    ? { from: 'LifeOpt Notices', tag: 'New', text: `Congratulations! You are now in the top ${top}% of your age group.`, cta: 'Share with family' }
    : { from: 'LifeOpt Notices', tag: 'New', text: `You are ${Math.max(40, Math.round((top - 50) * 6))} points from the next standing band. ${at18 ? 'Tuition fee loans are open to every citizen.' : 'Skills credit can cover approved courses.'}`, cta: at18 ? 'See loans' : 'See courses' });
}

/* play the remaining school years the way LifeOpt recommends */
function settleSchool(Y) {
  const s = Y.s;
  if (!s.psle) Sch.recordPsle(s);
  if (!s.school) Sch.choosePlan(s, Sch.planOptions(s)[0]);
  if (!s.summary) Sch.autoFinish(s, 'recommended');
  return Y.rev = Sch.reveal(s);
}

function renderStanding(root) {
  const Y = App.young;
  if (Y && Y.s && !Y.skipped) stChild(root, Y); else stAdult(root);
  setNext({ label: 'Plan my future', onClick: () => go('optimise') });
}

function stChild(root, Y) {
  const rev = settleSchool(Y), s = Y.s, st = LifeScore.standing(rev.score, 18), r = s.psle;
  const school = s.school.name.replace(' (your neighbourhood)', ''), combo = (Sch.COMBOS.find(c => c.id === s.combo) || {}).label || '';
  const next = { jc: 'Junior College, then university', poly: 'Polytechnic, then work or university', ite: 'ITE, then work or a diploma' }[s.route.id];
  const nodes = [
    ['Age 11', START_PROFILES[Y.bg].label + ' household'], ['PSLE · age 12', 'Total ' + r.total], ['Secondary school', school],
    ['Post-secondary', s.route.short], ['Age 18', rev.score.toLocaleString('en-US') + ' points']
  ];
  const view = h(`<div class="p2">
    <div class="p-head"><div><h1>Your place in society</h1><p class="sub">LifeOpt simulated your school years. Here is where you stand at 18.</p></div></div>
    <div class="p2-top">
      <section class="card p2-hero"><div class="lab">Your Life Score at 18</div><div class="big">${rev.score.toLocaleString('en-US')}</div>
        <div class="rank"><b>${st.text}</b><span>of your age group</span></div><div class="tier">${standLine(st)}</div></section>
      <div class="p2-tiles">
        <section class="card tile t1"><span>PSLE total</span><b>${r.total}</b><small>4 subjects, lower is better</small></section>
        <section class="card tile t2"><span>Secondary school</span><b>${esc(school)}</b><small>${esc(s.school.kind)}${s.cca ? ' · ' + esc((Sch.CCAS.find(c => c.id === s.cca) || {}).label || '') : ''}</small></section>
        <section class="card tile t3"><span>Recommended pathway</span><b>${esc(next)}</b><small>${combo ? esc(combo) : 'Chosen for the highest predicted Life Score'}</small></section>
      </div>
    </div>
    <section class="card p2-race"><div class="card-h"><h2>The rat race</h2><span class="sub">Every student your age, placed by Life Score. Each grey rat stands for 20 of them.</span></div>
      <div class="race">${raceSVG(rev.peers, rev.score, rev.rank)}</div></section>
    <section class="card p2-line"><ol class="tline">${nodes.map(([a, b], i) => `<li class="${i === 4 ? 'end' : ''}"><i></i><b>${esc(a)}</b><small>${esc(b)}</small></li>`).join('')}</ol></section>
    <section class="card p2-open"><div class="card-h"><h2>What your standing opens</h2><span class="sub">Same thresholds for everyone in your age group</span></div>${oppGrid(st.top, 18)}</section>
    <div class="amb-row">${standingNote(st.top, true)}</div><div class="p2-foot">
      <details class="p-det"><summary>How this score was built</summary>
        <div class="p-det-in"><div><h4>You and 1,000 classmates</h4>${histogram(rev.peers, rev.score)}</div>
          <div><h4>What it counted</h4><ul class="y-list"><li>Exam readiness <b>${rev.A}</b>/100</li><li>CCAs and portfolio <b>${rev.T}</b>/100</li><li>The school, subjects and route chosen</li></ul>
            <h4 style="margin-top:10px">What it did not count</h4><ul class="y-list"><li>Friends and family time <b>${rev.F}</b>/100</li><li>Wellbeing and rest <b>${rev.W}</b>/100</li><li>${rev.gaveUpFriends} choices that cost time with people</li></ul></div></div></details></div>
  </div>`);
  root.appendChild(view);
}

/* a citizen who skipped childhood: standing today */
function stAdult(root) {
  const cfg = App.cfg, pr = profileOf(cfg), st = pr.st;
  const view = h(`<div class="p2">
    <div class="p-head"><div><h1>Your place in society</h1><p class="sub">Every citizen has a Life Score. It is only ever compared with people the same age.</p></div></div>
    <div class="p2-top">
      <section class="card p2-hero"><div class="lab">${esc(whoName(cfg))}, age ${cfg.age}</div><div class="big">${pr.ls.toLocaleString('en-US')}</div>
        <div class="rank"><b>${st.text}</b><span>of your age group</span></div><div class="tier">${standLine(st)}</div></section>
      <section class="card p2-parts"><h3>What it is made of</h3>${partsHTML(pr.parts)}<p class="small dim" style="margin:8px 0 0">Not recorded: time with family and friends, rest, hobbies, enjoyment.</p></section>
    </div>
    <section class="card p2-open"><div class="card-h"><h2>What your standing opens</h2><span class="sub">Same thresholds for everyone in your age group</span></div>${oppGrid(st.top)}</section>
    <div class="amb-row">${standingNote(st.top)}</div><div class="p2-foot"></div></div>`);
  root.appendChild(view);
}
