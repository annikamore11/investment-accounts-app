'use client'

import { ArrowRight, BookOpen, Check } from 'lucide-react'
import TopicPageShell from './TopicPageShell'
import TaskCheckbox from './ui/TaskCheckbox'
import { EditableMoney } from './InlineFields'
import { emergencyFundNeedsFidelityMove } from '@/utils/flightPlan'
import { FIDELITY } from './journey/sections/EmergencyFund/accountTypes'

// The flightPlan.js tiers that belong to this topic — same tier data the
// main dashboard uses, just filtered down to the ones relevant here.
const TOPIC_TIER_IDS = ['starter-cushion', 'fully-fund-emergency-savings']

const FactRow = ({ label, value, caption }) => (
  <div className="flex items-baseline justify-between gap-4 border-b border-primary-100 py-3 last:border-0">
    <div>
      <div className="text-sm font-semibold text-primary-800">{label}</div>
      {caption && <div className="text-xs text-primary-500">{caption}</div>}
    </div>
    <div className="shrink-0 text-right text-base font-bold tabular-nums text-primary-900">{value}</div>
  </div>
)

// The balance and the goal are both stored answers, so they're edited
// where they're shown — same as every figure on the Budget page.
const FundPanel = ({ journeyData, hasAccount, current, goal, onUpdate }) => {
  const percent = goal > 0 ? Math.min(100, (current / goal) * 100) : 0
  const toGo = Math.max(0, goal - current)

  return (
    <div className="card">
      <h2 className="font-bold text-primary-900">Your cushion</h2>
      <p className="mt-0.5 text-sm text-primary-600">
        Cash you can reach the same day, for the surprises that would otherwise go on a credit card. Click any
        figure to change it.
      </p>

      <div className="mt-5 text-5xl font-bold leading-none text-primary-900 md:text-6xl">
        ${current.toLocaleString()}
      </div>
      <p className="mt-2 text-sm text-primary-700 md:text-base">
        {goal > 0
          ? toGo > 0
            ? `set aside so far — $${toGo.toLocaleString()} to go to reach your $${goal.toLocaleString()} goal`
            : `set aside — you've reached your $${goal.toLocaleString()} goal`
          : 'set aside so far'}
      </p>

      {goal > 0 && (
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-accent-green-100">
          <div className="h-full rounded-full bg-accent-green-500 transition-all" style={{ width: `${percent}%` }} />
        </div>
      )}

      <div className="mt-5 border-t border-primary-100 pt-1">
        <FactRow
          label="Set aside so far"
          value={
            <EditableMoney
              value={current}
              label="emergency fund balance"
              onSave={(value) => onUpdate('emergencyFundCurrentAmount', value)}
              valueClassName="tabular-nums"
            />
          }
          caption="Update this as it grows"
        />
        <FactRow
          label="Your goal"
          value={
            <EditableMoney
              value={goal}
              label="emergency fund goal"
              onSave={(value) => onUpdate('emergencyFundGoal', value)}
              valueClassName="tabular-nums"
            />
          }
          caption="What a full cushion looks like for you"
        />
        <FactRow
          label="Where it lives"
          value={
            hasAccount
              ? journeyData.existingEmergencyFundInstitution || 'Open'
              : 'Not opened yet'
          }
          caption={
            hasAccount
              ? journeyData.existingEmergencyFundType === 'high-yield-money-market'
                ? 'Money market — safe, same-day access, earning interest'
                : undefined
              : 'Open one and it earns interest while it sits'
          }
        />
      </div>
    </div>
  )
}

