/* ==========================================================================
   Everyday life in 2050: small notices, offers and posts that appear around the app.
   They are written to sound like ordinary services in this world.
   ========================================================================== */
const AMBIENT = {
  young: { from: 'BrightPath Tuition', tag: 'Sponsored', text: 'Give your child a head start. Maximise their Life Score before PSLE.', cta: 'See packages' },
  partner: { from: 'LifeMatch', tag: 'Sponsored', text: 'Is your partner compatible with your long-term objectives? Compare plans in two minutes.', cta: 'Compare plans' },
  job: { from: 'LifeOpt Career', tag: 'Tip', text: 'Before accepting your next job, check its impact on your optimal future.', cta: 'Check an offer' },
  care: { from: 'Care Partners', tag: 'Sponsored', text: 'Looking after someone at home? Verified carers, matched to your plan and your budget.', cta: 'Find a carer' },
  prime: { from: 'LifeOpt Plus', tag: 'Offer', text: 'Weekly reoptimisation, employer-ready score reports and priority support.', cta: 'Try for 30 days' }
};
/* a small notice card. kind: a key of AMBIENT, or a custom {from, tag, text, cta} */
function ambientNote(kind, custom) {
  const a = custom || AMBIENT[kind]; if (!a) return '';
  return `<aside class="amb" aria-label="Notice"><div class="amb-h"><b>${esc(a.from)}</b><span>${esc(a.tag)}</span></div><p>${a.text}</p>${a.cta ? `<button class="btn sm" data-amb="${esc(a.cta)}">${esc(a.cta)}</button>` : ''}</aside>`;
}
function bindAmbient() {
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-amb]'); if (!b) return;
    b.textContent = 'Saved to your notices'; b.disabled = true;
  });
}
