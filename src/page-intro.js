/* ==========================================================================
   Start page — the LifeOpt welcome screen, before page 1.
   Told in LifeOpt's own voice: the Life Score, the avatar card where you choose your background, and a button
   to begin at age 11. Once the story has started the background is locked until Restart.
   It is not one of the four numbered pages; Next (or "Begin at age 11") goes to page 1.
   ========================================================================== */
function renderIntro(root) {
  if (!App.young) App.young = newYoung();
  const Y = App.young, started = storyStarted(Y);
  const view = h(`<div class="p0">
    <section class="p0-hero">
      <div class="p0-copy">
        <span class="p0-kick">Singapore, 2050</span>
        <h1>Every decision has a score.</h1>
        <p>Every citizen has a <b>Life Score</b>: one number, built from your exams, schools, work and savings, and compared only with people your age.
          Schools, employers and housing all read it. <b>LifeOpt</b> reads it for you, and recommends the choice that earns the most.</p>
        <div class="p0-cta"><button class="btn lg p0-go" id="intro-start">${started ? 'Continue your story →' : 'Begin at age 11 →'}</button><span>${started ? 'Your background is fixed for this story.' : 'Choose your background, or let LifeOpt assign one. It cannot be changed once you begin.'}</span></div>
      </div>
      ${profileCardHTML(Y, 11, true)}
    </section>
  </div>`);
  root.appendChild(view);
  mountKid($('#y-av', view))({ emoji: '🎒', size: .8, text: 'Hi! I’m <b>11</b>. What will my score be?' });
  if (!started) $$('.demo-sel .chip', view).forEach(b => b.onclick = () => { resetFrom(newYoung(b.dataset.s)); render(); });
  $('#intro-start', view).onclick = () => go('young');
  setNext({ label: 'Begin', onClick: () => go('young') });
}
