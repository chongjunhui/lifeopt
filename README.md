# LIFEOPT — Life, Subject to Constraints

**Live: https://chongjunhui.github.io/lifeopt/**

A speculative-design prototype set in Singapore, 2050. LifeOpt is a friendly, helpful life-planning product. Everything is recorded, everyone is quantified, and every future can be optimised. The critique is meant to emerge from using it, not from how it looks.
*"Your circumstances are given. Your future is a decision."*

> Central question: if we could calculate the optimal way to live, would we still want the freedom to live otherwise?

This is a **speculative simulation, not a validated life-planning tool**. All coefficients are fictional and nothing here is advice.

## Run it locally

No install, server or network is needed. Open `lifeopt.html` (or `dist/lifeopt.html`) in any modern browser. It works offline and sends nothing anywhere.

To rebuild from source (Python 3 only):

```
python3 build.py          # writes dist/lifeopt.html
node tests/t1.js          # engine plans for the sample characters
node tests/t2.js          # local-optimality check of the solver
node tests/t4.js          # growing-up model
node tests/t5.js          # Life Score consistency and determinism
python3 tests/e2e5.py        # Playwright walk of the four pages (env W, H, THEME=pop|light|dark, PROFILE=low|middle|high)
python3 tests/e2e5_logic.py  # Life Score consistency, background effects, the 25-to-35 ladder, reoptimisation
```

## The journey (about 3 minutes)

Four pages, a fixed Previous / Next bar, one primary action per page, and a progress indicator at the top. State is kept when you go back, every stage can be revisited, and *Restart* is one click. `#profile=low|middle|high` in the address opens a fixed profile for demos.

0. **Start page.** LifeOpt's welcome screen (not numbered): the Life Score in one paragraph, and the avatar card where you choose a background (random, lower, middle or higher income) before *Begin at age 11*. Once the story starts the background is locked; *Restart* comes back here to choose again, and the logo returns here.
1. **Growing up with numbers.** The background chosen on the start page is shown, fixed (lower, middle or higher household income; average ability; moderate support). Four steps: (1) lunch two weeks before PSLE, chicken rice next to the library versus pizza with friends at the mall; (2) PSLE results, then LifeOpt’s plan for secondary school and CCA (best school + Robotics) against your own way (neighbourhood school + football); ages 13 to 15 are filled in by LifeOpt; (3) dinner at your desk versus dinner at Grandma’s, three weeks before O-Levels; (4) O-Level results. The ranking stays locked until 18: page 2 reveals your rank among 1,000 students your age, with a cartoon rat race whose finish line keeps moving. Every option shows Life Score points, cost, LifeOpt’s falsely precise reasoning and, for meals, the revision time it gives or takes. The recommended option is drawn large; the other is shrunk and faded.
2. **Your place in society.** The rest of school (pathway after O-Levels, to 18) is simulated. One dashboard: Life Score at 18, age-group percentile, PSLE, recommended school and pathway, a five-point timeline, and what your standing unlocks or locks.
3. **Optimise your future.** You are 25 with a Bachelor of Engineering, the same for every background. Your rank carries over from 18 and is moved by the money you graduate with (a $20,000 or $8,000 study loan, or family savings). Employers shortlist by Life Score, so that rank decides the first job: a graduate programme at a leading firm (top 10%, $5,600), a large firm (top 35%, $4,900), a small firm (top 60%, $4,300) or assistant engineer at a contractor ($3,700). A better job pays more and promotes sooner, so the gap widens. LifeOpt does not ask what you want. One screen shows every age from 25 to 35 with the goals LifeOpt sets for the highest Life Score (promotions, clearing the loan, the Fundamentals of Engineering exam, Professional Engineer registration, the $180,000 home deposit, a part-time master’s), the daily routine and savings for that year, and your Life Score and rank in your age group. Beside it: your score against the moving top-10% and top-half lines; “Want something else?”, where you pick a wish (learn to drive, the guitar, a month of travel, a dance group) and LifeOpt replays the plan with it in each year from 25 to 34 and writes it into the age where it costs the fewest Life Score points by 35; and what the max-score life costs in hours.
4. **The optimised society.** A national digital ID card (a fictional lookalike of a government ID app) showing your Life Score and who has checked it, then: home loan (the same $400,000 loan at an interest rate set by your Life Score tier), employment (one Talent Gateway listing) and government (a National Life Score Adjustment) on one page, then a closing screen: *Your future has been optimised. Can a society truly be meritocratic when not everyone starts from the same starting line?* Ads and notices are scattered through the other pages.

The *Methodology* link in the top bar documents every model and fictional assumption.

## What is real and what is fictional

**Calculated.** The planner maximises `Z = Σₜ δᵗ Σᵢ wᵢ fᵢ(xₜ, sₜ)` over up to 16 periods × 12 decision variables (daily time plus money splits) with exact time and budget constraints, by projected gradient ascent. It is deterministic. Goals are checked after the solve and never alter it. Reoptimisation after the care event re-solves only the remaining years.

**Fictional.** The Life Score weights and reference population, the school and cohort model, the circumstance coefficients (`BETA` in `src/engine.js`), stock dynamics, the society artefacts and every figure shown in them.

**Three separate things.** *Circumstances* are given. *Objectives* are what the optimiser maximises. The *Life Score* is what the system records. On page 3 LifeOpt sets the objectives itself, to chase the Life Score; on page 4 you can put your own back.

## Layout

```
src/engine.js          optimisation engine and life model (unchanged core)
src/content.js         options, citizens, copy
src/school.js          growing-up model: decisions, PSLE, schools, 12–18 summary
src/lifescore.js       the Life Score: points, age-adjusted standing, tiers, opportunities
src/goals.js           goals, presets and goal checks
src/ambient.js         ordinary-sounding notices and ads
src/charts.js          hand-built SVG charts
src/app-core.js        state, router, shared UI, methodology panel
src/page-intro.js      start page: the welcome screen before page 1
src/page-young.js      Page 1: growing up with numbers
src/page-standing.js   Page 2: your place in society
src/page-optimise.js   Page 3: optimise your future (you at 25, the 25-to-35 goal ladder)
src/page-society.js    Page 4: the optimised society and the closing screen
src/styles.css         themes: Pop (default), Light, Dark
build.py               bundles everything into dist/lifeopt.html
legacy/                the previous version (simulation events, adherence, old society pages and tests)
tests/                 engine, model, consistency and browser tests
```

## Themes

Pop (default: pink, yellow and purple, chunky outlines), Light and Dark, switched from the top bar.

## Live presenter (for the 7-minute talk)

`dist/lifeopt-presenter.html` is a single offline file: 10 slides with speaker notes and timings, and the real LifeOpt embedded beside the talking points. Rebuild it after any app change with `python3 presenter/build_presenter.py` (it embeds `dist/lifeopt.html`).

- **Keys:** → / Space / PgDn next, ← / PgUp back, **N** notes, **F** full-screen app, **R** restart app, **P** presenter window (notes + clock on a second screen), **T** timer, **H** hide the bar, **?** help.
- The five demo slides keep the app in step. Jump ahead and LifeOpt plays itself forward with its recommended choices; go back and it returns to that page. Arrow keys also work while the app has focus.
- The app is shown at a fixed 1440-px-wide viewport, scaled to fit, so each page keeps its one-screen layout.
- Test: `python3 tests/presenter_test.py` and `python3 tests/presenter_test2.py`.
