'use client'

import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { confirmedFidelityAccount, deferFidelityAccount, fidelityTasks } from '@/utils/fidelitySetup'
import { hasFidelityEmergencyFund } from './journey/sections/EmergencyFund/accountTypes'
import FidelityAccountHelp from './journey/sections/Investing/FidelityAccountHelp'
import { GoalInvestmentCheck } from './journey/sections/InvestmentCheck'
import { StepChromeProvider } from './ui/StepChromeContext'
import RothLimitNote from './RothLimitNote'
import { Panel } from './TopicPanels'

export function FidelitySetupPanel({ onOpenGuide, onResume, onDefer, deferLabel = 'Decide later' }) {
  return (
    <Panel title="Set up with Fidelity" description="One guide covers this account and any others you need.">
      <div className="mt-4 flex flex-wrap gap-4">
        <button type="button" onClick={() => { onResume?.(); onOpenGuide('fidelity-plan') }} className="plan-action">
          Open setup guide <ArrowRight className="size-4" aria-hidden="true" />
        </button>
        {onDefer && !onResume && <button type="button" className="guide-link" onClick={onDefer}>{deferLabel}</button>}
      </div>
    </Panel>
  )
}

function Instructions({ task, data, shared }) {
  if (task.id === 'emergency') return <>
    <p>Use an individual brokerage account for your emergency cash. To open one, select <strong>Brokerage account</strong> and follow the prompts.</p>
    <p>Your <strong>core position</strong> holds cash you haven’t invested. If you choose Fidelity Government Money Market Fund (SPAXX) as your core position, new cash deposits go into SPAXX automatically. No separate purchase is needed.</p>
    {task.moving && <p>Link your bank under Transfers and move only the amount you set aside for emergencies. Confirm below once it arrives.</p>}
  </>
  if (task.id === 'roth') return <>
    <p>Check the contribution rules first. To open a separate retirement account, choose <strong>Roth IRA</strong> with the same login.</p>
    <a href="https://www.irs.gov/taxtopics/tc309" target="_blank" rel="noopener noreferrer" className="guide-link underline">Check IRA eligibility and contribution rules at the IRS</a>
    {data.rothIraStartingCents > 0 && <RothLimitNote data={data} amountCents={data.rothIraStartingCents} />}
    <p>You can open the account before funding it. When you’re ready, use Retirement on your dashboard to choose how to invest your deposits.</p>
  </>
  const goal = data.investingGoals?.[0]?.name
  return <>
    {goal && <p>For <strong className="wrap-anywhere">{goal}</strong></p>}
    {task.managed ? <p>Choose Fidelity Go for managed investing. Review the proposed mix, minimums and fees before you decide whether to open it.</p>
      : task.cash ? <p>Use a cash account at Fidelity or select Cash Management Account to open one. Track this goal separately from your emergency savings.</p>
      : <>
        {shared && data.goalAccountSetup?.emergencyBrokerage !== false && <p>If you keep emergency savings in an individual brokerage account, you can use it for this goal too.</p>}
        {shared && <details>
          <summary className="cursor-pointer font-medium text-plan-action">How can I tell if it’s a brokerage account?</summary>
          <FidelityAccountHelp />
        </details>}
        <p>To choose your own investments, select <strong>Brokerage account</strong> outside retirement. Invest only the money for this goal.</p>
        {!data.investmentMethod && <p>Prefer someone to manage the investments? Review <strong>Fidelity Go</strong> and its fees before opening an account. You’ll record your strategy when you review investments.</p>}
      </>}
    {data.goalAccountSetup?.moveToFidelity && <p>When you’re ready, select Transfers and choose your bank as the source and this account as the destination. Review the amount before submitting.</p>}
  </>
}

