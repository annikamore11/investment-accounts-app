'use client'

import { useState } from 'react'
import { retirementBalanceHint } from './ui/SavingsAmount'
import { ChartPie, BookOpen, Landmark, PiggyBank, TrendingUp } from 'lucide-react'
import {
  RETIREMENT_GOAL_PERCENT,
  formatRetirementRate,
  getCombinedSavingsRate,
  getContributionSummary,
  getMatchBeforeRothSuggestion,
  getMonthlyDollarsForPercent,
  getPerPaycheckDollarsForPercent,
  getPlannedRetirementContributions,
} from '@/utils/retirementMath'
import { projectedRothCents, rothLimits } from '@/utils/rothIra'
import { getGrossMonthlyIncome } from '@/utils/budgetMath'
import { formatCents, getConfirmedPaycheckPlan, parseBalanceCents } from '@/utils/paycheckPlan'
import TopicPageShell from './TopicPageShell'
import SelfEmployedRetirementGuide from './SelfEmployedRetirementGuide'
import { isFidelity } from './journey/sections/EmergencyFund/accountTypes'
import RetirementInvestments from './RetirementInvestments'
import RothInvestingGuide from './RothInvestingGuide'
import DepositGuide from './DepositGuide'
import AccountSetupWalkthrough from './AccountSetupWalkthrough'
import Workplace401kWalkthrough from './Workplace401kWalkthrough'
import { EmptyPanel, FactList, FactRow, Meter, Panel } from './TopicPanels'
import { currentRothChoices, getRothInvestingAction, retirementProvider, rothInvestmentAnswer, rothChoiceFields } from '@/utils/retirementInvestments'
import { getSectionPlan } from '@/utils/sectionPlan'
import { hasCompletedRothWalkthrough, hasRothIraAnswer, needsRetirementAccount, needsWorkplace401kSetup } from '@/utils/accountSetup'
import { getSectionState, settleStepFields } from '@/utils/sectionFlow'

// The flightPlan.js tiers that belong to this topic — same tier data the
// main dashboard uses, just filtered down to the ones relevant here.
const TOPIC_TIER_IDS = ['capture-401k-match', 'max-roth-ira', 'boost-retirement-to-15']

const monthlyRoth = (data) => data.contributesToOtherRetirementAccount === true
  ? projectedRothCents(data, data.otherRetirementAccountPercent, data.rothIraPerPaycheckCents) / 1200
  : 0

const money = (amount) => `$${Math.round(Number(amount) || 0).toLocaleString()}`

function RetirementBalance({ cents, startingCents, onUpdate }) {
  const [draft, setDraft] = useState(cents == null ? '' : String(cents / 100))
  const amount = parseBalanceCents(draft)
  const valid = draft === '' || amount != null
  const changed = amount !== (cents ?? null)

  return (
    <Panel title="Your retirement savings" step="Other retirement savings" description={retirementBalanceHint}>
      <form className="mt-3" onSubmit={(event) => {
        event.preventDefault()
        if (valid && changed) onUpdate('retirementBalanceCents', amount)
      }}>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm text-canvas-text">
            Total saved or invested
            <span className="relative mt-1 block">
              <span aria-hidden="true" className="absolute left-3 top-2.5 text-canvas-muted">$</span>
              <input
                name="retirementBalance"
                type="text" inputMode="decimal"
                aria-invalid={!valid}
                className="min-h-11 w-36 rounded-lg border border-chrome-border bg-chrome py-2 pl-7 pr-3 text-base tabular-nums text-canvas-heading"
                value={draft} onChange={(event) => setDraft(event.target.value)}
              />
            </span>
          </label>
          <button type="submit" className="min-h-11 rounded-lg border border-chrome-border px-3 text-sm font-medium text-plan-action hover:bg-chrome-hover disabled:opacity-50" disabled={!valid || !changed}>
            Save balance
          </button>
        </div>
        {!valid && <p role="status" className="mt-2 text-sm text-plan-warning">Enter a dollar amount with up to two decimal places.</p>}
      </form>
      {startingCents != null && (
        <FactList>
          <FactRow
            label="One-time amount you could add to a Roth IRA"
            value={formatCents(startingCents)}
            caption="This estimate stays separate from your balance and regular contributions."
          />
        </FactList>
      )}
    </Panel>
  )
}

