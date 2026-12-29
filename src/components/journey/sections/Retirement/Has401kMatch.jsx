'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import StepContainer from '@/components/ui/StepContainer'
import OptionGrid from '@/components/ui/OptionGrid'
import StepNavigation from '@/components/ui/StepNavigation'
import InfoBox from '@/components/ui/InfoBox'
import GlossaryTerm from '@/components/ui/GlossaryTerm'
import useStepTransition from '@/hooks/useStepTransition'
import PercentOrDollarInput, { sanitizePercentText } from './PercentOrDollarInput'
import { getBonusFigures } from '@/utils/budgetMath'
import { formatMatchTarget, getContributionSummary, getEmployerMatchPercent } from '@/utils/retirementMath'
import { formatCents, parseBalanceCents } from '@/utils/paycheckPlan'

const CONTRIBUTES_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
]

const FUTURE_MATCH_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
]

const ROTH_401K_OPTIONS = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No, or not sure' },
]

const CONTRIBUTING_ROTH_OPTIONS = [
  { value: true, label: 'Roth' },
  { value: false, label: 'Traditional, or not sure' },
]

const MatchField = ({ label, value, onChange, placeholder, unit, readOnly = false }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-semibold text-primary-700">{label}</span>
    <span className="relative block">
      <input
        type="text"
        inputMode="decimal"
        placeholder={placeholder}
        value={value}
        onChange={onChange && ((e) => onChange(sanitizePercentText(e.target.value)))}
        readOnly={readOnly}
        className="w-full p-3 pr-8 border-2 border-primary-300 rounded-lg focus:border-accent-green-600 focus:outline-none text-base font-bold text-primary-900 bg-onboarding-field read-only:bg-primary-50"
      />
      <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-primary-500">{unit}</span>
    </span>
  </label>
)

const emptyTier = () => ({ rate: '', width: '' })

