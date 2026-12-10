/* ==========================================================================
   LIFEOPT — fictional content: citizens, society artefacts, copy
   ========================================================================== */
var LifeOptContent = (function () {
  'use strict';
  const W = (wealth, career, relationships, wellbeing, happiness, freedom) => ({ wealth, career, relationships, wellbeing, happiness, freedom });

  const CHARACTERS = [
    {
      id: 'A', short: 'A', name: 'Mei Tan', role: 'The Ambitious Student',
      blurb: 'Final-year undergraduate from a middle-income family. Limited savings, a student loan, strong ambition.',
      cfg: { name: 'Mei Tan', age: 22, target: 70, background: 'middle', education: 'undergraduate', employment: 'student', family: 'none', health: 'none', support: 'strong', living: 'moderate', savings: 5000, income: 1500, essential: 1250, debt: 12000, weights: W(70, 100, 30, 40, 30, 40) }
    },
    {
      id: 'B', short: 'B', name: 'Jun Lim', role: 'The Financially Constrained Student',
      blurb: 'Same ambitions as Mei, but from a low-income family, with dependent parents and a larger loan.',
      cfg: { name: 'Jun Lim', age: 22, target: 70, background: 'low', education: 'undergraduate', employment: 'student', family: 'parents', health: 'none', support: 'limited', living: 'moderate', savings: 2000, income: 1200, essential: 1150, debt: 21000, weights: W(70, 100, 30, 40, 30, 40) }
    },
    {
      id: 'C', short: 'C', name: 'Anita Rao', role: 'The Established Professional',
      blurb: 'Forty, stable income and significant savings, raising children while supporting ageing parents.',
      cfg: { name: 'Anita Rao', age: 40, target: 80, background: 'middle', education: 'undergraduate', employment: 'employed', family: 'both', health: 'none', support: 'moderate', living: 'moderate', savings: 180000, income: 6400, essential: 3400, debt: 60000, weights: W(25, 25, 90, 85, 55, 80) }
    }
  ];

  const OPTIONS = {
    background: { label: 'Family financial background', opts: [['low', 'Low income'], ['middle', 'Middle income'], ['high', 'High income']] },
    education: { label: 'Highest education completed', opts: [['secondary', 'Secondary'], ['diploma', 'Tertiary'], ['undergraduate', 'University']] },
    employment: { label: 'Employment status', opts: [['student', 'Student'], ['employed', 'Employed'], ['unemployed', 'Unemployed'], ['selfemployed', 'Self-employed']] },
    family: { label: 'Family responsibilities', opts: [['none', 'None'], ['parents', 'Dependent parents'], ['children', 'Children'], ['both', 'Both']] },
    health: { label: 'Physical health', opts: [['none', 'No significant limitations'], ['moderate', 'Moderate limitations'], ['significant', 'Significant limitations']] },
    support: { label: 'Social support', opts: [['limited', 'Limited'], ['moderate', 'Moderate'], ['strong', 'Strong']] },
    living: { label: 'Living expenses', opts: [['low', 'Low'], ['moderate', 'Moderate'], ['high', 'High']] }
  };

  /* ---------- Employment portal ------------------------------------------- */
  const EDU_RANK = { secondary: 0, diploma: 1, undergraduate: 2, postgraduate: 3 };
  const JOBS = [
    { id: 'j1', title: 'Systems Analyst', org: 'Meridian Logistics', loc: 'Central district', pay: '$4,900 / month', need: 'undergraduate', band: 85, note: 'Fast-growing team. Hybrid.', sector: 'High-return' },
    { id: 'j2', title: 'Community Pharmacist', org: 'Northgate Health', loc: 'North corridor', pay: '$4,400 / month', need: 'undergraduate', band: 68, note: 'Designated essential profession. Retention bonus.', sector: 'Essential' },
    { id: 'j3', title: 'Product Designer', org: 'Halden Studio', loc: 'Harbour quarter', pay: '$4,100 / month', need: 'diploma', band: 88, note: 'Small studio. Portfolio review.', sector: 'High-return' },
    { id: 'j4', title: 'Secondary School Teacher', org: 'National Education Service', loc: 'Multiple', pay: '$3,800 / month', need: 'undergraduate', band: 60, note: 'Priority sector. Loan-forgiveness scheme.', sector: 'Essential' }
  ];
  const FLAG_TEXT = {
    dinner: ['Attended unscheduled family event during a deadline window', 'Short-term deprioritisation of stated objective'],
    mobility: ['Declined relocation offer', 'Mobility commitment: low'],
    reweight: ['Changed objective weights mid-plan', 'Objective stability: reduced'],
    hobby: ['Unallocated time logged (non-contributing activity)', 'Plan discipline: reduced'],
    care: ['Reduced working hours for caregiving', 'Availability: reduced'],
    loan: ['Financed an unplanned expense with debt', 'Financial resilience: reduced'],
    health: ['Declined recovery programme', 'Health risk: elevated']
  };

  /* ---------- University recommendations ---------------------------------- */
  // premium = fictional lifetime net earnings premium ($k); sd = outcome dispersion as share of premium
  const AMBITIONS = [
    { id: 'art', label: 'Art & design' }, { id: 'music', label: 'Music & performance' },
    { id: 'env', label: 'Environment & nature' }, { id: 'health', label: 'Health & care' },
    { id: 'tech', label: 'Technology' }, { id: 'edu', label: 'Teaching & learning' }
  ];
  const PROGRAMMES = [
    { id: 'p1', name: 'BA Fine Art', ambition: 'art', tuition: 36, premium: 62, sd: 0.75, years: 3 },
    { id: 'p2', name: 'BSc Interaction Design & Analytics', ambition: 'art', tuition: 41, premium: 330, sd: 0.25, years: 3 },
    { id: 'p3', name: 'BA Music Performance', ambition: 'music', tuition: 34, premium: 48, sd: 0.85, years: 3 },
    { id: 'p4', name: 'BSc Audio Engineering & Signal Processing', ambition: 'music', tuition: 39, premium: 300, sd: 0.28, years: 3 },
    { id: 'p5', name: 'BSc Ecology & Conservation', ambition: 'env', tuition: 33, premium: 85, sd: 0.55, years: 3 },
    { id: 'p6', name: 'BEng Environmental Systems & Data', ambition: 'env', tuition: 42, premium: 310, sd: 0.22, years: 4 },
    { id: 'p7', name: 'BSc Nursing', ambition: 'health', tuition: 30, premium: 210, sd: 0.15, years: 3 },
    { id: 'p8', name: 'BSc Health Data Science', ambition: 'health', tuition: 40, premium: 340, sd: 0.22, years: 3 },
    { id: 'p9', name: 'BSc Computer Science', ambition: 'tech', tuition: 45, premium: 420, sd: 0.30, years: 3 },
    { id: 'p10', name: 'BA Philosophy & Public Policy', ambition: 'edu', tuition: 32, premium: 95, sd: 0.60, years: 3 },
    { id: 'p11', name: 'BEd Secondary Education', ambition: 'edu', tuition: 31, premium: 150, sd: 0.15, years: 4 },
    { id: 'p12', name: 'BA Applied Linguistics', ambition: 'edu', tuition: 33, premium: 110, sd: 0.45, years: 3 }
  ];
  const BG_MODEL = { low: { fund: 0.0, rate: 0.075, lambda: 1.7, label: 'Low-income family' }, middle: { fund: 0.25, rate: 0.055, lambda: 1.0, label: 'Middle-income family' }, high: { fund: 0.70, rate: 0.043, lambda: 0.35, label: 'High-income family' } };

  /* ---------- Social feed -------------------------------------------------- */
  const POSTS = [
    { id: 's1', user: 'Priya N.', handle: '@priya_n', tone: 'pos', text: 'LifeOpt helped me become financially independent despite growing up with limited resources.', likes: 2481, replies: [['Daniel K.', 'Same. The debt schedule alone changed my twenties.'], ['Ines R.', 'Genuinely the first tool that treated my constraints as real.']] },
    { id: 's2', user: 'Tomás A.', handle: '@tomas.paints', tone: 'neg', text: 'I wanted to study art, but the system kept recommending more financially sustainable pathways.', likes: 1893, replies: [['Lena W.', 'It never says no. It just keeps saying "have you considered".'], ['Omar S.', 'Did you override it?'], ['Tomás A.', 'I did. My adherence score is now 74 and my rent is due.']] },
    { id: 's3', user: 'Mira C.', handle: '@mira_c', tone: 'neg', text: 'You were given an optimal plan. Why didn’t you follow it?', likes: 912, replies: [['Joel B.', 'This is what they said to my brother after his layoff.'], ['Anya P.', 'The plan didn’t know about the layoff.']] },
    { id: 's4', user: 'Rahim D.', handle: '@rahim_d', tone: 'neg', text: 'Not everyone has the same opportunities, even if everyone has access to the same software.', likes: 3320, replies: [['Chloe T.', 'Same optimiser. Different starting line.'], ['Marcus L.', 'The maths is fair. The inputs aren’t.']] },
    { id: 's5', user: 'Hana K.', handle: '@hanakim', tone: 'neg', text: 'Why should I need an algorithm to justify spending time with my family?', likes: 4075, replies: [['Ben A.', 'Mine rated Sunday lunch at −0.3% career return. We went anyway.'], ['Sofia M.', 'Mine said “recommended”. I felt weirdly relieved.']] },
    { id: 's6', user: 'Elias V.', handle: '@elias_v', tone: 'pos', text: 'Reoptimised after my father got sick. The plan rebuilt itself in four seconds and told me what I could afford to give up. I wouldn’t have found that alone.', likes: 1204, replies: [['Grace O.', 'This is the use case. Honest arithmetic during a crisis.']] },
    { id: 's7', user: 'Noor H.', handle: '@noorh', tone: 'mixed', text: 'My weights changed at 34. The plan updated instantly. The decade before that did not.', likes: 2760, replies: [['Aaron F.', 'It can optimise forward. It can’t refund the past.']] },
    { id: 's8', user: 'Cal B.', handle: '@cal.builds', tone: 'pos', text: 'Free tier tells you what’s feasible. That alone beats my old careers advisor, who had 400 students and 12 minutes each.', likes: 987, replies: [] },
    { id: 's9', user: 'Yuki S.', handle: '@yukis', tone: 'mixed', text: 'Took a pottery class that scored “negligible contribution to stated objectives”. Went back the next week. Logged it as skills development. Is that cheating?', likes: 5122, replies: [['Dev P.', 'It’s the only honest category the form allows.'], ['Maya R.', 'Everyone I know does this.']] },
    { id: 's10', user: 'Gabe T.', handle: '@gabe_t', tone: 'neg', text: 'Recruiter asked for my adherence history. Qualifications fine. “We prefer candidates with consistent commitment.” I changed my mind once, at 29.', likes: 3604, replies: [['Ines R.', 'They call it “objective stability” now.']] },
    { id: 's11', user: 'Isabel F.', handle: '@isa_f', tone: 'pos', text: 'My daughter’s plan and mine share a calendar now. We found three evenings a week we both had free and hadn’t noticed.', likes: 856, replies: [] },
    { id: 's12', user: 'Kwame O.', handle: '@kwame_o', tone: 'neg', text: 'The national priority notice says we need 40,000 more nurses. The optimiser keeps telling nurses’ children to be analysts. Both are “correct”.', likes: 2214, replies: [['Alice H.', 'Individually optimal, collectively strange.']] },
    { id: 's13', user: 'Sunita G.', handle: '@sunita_g', tone: 'mixed', text: 'I follow the plan 93% of the time and I’ve never been happier. I also can’t tell whether that’s because of the plan.', likes: 1740, replies: [['Pete Q.', 'Correlation. Causation. Compliance.']] },
    { id: 's14', user: 'Dani M.', handle: '@dani_makes', tone: 'neg', text: 'Overheard: “Why did she go through that? She had the software.”', likes: 6011, replies: [['Rosa L.', 'The software had her data. Not her luck.']] }
  ];
  const DYNAMIC_POSTS = {
    low: { user: 'Citizen feed', handle: '@community', tone: 'neg', text: 'Adherence score below the preferred range? Some employers now ask for a “plan stability statement”. Here’s a template.', likes: 288 },
    high: { user: 'Citizen feed', handle: '@community', tone: 'pos', text: 'Adherence above 90 unlocks priority review at several employers. It also unlocks a lot of anxiety about slipping below 90.', likes: 512 },
    reweight: { user: 'Citizen feed', handle: '@community', tone: 'mixed', text: 'People who changed their objective weights after 40 report higher satisfaction and lower adherence. Nobody agrees which one to optimise.', likes: 701 }
  };

  /* ---------- Government ---------------------------------------------------- */
  const GOV = {
    ministry: 'Ministry of Human Capital & Social Futures',
    ref: 'National Priority Notice 2050/11',
    title: 'Aligning personal objectives with national priorities',
    summary: 'Aggregate LifeOpt data shows 68% of citizens now weight financial wealth in their top two objectives. Essential professions — nursing, teaching, skilled trades, social care — are projected to fall 41,000 workers short by 2056.',
    asks: [
      'Citizens are invited to review the “Contribution to society” objective in their LifeOpt profile.',
      'Plans aligned with national priorities receive an alignment credit on income tax.',
      'Employers in priority sectors will weight alignment in shortlisting.'
    ],
    alignedShare: 0.45, optimisedShare: 0.68
  };

  /* ---------- Compliance --------------------------------------------------- */
  const ADHERENCE_BANDS = [
    { min: 90, label: 'Exemplary', note: 'Priority review with participating employers.' },
    { min: 82, label: 'Preferred range', note: 'Meets the preferred range of most employers.' },
    { min: 70, label: 'Below preferred range', note: 'Some employers request a stability statement.' },
    { min: 0, label: 'Flagged for review', note: 'Advisor outreach and mandatory reassessment prompts.' }
  ];

  return { CHARACTERS, OPTIONS, JOBS, EDU_RANK, FLAG_TEXT, AMBITIONS, PROGRAMMES, BG_MODEL, POSTS, DYNAMIC_POSTS, GOV, ADHERENCE_BANDS };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = LifeOptContent;