// Every percentage going to retirement, in one place.
//
// This used to be two panels in two different sub-views: a "Current
// retirement contributions" panel saying "Your 401(k) contribution 6% /
// Employer match you're getting 3%", and a separate "Your 401(k)" card
// saying "You contribute 6% / Employer matches up to 3%" — the same two
// numbers, relabelled, restyled, and a click apart, so neither one ever
// looked authoritative. One panel now carries them, with the per-paycheck
// figure the second panel was the only one to show.
const ContributionsPanel = ({ journeyData }) => {
  const { user, company, capturedMatch, missingMatch } = getContributionSummary(journeyData)
  const { combinedTotal, otherPercent } = getCombinedSavingsRate(journeyData)
  const hasGross = getGrossMonthlyIncome(journeyData) > 0
  const has401k = journeyData.hasEmployer401k === true
  const percentOfGoal = Math.min(100, (combinedTotal / RETIREMENT_GOAL_PERCENT) * 100)

  return (
    <Panel
      title="What you contribute now"
      step={has401k ? '401(k) details' : undefined}
      description={`Regular contributions compared with the ${RETIREMENT_GOAL_PERCENT}% benchmark.`}
    >
      <Meter percent={percentOfGoal} label={`${formatRetirementRate(combinedTotal)} of regular gross pay${has401k ? ', including any employer match' : ''}`} />
      <FactList>
        {has401k && (
          <>
            <FactRow
              label="Your 401(k) contribution"
              value={`${user}%`}
              caption={hasGross
                ? `${money(getMonthlyDollarsForPercent(journeyData, user))} a month, about ${money(getPerPaycheckDollarsForPercent(journeyData, user))} a paycheck`
                : 'Of your gross pay'}
            />
            <FactRow
              label="Employer match"
              value={`${capturedMatch}%`}
              caption={missingMatch
                ? `Free money — your employer offers up to ${company}% and you are claiming ${capturedMatch}%`
                : company > 0 ? 'You are claiming the full match on offer' : 'No match offered'}
            />
          </>
        )}
        <FactRow
          label="Regular Roth IRA contributions"
          value={`${otherPercent}%`}
          caption={monthlyRoth(journeyData) > 0 && hasGross ? `${money(monthlyRoth(journeyData))} a month` : 'Of your gross pay'}
        />
      </FactList>
    </Panel>
  )
}

