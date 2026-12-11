'use client'

import {
  RETIREMENT_GOAL_PERCENT,
  ROTH_IRA_ANNUAL_LIMIT,
  getCombinedSavingsRate,
  getContributionSummary,
  getMonthlyDollarsForPercent,
  getPerPaycheckDollarsForPercent,
} from '@/utils/retirementMath'
import { getGrossMonthlyIncome } from '@/utils/budgetMath'
import TopicPageShell from './TopicPageShell'
import { EditablePercent } from './InlineFields'

// The flightPlan.js tiers that belong to this topic — same tier data the
// main dashboard uses, just filtered down to the ones relevant here.
const TOPIC_TIER_IDS = ['capture-401k-match', 'max-roth-ira', 'boost-retirement-to-15']

const money = (amount) => `$${Math.round(Number(amount) || 0).toLocaleString()}`

const FactRow = ({ label, value, caption }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-primary-100 py-3 last:border-0">
    <div>
      <div className="text-sm font-semibold text-primary-800">{label}</div>
      {caption && <div className="text-xs text-primary-500">{caption}</div>}
    </div>
    <div className="shrink-0 text-right text-base font-bold tabular-nums text-primary-900">{value}</div>
  </div>
)

const EmptyCard = ({ title, children }) => (
  <div className="card">
    <h2 className="font-bold text-primary-900">{title}</h2>
    <p className="mt-1 text-sm text-primary-700">{children}</p>
  </div>
)

// The one figure this whole section is judged on: everything going to
// retirement, across accounts, against the 15% benchmark.
const SavingsRatePanel = ({ journeyData }) => {
  const { user, company, capturedMatch, missingMatch } = getContributionSummary(journeyData)
  const { combinedTotal, otherPercent, belowGoal } = getCombinedSavingsRate(journeyData)
  const hasGross = getGrossMonthlyIncome(journeyData) > 0
  const dollars = (percent) => (hasGross ? money(getMonthlyDollarsForPercent(journeyData, percent)) : undefined)
  const percentOfGoal = Math.min(100, (combinedTotal / RETIREMENT_GOAL_PERCENT) * 100)

  return (
    <div className="card">
      <h2 className="font-bold text-primary-900">Your savings rate</h2>
      <p className="mt-0.5 text-sm text-primary-600">
        Across every retirement account, against the {RETIREMENT_GOAL_PERCENT}% benchmark.
      </p>

      <div className="mt-5 text-5xl font-bold leading-none text-primary-900 md:text-6xl">{combinedTotal}%</div>
      <p className="mt-2 text-sm text-primary-700 md:text-base">
        of your gross pay going to retirement
        {hasGross && ` — ${dollars(combinedTotal)} a month`}
        {belowGoal
          ? `. The benchmark is ${RETIREMENT_GOAL_PERCENT}%, so you're ${RETIREMENT_GOAL_PERCENT - combinedTotal}% short.`
          : `. That's at or above the ${RETIREMENT_GOAL_PERCENT}% benchmark.`}
      </p>

      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-amber-100">
        <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${percentOfGoal}%` }} />
      </div>

      <div className="mt-5 border-t border-primary-100 pt-1">
        <FactRow
          label="Your 401(k) contribution"
          value={`${user}%`}
          caption={hasGross ? `${dollars(user)} a month` : undefined}
        />
        <FactRow
          label="Employer match you're getting"
          value={`${capturedMatch}%`}
          caption={
            missingMatch
              ? `Your employer offers up to ${company}% — you're leaving ${company - user}% unclaimed`
              : company > 0
                ? 'The full match on offer'
                : 'No match offered'
          }
        />
        <FactRow
          label="Roth IRA or other account"
          value={`${otherPercent}%`}
          caption={otherPercent > 0 && hasGross ? `${dollars(otherPercent)} a month` : undefined}
        />
      </div>
    </div>
  )
}

