'use client'

import { asksAboutGoalInvestments } from '@/utils/goalAccount'
import { formatCents } from '@/utils/paycheckPlan'
import { FidelityEvaluatorLink, FundList } from './FundResearch'

const choices = [
  ['fixed', 'I need to buy on time'],
  ['months', 'I could wait a few months'],
  ['years', 'I could wait several years'],
  ['unsure', 'I’m not sure yet'],
]

function riskGuide({ answer, nearTerm }) {
  if (answer === 'fixed') return 'Explore the Lower Risk end by selecting a square on the left. Could you cover even a small loss by closing day?'
  if (answer === 'unsure') return 'Compare a square near Lower Risk with one in the middle. How much of a shortfall could you cover without delaying your move?'
  if (answer === 'months') return 'Compare a middle square with one near Lower Risk. A few extra months may be too little time to recover from a drop.'
  if (nearTerm) return 'Compare the Lower Risk end with the middle. Even if you can wait, a recovery could take years beyond your planned purchase date.'
  return 'Compare a middle square with one closer to Higher Risk. Could you still wait several years if prices fell just before closing?'
}

export default function DownPaymentReview({ data, account, home, onUpdate, onPlan }) {
  const { answer, timeline, targetCents, savings, basis } = home
  const brokerage = asksAboutGoalInvestments(data)
  const status = data.goalAccountSetup.investments?.status
  const invested = status === 'invested'
  const choose = value => onUpdate('actionProgress', {
    ...data.actionProgress, downPaymentRisk: { basis, answer: value },
  })
  return <div className="space-y-4">
    {account.holdings.length > 0 && <FundList title={invested ? 'Current holdings' : 'Planned investments'} rows={account.holdings} />}
    {brokerage && !account.holdings.length && status === 'unsure' && <p className="text-sm text-canvas-muted">
      You can add your current holdings later using Edit account and holdings.
    </p>}
    <fieldset className="min-w-0 rounded-xl bg-plan-highlight-surface p-4 text-plan-action" aria-describedby="down-payment-scenario">
      <legend className="sr-only">Down payment risk</legend>
      {timeline && <p className="mb-1 text-[13px] font-medium">Your timeline · {timeline}</p>}
      <p className="font-semibold">Could you delay buying if your down payment lost value?</p>
      <p id="down-payment-scenario" className="mt-1 text-sm leading-relaxed">
        {targetCents ? <>Imagine you reached {formatCents(targetCents)} and the market fell just before closing. A 10% loss would leave you {formatCents(Math.round(targetCents / 10))} short.</>
          : 'Imagine losing 10% of the money you set aside just before closing.'}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {choices.map(([value, label]) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-plan-action/20 bg-chrome-panel px-3 py-2 text-sm font-medium has-checked:border-plan-action has-checked:ring-1 has-checked:ring-plan-action">
            <input type="radio" name="down-payment-risk" value={value} checked={answer === value} onChange={() => choose(value)}
              className="size-4 shrink-0 accent-plan-action" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
    <div role="status" className="empty:hidden">
      {savings && <>
        <h3 className="font-semibold text-plan-action">{savings.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-canvas-text">{savings.detail}</p>
      </>}
    </div>
    {answer && <section className="space-y-3 border-t border-chrome-border pt-4 text-sm leading-relaxed text-canvas-muted" aria-labelledby="down-payment-guide">
      <h3 id="down-payment-guide" className="text-base font-semibold text-canvas-heading">Explore risk in Fidelity’s fund evaluator</h3>
      <FidelityEvaluatorLink />
      <ol className="list-decimal space-y-3 pl-5 marker:font-semibold marker:text-plan-action">
        <li className="pl-1">Under <strong>Quick Criteria</strong>, select <strong>Category by Morningstar Risk Rating</strong>.</li>
        <li className="pl-1" aria-live="polite">{riskGuide(home)}</li>
        <li className="pl-1">Select <strong>View Funds</strong>. Compare two funds’ holdings, past losses and annual costs (expense ratios).</li>
      </ol>
      <p className="text-[13px]">The scale compares fund categories. Even a lower-risk fund can lose money.</p>
      {brokerage && !invested && <button type="button" className="guide-link" onClick={onPlan}>
        {account.holdings.length ? 'Edit my planned investments' : 'Record my own choices'}
      </button>}
    </section>}
  </div>
}
