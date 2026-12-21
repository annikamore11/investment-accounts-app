import { ROTH_IRA_ANNUAL_LIMIT, RETIREMENT_GOAL_PERCENT } from '@/utils/retirementMath'

// Plain-English definitions for every account and piece of jargon the app
// uses, written once and read from two places: the Plain English page
// (GlossaryPage.jsx) and the inline popovers in the step questions
// (ui/GlossaryTerm.jsx). They used to be hand-written into the JSX of
// whichever step happened to mention the word first, which meant three
// definitions existed in the whole app and none of them agreed on a voice.
//
// Two of these ("Interest", "Stocks and bonds") are recovered from the old
// section intro screens, which stopped being reachable when topic pages
// replaced the click-through wizard.
//
// Each entry is deliberately two short paragraphs: `what` says what the
// thing is, `why` says what it does for the person reading. Anything
// longer stops being read on a phone.

const money = (value) => `$${value.toLocaleString('en-US')}`

export const GLOSSARY_GROUPS = [
  {
    id: 'accounts',
    title: 'The accounts',
    blurb: 'Four places your money can sit. Each one is good at a different job.',
    terms: [
      {
        id: 'emergency-fund',
        term: 'Emergency fund',
        what: 'Cash you keep for the things that go wrong — a car repair, a vet bill, a month between jobs. Usually three to six months of what you spend in a typical month, somewhere you can reach it the same day.',
        why: 'It is the difference between a bad week and a year of debt. Without one, a $900 car repair goes on a credit card at 24% and follows you around. It also means you never have to sell your investments at the worst possible moment to cover a surprise.',
      },
      {
        id: '401k',
        term: '401(k)',
        aka: 'Called a 403(b) or a 457 if you work for a school, hospital or government. Same idea.',
        what: 'A retirement account that comes through your job. You pick a percentage of your pay, your employer takes it out before it ever reaches your bank account, and it buys investments you choose from the list your plan offers.',
        why: 'Most employers add money of their own on top of yours, which exists nowhere else — see employer match. The money also leaves your pay before you see it, so saving stops depending on you remembering to.',
      },
      {
        id: 'roth-ira',
        term: 'Roth IRA',
        what: `A retirement account you open yourself, at a bank or brokerage. Your employer has nothing to do with it and it stays yours when you change jobs. You can add up to ${money(ROTH_IRA_ANNUAL_LIMIT)} a year, a little more once you are 50.`,
        why: 'You pay the tax on the way in and never again — decades of growth come out tax-free. And you can take back the money you put in at any time, for any reason, without a penalty, which makes it much less of a one-way door than it sounds.',
      },
      {
        id: 'brokerage',
        term: 'Brokerage account',
        aka: 'Also called a taxable account, or just “investing”.',
        what: 'An ordinary investment account with none of the retirement rules attached. Money goes in, buys investments, and comes out whenever you want it.',
        why: 'This is where money goes when you want it to grow but will need it before you retire — a deposit on a house, a sabbatical, a wedding. There is no tax break going in and you owe tax on what it earns, but there is also no age you have to wait for.',
      },
      {
        id: 'hysa',
        term: 'High-yield savings account',
        aka: 'Often shortened to HYSA.',
        what: 'A savings account that usually pays more interest than regular savings. Eligible deposits at federally insured banks and credit unions have protection up to coverage limits.',
        why: 'Compare the annual percentage yield (APY), fees and transfer times. A money market fund like Fidelity’s SPAXX is an investment that can lose value and has no deposit insurance.',
      },
    ],
  },
  {
    id: 'growth',
    title: 'How money grows',
    blurb: 'How savings and investments can grow over time.',
    terms: [
      {
        id: 'investing',
        term: 'Investing',
        what: 'Investing means buying assets like stocks or bonds. They can rise in value or pay you income. When you reinvest what you earn, those earnings can grow too.',
        why: 'Imagine saving for a down payment. If you need the money next spring, a market drop could leave you short. If your move is years away and the date is flexible, you may have more time to wait out a drop. You can still lose money.',
      },
      {
        id: 'interest',
        term: 'Interest',
        what: 'What a bank or brokerage pays you for keeping your money with them. It is not really sitting in a vault — they lend and invest it, and interest is what they pay for the privilege.',
        why: '$100 in an account paying 5% is $105 a year later. Small on $100, but it is the whole reason cash belongs in the right account: the same money, in two different accounts, can earn nothing or several percent.',
      },
      {
        id: 'stocks-bonds',
        term: 'Stocks and bonds',
        what: 'Stocks are small pieces of ownership in companies. Bonds are loans you make to a government or a company, which pay you interest along the way and hand your money back at the end.',
        why: 'Stocks grow the most over long stretches and fall the hardest in bad years. Bonds do neither — they are the steadying hand. Most people hold both, weighted towards stocks while retirement is decades off and towards bonds as it comes close.',
      },
      {
        id: 'index-fund',
        term: 'Index fund',
        what: 'One purchase that buys a sliver of hundreds or thousands of companies at once, instead of you picking them yourself.',
        why: 'You never have to be right about any single company — if one collapses it is a rounding error. Picking individual stocks is a job; an index fund is a decision you make once and leave alone.',
      },
      {
        id: 'compounding',
        term: 'Compounding',
        what: 'Your returns start earning returns of their own. In year one you earn on what you put in; in year two you earn on your money and on last year’s earnings together.',
        why: 'This is why starting early beats saving harder later. Put aside $200 a month for forty years and, in an average 7% year, roughly $96,000 of your own money turns into something near half a million — the rest is growth earning on growth.',
      },
    ],
  },
  {
    id: 'tax',
    title: 'The tax words',
    blurb: 'Nearly all of this is one question: do you pay tax now, or later?',
    terms: [
      {
        id: 'roth-vs-traditional',
        term: 'Roth vs traditional',
        aka: '“Roth money” means money on the Roth side of an account.',
        what: 'Two ways to get the same tax break at different times. Traditional means the money goes in before tax and you pay tax when you take it out. Roth means you pay the tax now and take it out tax-free, growth and all.',
        why: 'Roth costs more from this month’s paycheck, because the tax comes out first. What you get for it is that nothing it earns between now and retirement is ever taxed. Early in a career, when your pay and tax rate are lower than they will be, that is usually the better side of the trade.',
      },
      {
        id: 'gross-vs-take-home',
        term: 'Gross pay vs take-home pay',
        what: 'Gross is what you are paid before anything comes out of it. Take-home is what actually lands in your bank account, after tax and deductions.',
        why: `Both matter, for different things. Your budget runs on take-home, but retirement contributions are set as a percentage of gross — so a ${RETIREMENT_GOAL_PERCENT}% savings goal is ${RETIREMENT_GOAL_PERCENT}% of the bigger number, not the one you actually see.`,
      },
    ],
  },
  {
    id: 'debt',
    title: 'What debt costs',
    blurb: 'The two numbers the Budget section asks you for, and what they decide.',
    terms: [
      {
        id: 'apr',
        term: 'APR',
        aka: 'Short for annual percentage rate.',
        what: 'The yearly price of money you have borrowed, as a percentage of what you still owe. A card at 24% APR adds roughly 2% of your balance every month, on top of the balance itself.',
        why: 'It is the number that decides what to clear first. Debt costing more than about 7–8% a year takes more from you than investing is likely to hand back, which is why this gets asked before anything suggests investing a spare dollar.',
      },
      {
        id: 'minimum-payment',
        term: 'Minimum payment',
        what: 'The smallest sum a lender will take in a month without calling the account late. On a credit card it is often around 2% of what you owe.',
        why: 'Paying only this is what makes a balance last for years: nearly all of it goes on interest and barely touches what you actually borrowed. It keeps the account in good standing. It does not get you out of debt.',
      },
    ],
  },
  {
    id: 'work',
    title: 'Words your employer uses',
    blurb: 'Two terms buried in your benefits paperwork that are worth real money.',
    terms: [
      {
        id: 'employer-match',
        term: 'Employer match',
        what: 'Money your employer adds to your 401(k) because you added some. A common shape is “we match the first 5% of your pay you put in”, so contributing 5% quietly becomes 10%.',
        why: 'It is the closest thing to free money in any of this — an instant 100% return before the investments have done anything at all. Contributing less than your match allows leaves part of your salary unclaimed.',
      },
      {
        id: 'vesting',
        term: 'Vesting',
        what: 'The waiting period before your employer’s contributions are properly yours. Your own money is yours from day one; theirs can come with a clock on it, often a few years.',
        why: 'It only matters if you are thinking about leaving — and then it matters a lot. Worth checking the date before you hand in your notice, because a few weeks can change what you walk away with.',
      },
    ],
  },
]

