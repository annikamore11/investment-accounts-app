import { formatCents } from '@/utils/paycheckPlan'
import { IRA_CATCH_UP_LIMIT, rothLimits } from '@/utils/rothIra'

const dollars = (amount) => formatCents(amount * 100)

function contributionMessage({ year, limitCents, difference, checkIncome }, recurring) {
  const limit = formatCents(limitCents)
  if (difference == null || difference === -limitCents) return `The ${year} IRA limit is ${limit} before income adjustments.`
  const amount = formatCents(limitCents + difference)
  if (difference > 0) {
    const subject = recurring ? `A full year at this rate adds up to ${amount},` : `This deposit of ${amount} is`
    return `${subject} ${formatCents(difference)} over the ${year} IRA limit of ${limit}. Check your contributions before adding more.`
  }
  if (difference === 0) {
    return recurring && !checkIncome
      ? `At this pace, you’d reach the ${year} IRA limit of ${limit} in a full year.`
      : `${recurring ? 'Your full-year pace' : 'This deposit'} matches the ${year} IRA limit of ${limit} before income adjustments.`
  }
  return recurring
    ? `That’s ${amount} over a full year. The ${year} IRA limit is ${limit} before income adjustments.`
    : `The ${year} IRA limit is ${limit} before income adjustments.`
}

export default function RothLimitNote({ data, amountCents, recurring = false, onCatchUpChange }) {
  const limits = rothLimits(data, amountCents)
  const { year, checkIncome, gross, single, joint, difference } = limits
  const warning = difference > 0 || checkIncome
  const accent = warning ? 'border-amber-600' : difference === 0 ? 'border-accent-green-600' : 'border-primary-300'

  return (
    <div className={`mt-4 space-y-2 border-l-2 pl-3 text-sm leading-relaxed ${accent}`}>
      <p role="status" className={difference != null && difference >= 0 ? 'font-semibold' : ''}>
        {contributionMessage(limits, recurring)}
      </p>
      {data.age === '46+' && onCatchUpChange && (
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-4 shrink-0 accent-accent-green-700"
            checked={data.rothIraCatchUp} onChange={(event) => onCatchUpChange(event.target.checked)} />
          I’ll be 50 or older by December 31, {year} ({dollars(IRA_CATCH_UP_LIMIT)} limit)
        </label>
      )}
      {checkIncome && (
        <div>
          <p className="font-semibold">Check your income before contributing</p>
          <p>Your estimated gross pay is {dollars(gross)}. Direct contributions stop at {dollars(single[1])} of modified adjusted gross income for single filers and {dollars(joint[1])} for joint filers. Lower limits start sooner.</p>
        </div>
      )}
    </div>
  )
}