const Has401kMatch = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [simpleMatch, setSimpleMatch] = useState(String(journeyData.companyMatch ?? ''))
  const [hasLimit, setHasLimit] = useState(journeyData.annualMatchLimitCents > 0)
  const [limit, setLimit] = useState(() => hasLimit ? String(journeyData.annualMatchLimitCents / 100) : '')
  const [tiers, setTiers] = useState(() => journeyData.employerMatchTiers?.length
    ? journeyData.employerMatchTiers.map(({ rate, width }) => ({ rate: String(rate), width: String(width) }))
    : [emptyTier(), emptyTier()])
  const [matchType, setMatchType] = useState(() => {
    const count = journeyData.employerMatchTiers?.length
    if (count) return count === 1 ? 'partial' : 'tiered'
    return journeyData.userContribution !== '' && journeyData.userContribution != null
      && String(journeyData.companyMatch ?? '') === '' ? 'unknown' : 'simple'
  })
  const [contributes, setContributes] = useState(() => (
    journeyData.userContribution === '' ? null : Number(journeyData.userContribution) > 0
  ))
  const [userContribution, setUserContribution] = useState(String(journeyData.userContribution ?? ''))
  const [futureMatch, setFutureMatch] = useState(journeyData.matchAfterTenure ?? null)
  const [canRoth, setCanRoth] = useState(journeyData.canContributeRothIn401k ?? null)
  const [contributingRoth, setContributingRoth] = useState(journeyData.contributingRothIn401k ?? null)
  const [bonusMode, setBonusMode] = useState(journeyData.bonus401kMode ?? '')
  const [bonusPercent, setBonusPercent] = useState(String(journeyData.bonus401kPercent ?? ''))
  const hasBonus = journeyData.hasBonusIncome && Number(journeyData.annualBonusAmount) > 0
  const regularRate = contributes ? Number(userContribution) : 0
  const mode = hasBonus && (bonusMode !== 'same' || regularRate > 0) ? bonusMode : null
  const customRate = mode === 'custom' ? Number(bonusPercent) : null
  const needsType = canRoth === true && (contributes || mode === 'custom')
  const payroll = {
    userContribution: contributes === null || (contributes && !userContribution) ? '' : regularRate,
    bonus401kMode: mode || null,
    bonus401kPercent: customRate,
    contributingRothIn401k: needsType ? contributingRoth : null,
  }
  const bonus = getBonusFigures({ ...journeyData, ...payroll })
  const invalidBonus = mode === 'custom' && !(customRate > 0 && customRate <= 100)
  const exceedsPay = bonus.tax + bonus.contribution > bonus.gross
  const { isExiting, transitionTo } = useStepTransition()

  const updateTier = (index, field, value) => {
    setTiers((prev) => prev.map((t, i) => (i === index ? { ...t, [field]: value } : t)))
  }
  const addTier = () => setTiers((prev) => [...prev, emptyTier()])
  const removeTier = (index) => setTiers((prev) => prev.filter((_, i) => i !== index))

  const simple = matchType === 'simple'
  const unknown = matchType === 'unknown'
  const activeTiers = matchType === 'partial' ? tiers.slice(0, 1) : tiers
  const fullMatchContribution = activeTiers.reduce((total, { width }) => total + Number(width), 0)
  const hasEnteredMatch = simple
    ? simpleMatch !== '' && Number(simpleMatch) >= 0 && Number(simpleMatch) <= 100
    : fullMatchContribution <= 100 && activeTiers.every(({ rate, width }) => Number(rate) > 0 && Number(width) > 0)
  const maximumMatch = simple ? Number(simpleMatch) : getEmployerMatchPercent(activeTiers)
  const hasMatch = !unknown && hasEnteredMatch ? maximumMatch > 0 : null
  const calculatedMatch = hasEnteredMatch ? String(maximumMatch) : ''
  const annualMatchLimitCents = hasMatch && hasLimit ? parseBalanceCents(limit) : null
  const invalidLimit = hasMatch && hasLimit && !(annualMatchLimitCents > 0)
  const match = {
    companyMatch: hasMatch == null ? '' : Number(maximumMatch.toFixed(4)),
    employerMatchTiers: !simple && hasMatch
      ? activeTiers.map(({ rate, width }) => ({ rate: Number(rate), width: Number(width) }))
      : [],
    annualMatchLimitCents,
  }
  const preview = { ...payroll, ...match }
  const summary = getContributionSummary({ ...journeyData, ...preview })

  const handleNext = () => {
    updateJourneyData({
      ...preview,
      matchAfterTenure: hasMatch === false ? futureMatch : null,
      canContributeRothIn401k: canRoth,
    })
    transitionTo(nextStep)
  }

  return (
    <StepContainer preview={preview}
      title="Your 401(k) Details"
      subtitle="A few quick questions about your plan — this shapes your whole recommendation."
      isExiting={isExiting}
    >
      <div className="space-y-6">
        <div className="space-y-4">
          {!unknown && <div>
            <MatchField
              label="What percent does your employer match?"
              value={simple ? simpleMatch : calculatedMatch}
              onChange={simple ? setSimpleMatch : undefined}
              placeholder={simple ? 'e.g. 4' : 'Calculated below'}
              unit="%"
              readOnly={!simple}
            />
            {simple && (
              <p className="mt-2 text-sm text-primary-600">
                If your employer matches dollar for dollar up to 4% of your pay, enter 4. Enter 0 if you don&apos;t get a match today.
              </p>
            )}
          </div>}

          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-primary-700">Does your match look different?</span>
            <select
              value={matchType}
              onChange={(event) => setMatchType(event.target.value)}
              className="w-full rounded-lg border-2 border-primary-300 bg-onboarding-field p-3 text-sm text-primary-900 focus:border-accent-green-600 focus:outline-none"
            >
              <option value="simple">Select a different match type (optional)</option>
              <option value="partial">Partial match (e.g. 50¢ per $1)</option>
              <option value="tiered">Tiered match (the rate changes as you contribute more)</option>
              <option value="unknown">I don’t know my employer match yet</option>
            </select>
          </label>

          {!simple && !unknown && (
            <div className="animate-fadeIn space-y-3">
              {activeTiers.map((tier, index) => (
                <div key={index} className="bg-primary-50 border-2 border-primary-300 rounded-xl p-4 space-y-3">
                  {matchType === 'tiered' && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-primary-500">
                        {index === 0 ? 'First tier' : `Tier ${index + 1}`}
                      </span>
                      {tiers.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeTier(index)}
                          aria-label={`Remove match tier ${index + 1}`}
                          className="p-1.5 text-rust-500 hover:bg-rust-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <MatchField
                      label={index === 0 ? 'Up to what % of your pay is matched?' : 'What additional % of your pay is matched at this rate?'}
                      value={tier.width}
                      onChange={(v) => updateTier(index, 'width', v)}
                      placeholder={index === 0 ? 'e.g. 6' : 'e.g. 2'}
                      unit="%"
                    />
                    <MatchField
                      label="How many cents does your employer add per $1 you put in?"
                      value={tier.rate}
                      onChange={(v) => updateTier(index, 'rate', v)}
                      placeholder="100 for dollar-for-dollar"
                      unit="¢"
                    />
                  </div>
                </div>
              ))}

              {matchType === 'tiered' && (
                <button
                  type="button"
                  onClick={addTier}
                  className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-primary-300 rounded-lg text-primary-600 hover:border-accent-green-500 hover:text-accent-green-700 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" /> Add another match rate
                </button>
              )}

              <InfoBox
                type="info"
                message="Don't know your match formula? Go to your company's HR site and navigate to your benefits document — there should be info on your match stored there."
                className="mb-0"
              />
            </div>
          )}
          {hasMatch && <>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-primary-900">
              <input type="checkbox" checked={hasLimit} onChange={e => setHasLimit(e.target.checked)}
                className="size-5 shrink-0 accent-accent-green-700" />
              My employer has a yearly dollar limit on matching contributions
            </label>
            {hasLimit && <div>
              <label htmlFor="annual-match-limit" className="mb-1 block text-sm font-semibold text-primary-700">
                Maximum employer match per year
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-primary-300 bg-onboarding-field px-3 py-3 focus-within:border-accent-green-600">
                <span aria-hidden="true">$</span>
                <input id="annual-match-limit" type="text" inputMode="decimal" value={limit}
                  onChange={e => setLimit(e.target.value)} placeholder="e.g. 3,000"
                  aria-invalid={invalidLimit && !!limit} aria-describedby="annual-match-hint"
                  className="min-w-0 flex-1 font-semibold text-primary-900 outline-none" />
              </div>
              <p id="annual-match-hint" className="mt-2 text-sm text-primary-600">
                {invalidLimit && limit ? 'Enter a dollar amount above $0 with up to two decimal places.'
                  : 'Enter the most your employer will add in a year. Leave out your own contributions.'}
              </p>
            </div>}
            {!invalidLimit && (!simple || hasLimit) && (
              <p className="rounded-lg bg-accent-green-50 p-3 text-sm text-primary-800" role="status">
                {summary.needsMatchPay ? 'Add your regular pay in Budget & Income to estimate your match.' : <>
                  At <strong>{formatMatchTarget(summary.fullMatchContribution)} of regular pay</strong>, your estimated full match is{' '}
                  <strong>{summary.annualMaxMatchCents == null ? `${Number(maximumMatch.toFixed(4))}% of pay` : `${formatCents(summary.annualMaxMatchCents)} a year`}</strong>.
                </>}
              </p>
            )}
          </>}
        </div>

        {hasMatch === false && (
          <div className="animate-fadeIn">
            <label className="block text-lg sm:text-xl font-semibold text-primary-700 mb-4 text-center">
              Will you become eligible for a match after you&apos;ve worked there longer?
            </label>
            <OptionGrid options={FUTURE_MATCH_OPTIONS} selectedValue={futureMatch} onChange={setFutureMatch} />
            <InfoBox
              type="info"
              message="Not sure about this one? Check your plan's Summary Plan Description, or ask HR — some employers add a match once you hit a tenure milestone, like your one-year anniversary."
            />
          </div>
        )}

        <div>
          <label className="block text-lg sm:text-xl font-semibold text-primary-700 mb-4 text-center">
            Can you contribute{' '}
            <GlossaryTerm id="roth-vs-traditional" term="Roth money" />{' '}
            into your 401(k) through your employer&apos;s plan?
          </label>
          <p className="text-sm text-primary-500 text-center mb-4">
            Not every plan offers this. Check your plan&apos;s contribution or deferral-election page, or
            ask HR/your benefits team if you&apos;re not sure.
          </p>
          <OptionGrid options={ROTH_401K_OPTIONS} selectedValue={canRoth} onChange={setCanRoth} />
        </div>

        <div>
          <label className="block text-lg sm:text-xl font-semibold text-primary-700 mb-3 text-center">
            Do you contribute to your{' '}
            <GlossaryTerm id="401k" term="401(k)" /> from regular pay?
          </label>

          <OptionGrid options={CONTRIBUTES_OPTIONS} selectedValue={contributes} onChange={setContributes} />

          {contributes === true && (
            <div className="mt-6 animate-fadeIn">
              <PercentOrDollarInput
                label="How much are you contributing?"
                value={userContribution}
                onChange={setUserContribution}
                journeyData={journeyData}
                placeholderPercent="e.g. 9"
                placeholderDollar="e.g. 200"
              />
            </div>
          )}

          {hasBonus && contributes !== null && (
            <div className="mt-6 space-y-3">
              <label htmlFor="bonus-401k" className="block text-base font-semibold text-primary-900">
                How much of your bonus or commission goes into your 401(k)?
              </label>
              <select id="bonus-401k" value={mode || ''} onChange={e => setBonusMode(e.target.value)}
                className="w-full rounded-lg border border-primary-300 bg-onboarding-field p-3 text-primary-900">
                <option value="">Choose an option</option>
                {regularRate > 0 && <option value="same">Same as regular pay ({regularRate}%)</option>}
                <option value="custom">{regularRate > 0 ? 'A different percentage' : 'A percentage of this pay'}</option>
                <option value="none">None</option>
                <option value="unsure">I’m not sure</option>
              </select>
              {mode === 'custom' && <MatchField label="Percentage of bonus or commission" unit="%" value={bonusPercent} onChange={setBonusPercent} placeholder="e.g. 5" />}
              {invalidBonus && bonusPercent !== '' ? (
                <p role="alert" className="text-sm text-rust-700">Enter a percentage above 0 and up to 100, or choose None.</p>
              ) : exceedsPay && (!needsType || contributingRoth !== null) ? (
                <p role="alert" className="text-sm text-rust-700">That contribution plus estimated taxes exceeds your extra pay. Check your rate.</p>
              ) : (
                <p className="text-sm text-primary-600">
                  {mode === 'unsure' ? 'We’ll estimate $0 for now. Check a bonus pay stub or your benefits portal.'
                    : bonus.contribution > 0
                      ? `About $${bonus.contribution.toLocaleString('en-US')} a year before plan limits. We use the same tax treatment for both contributions.`
                      : 'Check your payroll settings for a separate bonus or commission rate.'}
                </p>
              )}
            </div>
          )}

          {needsType && (
            <div className="mt-6 animate-fadeIn">
              <label className="block text-lg sm:text-xl font-semibold text-primary-700 mb-3 text-center">
                Are your 401(k) contributions Roth or traditional?
              </label>
              <OptionGrid options={CONTRIBUTING_ROTH_OPTIONS} selectedValue={contributingRoth} onChange={setContributingRoth} />
            </div>
          )}

        </div>

        <StepNavigation
          onBack={prevStep}
          onNext={handleNext}
          canGoNext={
            (unknown || hasMatch !== null) && !invalidLimit
            && contributes !== null && (contributes === false || (regularRate > 0 && regularRate <= 100))
            && (!hasBonus || (mode && !invalidBonus && !exceedsPay))
            && (unknown || hasMatch === true || futureMatch !== null)
            && canRoth !== null
            && (!needsType || contributingRoth !== null)
          }
          isExiting={isExiting}
          className="mt-0"
        />
      </div>
    </StepContainer>
  )
}

export default Has401kMatch
