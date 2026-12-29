'use client'

import { useState } from 'react'
import { formatCents } from '@/utils/paycheckPlan'
import { rothLimits } from '@/utils/rothIra'
import { asksAboutGoalInvestments } from '@/utils/goalAccount'
import { rothAutomationMethod } from '@/utils/retirementInvestments'
import InvestmentSplit from './InvestmentSplit'
import RothLimitNote from './RothLimitNote'
import { Panel } from './TopicPanels'

export default function ScheduleGuide({ journeyData: data, task, more, next, onUpdate, onTopic }) {
  const { id, amount, amounts, label, payroll, previous, account } = task
  const roth = id === 'roth'
  const investing = (roth && !!account) || (id === 'goal' && asksAboutGoalInvestments(data))
  const stopped = !amount
  const schedule = data.payFrequency
  const [method, setMethod] = useState(task.done ? previous.method : '')
  const previousMethod = roth && account ? rothAutomationMethod(data) : ''
  const [buy, setBuy] = useState(task.done ? previous.buy : previousMethod === 'unsure' ? '' : previousMethod)
  const [checked, setChecked] = useState(false)
  const overLimit = roth && rothLimits(data, amount * 12).difference > 0
  const canSchedule = !overLimit && (account || id === 'tax' || id === 'retirement')
  const cadence = { weekly: 'each week', biweekly: 'every two weeks', semimonthly: 'twice a month' }[schedule] || 'monthly'
  const validChoices = method && (!investing || ['automatic', 'manual', 'cash'].includes(buy))
    && (canSchedule || (method !== 'automatic' && buy !== 'automatic'))
  const save = () => {
    const progress = data.actionProgress
    const saved = { basis: task.basis, amount, method: stopped ? 'stopped' : method, buy: investing && !stopped ? buy : '' }
    onUpdate({
      actionProgress: { ...progress, schedules: { ...progress?.schedules, [id]: saved } },
      ...(roth && account && !stopped ? { retirementInvestmentChecks: {
        ...data.retirementInvestmentChecks, roth: { provider: data.rothIraInstitution || '', method: buy },
      } } : {}),
    })
    next()
  }
  const field = 'block mt-2 w-full rounded-lg border border-chrome-border bg-chrome p-3 text-canvas-heading'
  return <>
    <Panel title={label} description={stopped ? 'No new payments planned' : payroll ? 'Through your employer' : formatCents(amount) + ' per month'}>
      {task.changed && <p className="my-3 rounded-lg bg-plan-highlight-surface p-3" role="status">
        Your previous plan used {payroll ? previous.amount + '%' : formatCents(previous.amount) + ' a month'}. Check existing instructions before setting up anything new.
      </p>}
      {stopped ? <p className="mt-4">Check for old transfers or purchases and pause or update them at your provider if needed. Changing your plan here won’t cancel them.</p>
        : payroll ? <p className="mt-4">Check your {amount}% contribution in your benefits portal. Review the next pay stub and future investment elections. Don’t duplicate a payroll deduction with a bank transfer.</p>
          : <>
            <div className="mt-3 flex flex-wrap gap-5 rounded-lg bg-plan-highlight-surface p-4">
              {amounts.map((cents, i) => <div key={i}>
                <strong className="block text-xl tabular-nums">{formatCents(cents)}</strong>
                <span className="text-sm">{amounts.length === 2 ? (i ? 'Second paycheck' : 'First paycheck') : cadence}</span>
              </div>)}
            </div>
            {['weekly', 'biweekly'].includes(schedule) && <p className="mt-2 text-sm text-canvas-muted">This leaves room for {schedule === 'weekly' ? 'five' : 'three'} paydays in a month. Any unused money stays in checking.</p>}
            {roth && <RothLimitNote data={data} amountCents={amount * 12} recurring />}
            {id === 'retirement' && <p className="mt-3">This is extra savings, separate from your Roth IRA and payroll deductions. Decide where to keep it and check contribution limits before moving it.</p>}
            {id === 'tax' && <p className="mt-3">Set this money aside separately. A transfer to savings won’t make a tax payment.</p>}
            {!canSchedule && <p className="mt-3 text-plan-warning">{overLimit ? 'Lower your planned contribution before scheduling it.' : 'Review your account or leave this amount in checking for now.'}</p>}
            {canSchedule && <ol className="mt-4 list-decimal space-y-3 pl-5">
              <li>Check existing transfers. Choose a date after your pay arrives and leave enough for bills until the next payday.</li>
              <li>{account?.fidelity ? 'Open Transfers in Fidelity.' : 'Open your bank or provider’s transfer tools.'} Check the source and destination. For recurring transfers, enter the amount and frequency above. {roth && 'Check the contribution year and what you’ve already put into IRAs this year.'}</li>
              {investing && <li>A transfer can leave cash uninvested. For recurring purchases, review the fund, date and funding source. If purchases draw directly from your bank, skip the separate cash transfer.</li>}
              <li>Review the schedule at your provider and check the first transaction after payday.</li>
            </ol>}
            {account?.fidelity && <a href={investing ? 'https://www.fidelity.com/trading/recurring-investment' : 'https://www.fidelity.com/customer-service/deposit-money'}
              className="guide-link mt-3 underline" target="_blank" rel="noopener noreferrer">Fidelity {investing ? 'recurring investment guide' : 'transfer guide'}</a>}
            {investing && account?.holdings.length > 0 && [...new Set(amounts)].filter(c => c > 0).map(cents =>
              <InvestmentSplit key={cents} cents={cents} holdings={account.holdings} planned />)}
          </>}
      {!stopped && <div className="mt-4 space-y-4 border-t border-chrome-border pt-4">
        <label className="block">How will you handle {payroll ? 'contributions' : 'the money'}?
          <select className={field} value={method} onChange={e => { setMethod(e.target.value); setChecked(false) }}>
            <option value="">Choose an answer</option>
            {canSchedule && <option value="automatic">{payroll ? 'Payroll deductions' : 'Automatically'}</option>}
            <option value="manual">{payroll ? 'I’ll follow up with HR' : 'I’ll handle it myself'}</option>
          </select>
        </label>
        {investing && <label className="block">How will deposits get invested?
          <select className={field} value={buy} onChange={e => { setBuy(e.target.value); setChecked(false) }}>
            <option value="">Choose an answer</option>
            {canSchedule && <option value="automatic">Recurring purchases or managed investing</option>}
            <option value="manual">I’ll buy investments myself</option>
            <option value="cash">I’ll keep the money in cash for now</option>
          </select>
        </label>}
      </div>}
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1 size-4 shrink-0 accent-plan-action" checked={checked} onChange={e => setChecked(e.target.checked)} />
        I’ve reviewed this at my provider or decided to handle it myself. Monjoy won’t move money or change my schedule.
      </label>
    </Panel>
    <div className="flex flex-wrap gap-4">
      <button type="button" className="plan-action disabled:opacity-50" disabled={!checked || (!stopped && !validChoices)} onClick={save}>{more ? 'Save and continue' : 'Finish automation'}</button>
      <button type="button" className="guide-link" onClick={() => onTopic('actions', 'paycheck')}>Edit paycheck plan</button>
    </div>
  </>
}
