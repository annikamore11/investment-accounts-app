'use client'

import { ArrowRight, RefreshCw } from 'lucide-react'

const money = (amount) => `$${Math.round(amount || 0).toLocaleString()}`

// Shown on the Budget page when an answer given *somewhere else* has moved
// one of its figures. The pay figures and what's free at the end are all
// worked out live from whichever number the person gave us (see
// getMoneyFlow in utils/budgetMath.js), which is what lets them improve as
// the journey goes on — but a number that changes quietly behind somebody's
// back is worse than one that was never refined. So this says what moved,
// by how much, and which answer moved it, and stays until acknowledged.
//
// Two different things can move a figure, and they move different ones:
//
//   a 401(k) is taken by payroll, before the money is ever paid out. If
//     they gave us pay before tax, take-home was our estimate and has just
//     dropped — their budget really did change. If they gave us take-home,
//     that came off a real paycheck and does not move; what rises is the
//     pay-before-tax figure worked back from it, which was understated by
//     exactly the amount being contributed.
//
//   a Roth IRA is paid out of money that has already landed, so it touches
//     no pay figure at all. What it changes is how much is left at the end
//     — which is the number someone is about to make a decision on.
const IncomeChangeNotice = ({ notice, onAcknowledge }) => {
  if (!notice) return null

  const {
    cause,
    movedFigure,
    netBeforeRetirement,
    previousNet,
    net,
    previousGross,
    gross,
    previousLeftover,
    leftover,
    previousFreeToInvest,
    freeToInvest,
    contributionPercent,
    previousContributionPercent,
    contributionDollars,
    isRoth,
    iraPercent,
    previousIraPercent,
    iraMonthly,
  } = notice

  const fromIra = cause === 'ira'
  const netMoved = movedFigure === 'net'

  const heading = fromIra
    ? 'What you have free to invest changed'
    : netMoved
      ? 'Your take-home pay changed'
      : 'Your pay before tax changed'

  const [was, now] = fromIra
    ? [previousFreeToInvest, freeToInvest]
    : netMoved
      ? [previousNet, net]
      : [previousGross, gross]

  const amountPhrase = (percent, dollars) =>
    `${percent}% of your pay${dollars > 0 ? `, about ${money(dollars)} a month,` : ''}`

  const explanation = fromIra
    ? `${previousIraPercent === 0
        ? `You told us you put ${amountPhrase(iraPercent, iraMonthly)} into a Roth IRA.`
        : `You changed your Roth IRA contribution to ${amountPhrase(iraPercent, iraMonthly)}.`
      } A Roth IRA is funded from money that has already reached your account, so it doesn't change your pay or your take-home — it changes what's left once everything else is paid.`
    : `${previousContributionPercent === 0
        ? `You told us you put ${amountPhrase(contributionPercent, contributionDollars)} into your ${isRoth ? 'Roth ' : ''}401(k).`
        : `You changed your ${isRoth ? 'Roth ' : ''}401(k) contribution to ${amountPhrase(contributionPercent, contributionDollars)}.`
      } ${netMoved
        ? (netBeforeRetirement != null
            ? 'You entered pay after taxes and before retirement contributions. Your budget now reflects the estimated effect of that contribution on your take-home.'
            : 'Your 401(k) contribution comes out of your paycheck. The updated estimate reflects that deduction.')
        : 'That already came out of the take-home figure you gave us, so your pay before tax is higher than take-home plus tax alone. Your budget is unchanged — the take-home number is yours, not ours. What this corrects is your retirement savings rate, which is worked out as a percent of pay before tax.'
      }`

  // Only worth a second line when a *different* figure also moved.
  const showLeftover = !fromIra && netMoved && Math.abs(leftover - previousLeftover) >= 1

  return (
    <div className="mb-4 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <RefreshCw className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold text-primary-900">{heading}</h2>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-base font-bold tabular-nums text-primary-900">
            <span className="text-primary-500 line-through">{money(was)}</span>
            <ArrowRight className="size-4 shrink-0 text-primary-500" aria-hidden="true" />
            <span>{money(now)} a month</span>
          </p>

          <p className="mt-2 text-sm leading-relaxed text-primary-700">{explanation}</p>

          {showLeftover && (
            <p className="mt-2 text-sm leading-relaxed text-primary-700">
              Your money left over each month is now{' '}
              <span className="font-bold tabular-nums">{money(leftover)}</span>, down from{' '}
              <span className="tabular-nums">{money(previousLeftover)}</span>. It&apos;s money
              you&apos;re saving, not money you&apos;ve lost.
            </p>
          )}

          {fromIra && (
            <p className="mt-2 text-sm leading-relaxed text-primary-700">
              It&apos;s money you&apos;re investing, not money you&apos;ve lost &mdash; it just
              isn&apos;t available for anything else. The breakdown below shows where it sits.
            </p>
          )}

          <button
            type="button"
            onClick={onAcknowledge}
            className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-accent-green-600 px-4 font-semibold text-white transition-colors hover:bg-accent-green-700"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  )
}

export default IncomeChangeNotice