// Until there's a real account, this is the only thing on the page worth
// doing — so it's the first thing on it, as one big obvious action rather
// than an underlined link inside a warning (which is what it used to be,
// and which left "how do I actually open this?" unanswered). The
// walkthrough it opens is FidelitySetupGuide, which already branches on
// whether money is being moved from somewhere else.
const OpenAccountCard = ({ isMoving, current, onOpenGuide, onConfirm }) => (
  <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-6 md:p-7 mb-6">
    <div className="flex items-start gap-5">
      <span className="hidden sm:grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white border-4 border-amber-400">
        <BookOpen className="w-7 h-7 text-amber-700" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold uppercase tracking-wider text-amber-700">Do this first</div>
        <h2 className="text-xl md:text-2xl font-bold text-primary-900 mt-0.5">
          {isMoving ? 'Move your emergency fund to Fidelity' : 'Open your emergency fund account'}
        </h2>
        <p className="text-sm md:text-base text-primary-700 mt-2">
          {isMoving
            ? `Your fund is open somewhere else, so it's earning less than it could. Moving it to a Fidelity money market account keeps it just as safe and just as reachable.`
            : current > 0
              ? `Your $${current.toLocaleString()} is set aside, but it isn't in a real account yet — so it's earning nothing. A Fidelity money market account keeps it safe, lets you pull it out any time, and pays interest while it sits.`
              : `This is the account your emergency fund will live in. A Fidelity money market account keeps it safe, lets you pull it out any time, and pays interest while it sits.`}
        </p>

        <button
          type="button"
          onClick={() => onOpenGuide?.('fidelity-setup')}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-accent-green-600 px-6 py-3.5 text-base font-bold text-white transition-colors hover:bg-accent-green-700"
        >
          Walk me through it <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="mt-5 border-t border-amber-200 pt-5">
          <TaskCheckbox
            onChange={onConfirm}
            label={isMoving ? "I've moved it to Fidelity" : "I've opened my account"}
            hint="Already done it? Check this off and this step is complete."
          />
        </div>
      </div>
    </div>
  </div>
)

// Always reachable from the sidebar, whether or not this section of Set Up
// has even been started — a brand-new account sees $0/not-set-up status
// and a prompt into Set Up, not a dead end. Answers are edited right here
// (goal below, current balance + account status via the tier cards
// further down) instead of bouncing back into Set Up.
const EmergencyFundTopicPage = ({ journeyData, plan, onUpdate, onOpenGuide, onBack }) => {
  const goal = Number(journeyData.emergencyFundGoal) || 0
  const current = Number(journeyData.emergencyFundCurrentAmount) || 0
  const hasAccount = journeyData.hasEmergencyFund === true
  const needsMove = emergencyFundNeedsFidelityMove(journeyData)
  const tiers = plan.tiers.filter((tier) => TOPIC_TIER_IDS.includes(tier.id))

  // One write, not three: see Home.jsx's updateJourneyData for why
  // separate calls would drop all but the last field.
  const markOpened = () => onUpdate({
    hasEmergencyFund: true,
    existingEmergencyFundInstitution: FIDELITY,
    existingEmergencyFundType: 'high-yield-money-market',
  })
  const markMoved = () => onUpdate('existingEmergencyFundInstitution', FIDELITY)

  const needsAccount = !hasAccount || needsMove

  return (
    <TopicPageShell
      title="Emergency Fund"
      tiers={tiers}
      journeyData={journeyData}
      onUpdate={onUpdate}
      onOpenGuide={onOpenGuide}
      onBack={onBack}
      // Above the tabs, not inside one: with no account open there is
      // nothing else on this page worth doing first, and it has to stay
      // visible whichever tab they're reading.
      banner={
        needsAccount ? (
          <OpenAccountCard
            isMoving={needsMove}
            current={current}
            onOpenGuide={onOpenGuide}
            onConfirm={needsMove ? markMoved : markOpened}
          />
        ) : (
          <div className="card mb-6 flex items-start gap-3 border-accent-green-300 bg-accent-green-50">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-accent-green-600" strokeWidth={3} aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-primary-900">Your account is open</p>
              <p className="mt-0.5 text-sm text-primary-800">
                It&apos;s at {journeyData.existingEmergencyFundInstitution || FIDELITY}. From here it&apos;s just
                adding to it &mdash; update the balance under Your cushion as it grows.
              </p>
            </div>
          </div>
        )
      }
      tabs={[
        {
          id: 'fund',
          label: 'Your cushion',
          content: (
            <FundPanel
              journeyData={journeyData}
              hasAccount={hasAccount}
              current={current}
              goal={goal}
              onUpdate={onUpdate}
            />
          ),
        },
      ]}
    />
  )
}

export default EmergencyFundTopicPage