export const GLOSSARY_TERMS = GLOSSARY_GROUPS.flatMap(({ terms }) => terms)

export const getGlossaryEntry = (id) => GLOSSARY_TERMS.find((entry) => entry.id === id)

// One sentence per section, shown under its title, saying what the section
// is actually about before it asks for anything — plus the term in the
// glossary that carries the full answer.
//
// Deliberately not a list of every relevant word: a row of jargon at the
// foot of a page is a dump, not an explanation. The rest of the vocabulary
// is met inline, where it comes up, through the GlossaryTerm component.
export const SECTION_INTROS = {
  budget: {
    sentence: 'Everything here is built from two numbers: what you are paid, and what actually lands in your account.',
    termId: 'gross-vs-take-home',
  },
  emergencyFund: {
    sentence: 'Cash kept in savings for the things that go wrong — usually three to six months of what you spend in a month.',
    termId: 'emergency-fund',
  },
  retirement: {
    sentence: 'Two accounts do most of the work: a 401(k) that comes through your job, and a Roth IRA you open yourself.',
    termId: '401k',
  },
  investing: {
    sentence: 'Investing can help your money grow toward goals beyond retirement, but your investments can also lose value.',
    termId: 'investing',
  },
}

export const getSectionIntro = (sectionId) => {
  const intro = SECTION_INTROS[sectionId]
  if (!intro || !getGlossaryEntry(intro.termId)) return null
  return intro
}