export default function FidelitySetup({ journeyData: data, onUpdate, onDone, embedded = false }) {
  const pending = fidelityTasks(data)
  const [tasks] = useState(() => pending)
  const [deferred, setDeferred] = useState([])
  const [logging, setLogging] = useState(false)
  const shared = hasFidelityEmergencyFund(data) || pending.some(t => t.id === 'emergency')

  const confirm = task => {
    if (task.id === 'goal' && !task.cash) {
      setLogging(true)
      return
    }
    onUpdate(confirmedFidelityAccount(data, task.id))
  }

  return (
    <div className="plan-type mx-auto max-w-3xl space-y-5">
      {!embedded && <h1 className="text-3xl font-semibold text-canvas-heading">{pending.length ? 'Your Fidelity setup' : 'You’re all set'}</h1>}
      {tasks.length > 0 && <p className="text-canvas-muted">Keep Fidelity open in one tab. Use the same login for each account and come back here to check off each step.</p>}
      {pending.length > 0 && <a className="plan-action" href="https://www.fidelity.com/open-account/overview" target="_blank" rel="noopener noreferrer">Open Fidelity <ArrowUpRight className="size-4" /></a>}
      <p className="text-sm text-canvas-muted" role="status">{tasks.length ? (tasks.length - pending.length) + ' of ' + tasks.length + ' reviewed.' : 'You have no new accounts to open.'} Monjoy saves your progress. It won’t open accounts or move money.</p>
      {tasks.map((task, index) => {
        const done = !pending.some(item => item.id === task.id)
        return <section key={task.id} className="plan-surface space-y-3 border border-chrome-border" aria-label={task.name}>
          <h2 className="flex items-center gap-3 text-lg font-semibold text-canvas-heading">
            {done ? <Check className="size-5 text-plan-action" aria-label={deferred.includes(task.id) ? "Deferred" : "Confirmed"} /> : <span className="text-plan-action">{index + 1}.</span>}
            {task.name}
          </h2>
          {deferred.includes(task.id) && <p className="text-sm text-canvas-muted">Left for later. You can restart setup from this account’s dashboard.</p>}
          {!done && (task.id === 'goal' && logging ? (
            <StepChromeProvider value={{ nextLabel: 'Save account and investments', canGoBack: true, onBack: () => setLogging(false) }}>
              <GoalInvestmentCheck journeyData={{ ...data, ...confirmedFidelityAccount(data, 'goal') }}
                updateJourneyData={({ goalAccountSetup }) => onUpdate({ goalAccountSetup })}
                nextStep={() => setLogging(false)} />
            </StepChromeProvider>
          ) : <>
            <div className="space-y-2 text-canvas-muted"><Instructions {...{ task, data, shared }} /></div>
            <button type="button" className="guide-link" onClick={() => confirm(task)}>
              <Check className="size-4" />
              {task.id === 'emergency' ? task.moving ? 'I’ve moved my emergency savings' : 'My emergency account is ready'
                : task.id === 'roth' ? 'I’ve opened my Roth IRA' : 'My goal account is ready'}
            </button>
            <button type="button" className="ml-3 min-h-11 text-sm text-canvas-muted hover:underline" onClick={() => {
              setDeferred([...deferred, task.id])
              onUpdate(deferFidelityAccount(data, task))
            }}>{task.moving ? 'Keep my current account' : 'Decide later'}</button>
          </>)}
        </section>
      })}
      {pending.length > 0 && <div className="plan-surface space-y-2 border border-chrome-border">
        <h2 className="font-semibold text-canvas-heading">Check your bank connection</h2>
        <p className="text-canvas-muted">Under Accounts &amp; Trade, select Transfers. Check which accounts are linked to your bank. Link it where needed, then review the destination, amount and timing for each transfer.</p>
        <p className="text-canvas-muted">Check the bank and destination accounts on Fidelity’s site. You can link a bank without making a deposit today.</p>
        <a href="https://www.fidelity.com/customer-service/deposit-money" target="_blank" rel="noopener noreferrer" className="guide-link underline">Fidelity transfer instructions</a>
      </div>}
      <button type="button" className="plan-action" onClick={onDone}>{pending.length ? 'Save for later' : 'View my dashboard'}</button>
    </div>
  )
}
