'use client'

import { getPaychecksPerYear } from '@/utils/budgetMath'
import { useState } from 'react'
import { formatCents, getTransferTiming } from '@/utils/paycheckPlan'
import { rothLimits } from '@/utils/rothIra'
import { asksAboutGoalInvestments } from '@/utils/goalAccount'
import { rothAutomationMethod } from '@/utils/retirementInvestments'
import InvestmentSplit from './InvestmentSplit'
import OptionGrid from './ui/OptionGrid'
import RothLimitNote from './RothLimitNote'
import { Panel } from './TopicPanels'

function TransferChoice({ timing, irregular, fidelity, method, onChange }) {
  const question = 'How will you move the money?'
  const two = timing.entries.length === 2
  return <div className="mt-4 space-y-3">
    <h3 className="font-semibold">{question}</h3>
    <p className="text-sm text-canvas-muted">{irregular
      ? 'When pay varies, a one-time transfer lets you wait for each deposit and see what’s left after bills.'
      : 'Twice a month means 24 paychecks a year. Every two weeks usually means 26 transfers, and the dates can drift away from payday.'}</p>
    <OptionGrid options={timing.choices} groupLabel={question} selectedValue={method} onChange={onChange} />
    {method === 'automatic' && <p role="status">{irregular
      ? 'Choose Monthly only if you can cover the full target on that date even in a lower-pay month. If a late deposit could leave you short, choose a one-time transfer instead.'
      : two
        ? 'Choose Monthly for ' + formatCents(timing.entries[0].cents) + ' after your first paycheck clears. Save it, then create another Monthly transfer for ' + formatCents(timing.entries[1].cents) + ' after the second paycheck clears.'
        : 'Choose Monthly for the paycheck shown above. Leave the other payday unscheduled.'}</p>}
    {method === 'manual' && <p role="status">
      {fidelity ? 'Choose Once in Fidelity' : 'Make a one-time transfer'} after pay arrives. {irregular
        ? 'Subtract what you’ve already moved this month from your target. Transfer only what you can spare after bills and your checking cushion. It’s okay to skip a deposit.'
        : 'Use the amount for that paycheck. If rent or other bills need the money first, wait or reduce the transfer.'}
    </p>}
  </div>
}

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
  const paydays = getPaychecksPerYear(data)
  const adjustment = payroll ? 0 : amount * 12 - amounts[0] * paydays
  const irregular = schedule === 'irregular' && !payroll
  const timing = !payroll && !stopped ? getTransferTiming(schedule, amounts) : null
  const cadence = { weekly: 'each week', biweekly: 'every two weeks' }[schedule] || 'monthly'
  const entries = timing?.entries ?? amounts.map(cents => ({ cents, label: cadence }))
  const chooseMethod = value => { setMethod(value); setChecked(false) }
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
    <Panel title={label} description={stopped ? 'No new payments planned' : payroll ? 'Through your employer' : irregular ? 'Variable pay' : formatCents(amount) + ' per month'}>
      {task.changed && <p className="my-3 rounded-lg bg-plan-highlight-surface p-3" role="status">
        {previous.amount === amount
          ? 'Your monthly target is unchanged. Review the schedule and account details below.'
          : 'Your previous plan used ' + (payroll ? previous.amount + '%' : formatCents(previous.amount) + ' a month') + '.'}
        {' '}Check existing instructions before setting up anything new.
      </p>}
      {stopped ? <p className="mt-4">Check for old transfers or purchases and pause or update them at your provider if needed. Changing your plan here won’t cancel them.</p>
        : payroll ? <p className="mt-4">Check your {amount}% contribution in your benefits portal. Review the next pay stub and future investment elections. Don’t duplicate a payroll deduction with a bank transfer.</p>
          : <>
            <div className="mt-3 flex flex-wrap gap-5 rounded-lg bg-plan-highlight-surface p-4">
              {entries.map(({ cents, label }) => <div key={label}>
                <strong className="block text-xl tabular-nums">{formatCents(cents)}</strong>
                <span className="text-sm">{label}</span>
              </div>)}
            </div>
            {timing && canSchedule && <TransferChoice {...{ timing, irregular, method }} fidelity={account?.fidelity} onChange={chooseMethod} />}
            {['weekly', 'biweekly'].includes(schedule) && <p className="mt-2 text-sm text-canvas-muted">Your {formatCents(amount * 12)} yearly target is spread across {paydays} paydays. Some months have an extra transfer.
              {adjustment < -amounts[0] || !amounts[0] ? ' For this small amount, use the monthly target instead.' : adjustment !== 0 && ' To hit the target exactly, ' + (adjustment > 0 ? 'add ' : 'subtract ') + formatCents(Math.abs(adjustment)) + (adjustment > 0 ? ' on' : ' from') + ' the last transfer.'}</p>}
            {roth && <RothLimitNote data={data} amountCents={amount * 12} recurring />}
            {id === 'retirement' && <p className="mt-3">This is extra savings, separate from your Roth IRA and payroll deductions. Decide where to keep it and check contribution limits before moving it.</p>}
            {id === 'tax' && <p className="mt-3">Set this money aside separately. A transfer to savings won’t make a tax payment.</p>}
            {!canSchedule && <p className="mt-3 text-plan-warning">{overLimit ? 'Lower your planned contribution before scheduling it.' : 'Review your account or leave this amount in checking for now.'}</p>}
            {canSchedule && (!timing || method) && <ol className="mt-4 list-decimal space-y-3 pl-5">
              <li>Check existing transfers first. Leave enough for bills and your cushion until the next payday.</li>
              <li>{account?.fidelity ? 'Open Transfers in Fidelity.' : 'Open your bank or provider’s transfer tools.'} Check the source and destination. {!timing && 'Choose a date after your pay clears. If the frequency shown above isn’t available, use one-time transfers after payday. '}{roth && 'Check the contribution year and what you’ve already put into IRAs this year.'}</li>
              {investing && <li>If purchases draw directly from your bank, skip the separate cash transfer. Otherwise, check that the deposit is available before buying.{irregular && ' A recurring purchase can still run when you skip a deposit.'}</li>}
              {method === 'automatic' && <li>Check that each date gives your pay time to clear, including around weekends and holidays.{timing?.entries.length === 2 && ' The two amounts together should total ' + formatCents(amount) + ' each month.'}</li>}
            </ol>}
            {account?.fidelity && <a href={investing && method === 'automatic' ? 'https://www.fidelity.com/trading/recurring-investment' : 'https://www.fidelity.com/customer-service/deposit-money'}
              className="guide-link mt-3 underline" target="_blank" rel="noopener noreferrer">Fidelity {investing && method === 'automatic' ? 'recurring investment guide' : 'transfer guide'}</a>}
            {irregular && investing && account?.holdings.length > 0 && <p className="mt-3 text-sm">This example assumes you deposit the full monthly target. Use only the cash available for purchases.</p>}
            {investing && account?.holdings.length > 0 && [...new Set(amounts)].filter(c => c > 0).map(cents =>
              <InvestmentSplit key={cents} cents={cents} holdings={account.holdings} planned />)}
          </>}
      {!stopped && (!timing || !canSchedule || investing) && <div className="mt-4 space-y-4 border-t border-chrome-border pt-4">
        {(!timing || !canSchedule) && <label className="block">How will you handle {payroll ? 'contributions' : 'the money'}?
          <select className={field} value={method} onChange={e => chooseMethod(e.target.value)}>
            <option value="">Choose an answer</option>
            {canSchedule && <option value="automatic">{payroll ? 'Payroll deductions' : 'Automatically'}</option>}
            <option value="manual">{payroll ? 'I’ll follow up with HR' : 'I’ll handle it myself'}</option>
          </select>
        </label>}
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