// Where the money lives and what each account allows — deliberately no
// percentages here, so there is exactly one panel to trust for those.
const AccountsPanel = ({ journeyData, planned, onOpenRoth }) => {
  const has401k = journeyData.hasEmployer401k === true
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const { year, limitCents } = rothLimits(journeyData)
  const rothAllows = journeyData.canContributeRothIn401k

  if (!has401k && !hasRoth) {
    return (
      <EmptyPanel title="No retirement accounts recorded">
        {planned?.rothCents > 0
          ? `You have set aside ${formatCents(planned.rothCents)} a month for a Roth IRA in your Paycheck Plan, but no account is recorded yet.`
          : 'A Roth IRA is a retirement account you can open without an employer. You contribute after-tax money and qualified withdrawals are tax-free.'}
      </EmptyPanel>
    )
  }

  return (
    <Panel title="Your accounts" step="Where your accounts live">
      <FactList>
        {has401k && (
          <>
            <FactRow
              label="401(k) through work"
              value={journeyData.retirement401kInstitution || 'Open'}
              caption={journeyData.retirement401kInstitution ? undefined : 'Provider not recorded'}
            />
            {(rothAllows === true || rothAllows === false) && (
              <FactRow
                label="Roth contributions in your 401(k)"
                value={rothAllows ? 'Supported' : 'Not offered'}
                caption={rothAllows
                  ? journeyData.contributingRothIn401k === true
                    ? 'You are already contributing Roth money'
                    : 'Your plan allows you to choose Roth contributions'
                  : 'Pre-tax contributions only'}
              />
            )}
          </>
        )}
        {hasRoth ? (
          <>
            <FactRow
              label="Roth IRA"
              value={journeyData.rothIraInstitution || 'Open'}
              caption={journeyData.rothIraInstitution ? undefined : 'Provider not recorded'}
            />
            <FactRow
              label="Maxing out your Roth IRA this year"
              value={journeyData.willMaxRothIRA === true ? 'Yes' : 'Not yet'}
              caption={`The ${year} limit across traditional and Roth IRAs is ${formatCents(limitCents)} before income adjustments.`}
            />
          </>
        ) : (
          <FactRow
            label="Roth IRA"
            value="None yet"
            caption="You can open one separately from a workplace plan. Income limits apply."
          />
        )}
      </FactList>
      {hasRoth && (
        <button type="button" onClick={onOpenRoth} className="mt-2 min-h-11 text-left text-sm font-semibold text-plan-action hover:underline">
          How to check and invest your Roth IRA contributions
        </button>
      )}
    </Panel>
  )
}

const RetirementTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, sectionState, onStartSetup, onRedoSetup, onReviewStep, viewId, onChangeView, fundingNotice, onOpenPaycheckPlan, onOpenGlossary, cashflow, retirementKnown, onOpenHome }) => {
  const selfEmployed = journeyData.employment === 'self-employed'
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id)
    && (tier.id !== 'max-roth-ira' || journeyData.hasEmployer401k !== true || journeyData.contributesToOtherRetirementAccount === true))
  const { user } = getContributionSummary(journeyData)
  const { combinedTotal } = getCombinedSavingsRate(journeyData)
  const recorded = (value) => value != null && value !== ''
  const noWorkplacePlan = journeyData.hasEmployer401k === false
  const own401kKnown = noWorkplacePlan || recorded(journeyData.userContribution)
  const matchKnown = noWorkplacePlan || (own401kKnown && recorded(journeyData.companyMatch))
  const iraKnown = journeyData.contributesToOtherRetirementAccount === false
    || (journeyData.contributesToOtherRetirementAccount === true && recorded(journeyData.otherRetirementAccountPercent))
  const fullRateKnown = matchKnown && iraKnown
  const confirmed = getConfirmedPaycheckPlan(journeyData, cashflow, retirementKnown)
  const planned = retirementKnown ? getPlannedRetirementContributions(journeyData, cashflow, confirmed?.allocations) : null
  const balanceCents = journeyData.retirementBalanceCents
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const hasWorkplace = journeyData.hasEmployer401k === true
  const holdingsLabel = hasWorkplace && hasRoth ? '401(k) and Roth IRA investments' : hasWorkplace ? '401(k) investments' : 'Roth IRA holdings'
  const openInvestments = () => onChangeView('retirement-investments')
  const completeAccount = (cents, fidelity, choices, purchased) => {
    const otherProvider = !isFidelity(journeyData.rothIraInstitution) && journeyData.rothIraInstitution
    const provider = fidelity ? 'Fidelity' : otherProvider || 'Other'
    const updated = onUpdate({
      contributesToOtherRetirementAccount: true,
      rothIraInstitution: provider,
      ...rothChoiceFields(journeyData, provider, choices, purchased),
      rothIraSetupDeferred: false,
      rothIraStartingCents: cents,
      rothIraWalkthroughComplete: true,
      rothInvestingReviewed: true,
      ...(!hasRoth ? { retirementInvestmentChecks: { ...journeyData.retirementInvestmentChecks, roth: null }, otherRetirementAccountPercent: 0, rothIraPerPaycheckCents: null, willMaxRothIRA: false } : {}),
    })
    const steps = getSectionState('retirement', updated).steps
    const providerIndex = steps.findIndex(({ name }) => name === 'Where your accounts live')
    if (providerIndex >= 0 && (updated.hasEmployer401k !== true || updated.retirement401kInstitution)) {
      onUpdate(settleStepFields(updated, 'retirement', providerIndex))
    }
    onOpenHome()
  }
  const metrics = [
    {
      label: 'Retirement savings rate',
      value: fullRateKnown ? formatRetirementRate(combinedTotal) : null,
      caption: `Of regular gross pay${noWorkplacePlan ? '' : ', including any employer match'}. The benchmark is ${RETIREMENT_GOAL_PERCENT}%.`,
    },
    {
      label: 'Your monthly contributions',
      value: own401kKnown && iraKnown && getGrossMonthlyIncome(journeyData) > 0
        ? money(getMonthlyDollarsForPercent(journeyData, user) + monthlyRoth(journeyData))
        : null,
      caption: noWorkplacePlan ? 'Your regular Roth IRA contributions' : 'Your own money, across your 401(k) and Roth IRA',
    },
    { label: 'Already saved', value: balanceCents == null ? null : formatCents(balanceCents), caption: 'Savings and investments for retirement' },
  ]
  // One view, not two. "Contributions and balance" and "View my retirement
  // accounts" each showed the same contribution percentages, so whichever
  // you opened you were told the same thing twice in two different voices.
  const views = [
    {
      id: 'contributions',
      label: 'Contributions and accounts',
      description: 'What you put in, where it goes, and what you have saved',
      title: 'My retirement contributions and accounts',
      icon: PiggyBank,
      tierIds: ['boost-retirement-to-15', 'capture-401k-match', 'max-roth-ira'],
      content: <>
        {fullRateKnown ? <ContributionsPanel journeyData={journeyData} /> : (
          <EmptyPanel title="What you contribute now" step="401(k) details">
            Add your retirement details and this shows what you put in each month, what your employer adds, and how that compares with the {RETIREMENT_GOAL_PERCENT}% benchmark.
          </EmptyPanel>
        )}
        <AccountsPanel journeyData={journeyData} planned={planned} onOpenRoth={() => onChangeView('roth-investing')} />
        {(hasWorkplace || hasRoth) && (
          <button type="button" className="plan-action" onClick={openInvestments}>View and record {holdingsLabel}</button>
        )}
        <RetirementBalance cents={balanceCents} startingCents={hasRoth ? null : journeyData.rothIraStartingCents} onUpdate={onUpdate} />
      </>,
    },
  ]
  if (hasRoth || hasWorkplace) {
    views.push({
      id: 'retirement-investments', label: holdingsLabel, title: holdingsLabel, icon: ChartPie,
      description: hasWorkplace ? 'Record what you own and check where future contributions go' : 'View and update your investment log',
      content: <RetirementInvestments {...{ journeyData, onUpdate, onChangeView }} />,
    })
  }
  if (hasRoth) {
    const hasLog = rothInvestmentAnswer(journeyData) === 'invested'
    views.push({
      id: 'roth-investing', label: 'Invest your Roth IRA', title: hasLog ? 'Invest your Roth IRA' : 'Investing inside a Roth IRA', icon: TrendingUp,
      description: hasLog
        ? 'See a paycheck example using your investments'
        : 'Check where your contributions went, compare funds and learn how to invest future deposits',
      content: hasLog ? (
        <DepositGuide journeyData={journeyData} confirmedPlan={confirmed} onEdit={openInvestments} />
      ) : (
        <RothInvestingGuide
          fidelity={isFidelity(journeyData.rothIraInstitution)}
          journeyData={journeyData}
          confirmedPlan={confirmed}
          savedChoices={currentRothChoices(journeyData)}
          startingCents={!confirmed && monthlyRoth(journeyData) === 0 && journeyData.rothIraStartingCents > 0 ? journeyData.rothIraStartingCents : undefined}
          onDone={(choices, purchased) => {
            onUpdate({
              rothInvestingReviewed: true,
              ...rothChoiceFields(journeyData, retirementProvider(journeyData, 'roth'), choices, purchased),
            })
            onChangeView(null)
          }}
        />
      ),
    })
  }
  if (journeyData.hasEmployer401k === true) {
    views.push({
      id: 'workplace-401k', label: 'Workplace 401(k) walkthrough', title: 'Get started with your workplace 401(k)', icon: BookOpen,
      description: 'Learn about the match, what to ask HR, and how to choose Roth or traditional contributions',
      content: <Workplace401kWalkthrough
        journeyData={journeyData}
        onEdit={() => onReviewStep(sectionState.steps.findIndex(({ name }) => name === '401(k) details'))}
        onOpenInvestments={openInvestments}
        onExit={() => onChangeView(null)}
      />,
    })
  }
  if (journeyData.contributesToOtherRetirementAccount === false || hasCompletedRothWalkthrough(journeyData)) {
    views.push({
      id: 'account-setup', label: 'Roth IRA walkthrough', title: 'Set up a Roth IRA', icon: Landmark,
      description: 'Open an account, choose your first deposit, and learn how to invest it',
      content: (
        <AccountSetupWalkthrough
          type="retirement"
          journeyData={journeyData}
          startingCents={journeyData.rothIraStartingCents}
          saved={hasRoth}
          atFidelity={!hasRoth || isFidelity(journeyData.rothIraInstitution)}
          onComplete={completeAccount}
          onDefer={() => { if (!hasRoth) onUpdate('rothIraSetupDeferred', true); onOpenHome() }}
        />
      ),
    })
  }

  if (selfEmployed) {
    views.push({
      id: 'self-employed-investing', label: 'Self-employed retirement options', title: 'Investing for retirement when self-employed',
      description: 'Which accounts you can open, and how to invest what you put in', icon: BookOpen,
      content: <SelfEmployedRetirementGuide onOpenPaycheckPlan={onOpenPaycheckPlan} />,
    })
  }
  const matchSuggestion = getMatchBeforeRothSuggestion(journeyData)
  const invest = sectionState.done && getRothInvestingAction(journeyData)
  const nextStep = invest ? {
    label: invest.action,
    description: invest.reason,
    view: invest.view,
    hideShortcut: true,
    accountSetup: true,
  } : matchSuggestion ? {
    label: 'Review your retirement suggestions',
    description: 'See how to get the full employer match and where your Roth IRA fits.',
    view: 'workplace-401k',
    accountSetup: true,
  } : needsWorkplace401kSetup(journeyData) && hasRothIraAnswer(journeyData) ? {
    label: 'Open the 401(k) walkthrough',
    description: 'Learn how the workplace plan works and what to ask HR before enrolling.',
    view: 'workplace-401k',
    accountSetup: true,
  } : needsRetirementAccount(journeyData) ? {
    label: 'Open the retirement walkthrough',
    description: 'Learn how to open a Roth IRA, decide what to start with, and choose investments.',
    view: 'account-setup',
    accountSetup: true,
  } : null

  return (
    <TopicPageShell
      onOpenGlossary={onOpenGlossary}
      title="Retirement"
      metrics={metrics}
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      sectionState={sectionState}
      onStartSetup={onStartSetup}
      onRedoSetup={onRedoSetup}
      onReviewStep={onReviewStep}
      views={views}
      viewId={viewId}
      onChangeView={onChangeView}
      nextStep={nextStep}
      fundingNotice={fundingNotice}
      sectionPlan={getSectionPlan('retirement', { journeyData, cashflow, retirementKnown })}
      onOpenPaycheckPlan={onOpenPaycheckPlan}
    />
  )
}

export default RetirementTopicPage