const Employer401kPanel = ({ journeyData, onUpdate }) => {
  const hasEmployer401k = journeyData.hasEmployer401k === true
  const { user, company, missingMatch } = getContributionSummary(journeyData)
  const hasGross = getGrossMonthlyIncome(journeyData) > 0

  if (!hasEmployer401k) {
    return (
      <EmptyCard title="No 401(k) through work">
        You haven&apos;t got a 401(k) with an employer, so your retirement savings go into a Roth IRA instead
        &mdash; that&apos;s the account your plan builds on.
      </EmptyCard>
    )
  }

  return (
    <div className="card">
      <h2 className="font-bold text-primary-900">Your 401(k)</h2>
      <p className="mt-0.5 text-sm text-primary-600">
        Contributions are set as a percentage of gross pay. Change a figure here once you&apos;ve changed it
        with your plan provider.
      </p>

      <div className="mt-4">
        <FactRow
          label="You contribute"
          value={
            <EditablePercent
              value={user}
              label="your 401(k) contribution percentage"
              onSave={(value) => onUpdate('userContribution', value)}
              valueClassName="tabular-nums"
            />
          }
          caption={
            hasGross
              ? `${money(getMonthlyDollarsForPercent(journeyData, user))} a month, about ${money(
                  getPerPaycheckDollarsForPercent(journeyData, user),
                )} a paycheck`
              : 'Of your gross pay'
          }
        />
        <FactRow
          label="Employer matches up to"
          value={
            <EditablePercent
              value={company}
              label="employer match percentage"
              onSave={(value) => onUpdate('companyMatch', value)}
              valueClassName="tabular-nums"
            />
          }
          caption={
            missingMatch
              ? `Free money — you're claiming ${user}% of it`
              : company > 0
                ? "You're claiming all of it"
                : 'No match offered'
          }
        />
        {(journeyData.canContributeRothIn401k === true || journeyData.canContributeRothIn401k === false) && (
          <FactRow
            label="Roth contributions"
            value={journeyData.canContributeRothIn401k === true ? 'Supported' : 'Not offered'}
            caption={
              journeyData.canContributeRothIn401k === true
                ? journeyData.contributingRothIn401k === true
                  ? "You're already contributing Roth money"
                  : 'Your plan allows them — worth switching to'
                : 'Pre-tax contributions only'
            }
          />
        )}
      </div>
    </div>
  )
}

const RothIraPanel = ({ journeyData, onUpdate }) => {
  const hasRoth = journeyData.contributesToOtherRetirementAccount === true
  const otherPercent = Number(journeyData.otherRetirementAccountPercent) || 0

  if (!hasRoth) {
    return (
      <EmptyCard title="No Roth IRA yet">
        A Roth IRA is money you&apos;ve already paid tax on, growing tax-free until you retire &mdash; up to{' '}
        {money(ROTH_IRA_ANNUAL_LIMIT)} a year. Opening one is a step on your plan; check it off there once
        it&apos;s done and this fills in.
      </EmptyCard>
    )
  }

  return (
    <div className="card">
      <h2 className="font-bold text-primary-900">Your Roth IRA</h2>
      <p className="mt-0.5 text-sm text-primary-600">
        Money you&apos;ve already paid tax on, growing tax-free until you retire.
      </p>

      <div className="mt-4">
        <FactRow
          label="Where it lives"
          value={journeyData.rothIraInstitution || 'Open'}
          caption={journeyData.rothIraInstitution ? undefined : 'Institution not recorded'}
        />
        <FactRow
          label="You contribute"
          value={
            <EditablePercent
              value={otherPercent}
              label="Roth IRA contribution percentage"
              onSave={(value) => onUpdate('otherRetirementAccountPercent', value)}
              valueClassName="tabular-nums"
            />
          }
          caption="Of your gross pay, counted toward your savings rate"
        />
        <FactRow
          label="Maxing it out this year"
          value={journeyData.willMaxRothIRA === true ? 'Yes' : 'Not yet'}
          caption={`The limit is ${money(ROTH_IRA_ANNUAL_LIMIT)} a year`}
        />
      </div>
    </div>
  )
}

// Always reachable from the sidebar, whether or not this section of Set Up
// has even been started — someone who hasn't answered any 401(k)/Roth
// questions yet just sees 0%/not-opened status. Contribution percentages
// are edited where they're shown instead of bouncing back into Set Up.
const RetirementTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, onBack }) => {
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))

  return (
    <TopicPageShell
      title="Retirement"
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      onBack={onBack}
      tabs={[
        { id: 'rate', label: 'Savings rate', content: <SavingsRatePanel journeyData={journeyData} /> },
        {
          id: '401k',
          label: '401(k)',
          content: <Employer401kPanel journeyData={journeyData} onUpdate={onUpdate} />,
        },
        {
          id: 'roth',
          label: 'Roth IRA',
          content: <RothIraPanel journeyData={journeyData} onUpdate={onUpdate} />,
        },
      ]}
    />
  )
}

export default RetirementTopicPage
