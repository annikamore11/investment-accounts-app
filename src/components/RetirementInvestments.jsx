'use client'

import { useState } from 'react'
import { investmentChecked, retirementProvider, rothLogFields, validateHoldings } from '@/utils/retirementInvestments'
import { Panel } from './TopicPanels'
import HoldingFields, { blankHolding } from './HoldingFields'
import FundResearch from './FundResearch'

const action = 'inline-flex min-h-11 items-center text-sm font-semibold text-plan-action underline-offset-4 hover:underline'

function WorkplaceInvestmentCheck({ journeyData, onUpdate }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm font-medium text-canvas-heading">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-plan-action"
        checked={investmentChecked(journeyData, 'workplace')}
        onChange={(event) => onUpdate('retirementInvestmentChecks', {
          ...journeyData.retirementInvestmentChecks,
          workplace: event.target.checked ? retirementProvider(journeyData, 'workplace') : null,
        })}
      />
      I’ve checked how my future 401(k) contributions will be invested
    </label>
  )
}

function Holdings({ account, journeyData, onUpdate }) {
  const label = account === 'roth' ? 'Roth IRA' : '401(k)'
  const provider = retirementProvider(journeyData, account)
  const saved = journeyData.retirementHoldings?.[account]
  const holdings = saved?.holdings ?? []
  const [draft, setDraft] = useState(null)
  const [updated, setUpdated] = useState(false)
  const { error, total, holdings: cleaned } = validateHoldings(draft ?? holdings)
  const submit = (event) => {
    event.preventDefault()
    if (error) return
    if (account === 'roth') onUpdate(rothLogFields(journeyData, provider, 'invested', cleaned))
    else onUpdate('retirementHoldings', { ...journeyData.retirementHoldings, [account]: { provider, holdings: cleaned } })
    setDraft(null)
    setUpdated(true)
  }

  return (
    <Panel title={`${label} holdings`} description={provider || undefined}>
      {holdings.length > 0 && saved.provider !== provider && (
        <p className="mt-2 text-sm text-plan-warning">These holdings were recorded for a previous provider. Review them before saving for this account.</p>
      )}
      {draft ? (
        <form className="mt-3 space-y-3" onSubmit={submit}>
          <HoldingFields {...{ label, draft, setDraft, error, total }} allowClear />
          <div className="flex flex-wrap gap-4">
            <button className="plan-action disabled:opacity-50" type="submit" disabled={Boolean(error)}>Save {label} holdings</button>
            <button type="button" className={action} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          {holdings.length > 0 ? (
            <ul className="mt-2 divide-y divide-chrome-border">
              {holdings.map(({ type, name, percent }, index) => (
                <li key={index} className="flex items-center justify-between gap-3 py-2 text-canvas-text">
                  <span className="min-w-0 wrap-anywhere">{name || type}{name && <span className="block text-sm text-canvas-muted">{type}</span>}</span>
                  {percent != null && <span className="tabular-nums">{percent}%</span>}
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-canvas-muted">No investments recorded yet.</p>}
          <button type="button" className={action} onClick={() => { setUpdated(false); setDraft(holdings.length ? holdings : [blankHolding]) }}>
            {holdings.length ? 'Edit' : 'Record'} {label} holdings
          </button>
          {updated && <span role="status" className="ml-3 text-sm text-canvas-success">Saved</span>}
        </>
      )}
    </Panel>
  )
}

export default function RetirementInvestments({ journeyData, onUpdate, onChangeView, workplaceOnly = false }) {
  const workplace = journeyData.hasEmployer401k === true
  const roth = !workplaceOnly && journeyData.contributesToOtherRetirementAccount === true
  return (
    <>
      {workplace && (
        <Panel title="How your 401(k) is invested">
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-canvas-text">
            <li>Open your 401(k) in your benefits portal. HR can help you find the plan provider and explain the default fund.</li>
            <li>Look for <strong>Holdings</strong> or <strong>Current investments</strong> to see what you own. A plan may have picked a default investment, such as a target-date fund.</li>
            <li>Check <strong>Future contributions</strong> or <strong>Investment elections</strong> for the funds your next paycheck will buy. Changing these choices may leave your current balance unchanged.</li>
          </ol>
          <details className="mt-4 text-sm text-canvas-text">
            <summary className="cursor-pointer py-2 font-medium text-plan-action">How do I compare my plan’s funds?</summary>
            <p>Start with the options in your benefits portal. Compare the annual fees and the mix of stocks and bonds in each fund. A target-date fund can combine many investments and change its mix over time. Check whether its timeline and risk fit your retirement plans.</p>
            <p className="mt-3">If you choose several funds, check for overlapping holdings. Review how much of each new contribution goes to each fund before saving your elections through work.</p>
          </details>
          <FundResearch />
          <WorkplaceInvestmentCheck {...{ journeyData, onUpdate }} />
        </Panel>
      )}
      {roth && (
        <Panel title="How your Roth IRA is invested" description="Compare your log with the holdings listed by your provider.">
          <button type="button" className={action} onClick={() => onChangeView('roth-investing')}>How to invest Roth IRA deposits</button>
        </Panel>
      )}
      <p className="text-sm text-canvas-muted">These records are for your plan in Monjoy. Saving here won’t change investments or schedules at your provider.</p>
      {workplace && !workplaceOnly && <Holdings account="workplace" {...{ journeyData, onUpdate }} />}
      {roth && <Holdings account="roth" {...{ journeyData, onUpdate }} />}
    </>
  )
}
