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
import { getIncomeFigures, getTaxEstimateOptions } from '@/utils/budgetMath'
import { getAffordabilityNote, getEmployerMatchPercent } from '@/utils/retirementMath'
import { estimateNetMonthly } from '@/utils/taxEstimate'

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

const money = (value) => `$${Math.round(value || 0).toLocaleString()}`

// What a contribution actually costs in take-home pay. This is the most
// useful thing we can tell someone at the moment they pick a percentage,
// and until now we told them nothing: traditional money comes out before
// income tax, so putting $300 in costs well under $300 of take-home — the
// gap is tax they would have paid anyway. Roth money comes out after tax,
// so it costs the full amount and buys tax-free growth instead.
const ContributionCost = ({ journeyData, percent, isRoth }) => {
  const { gross } = getIncomeFigures(journeyData, { contributionPercent: percent, isRoth })
  if (!(gross > 0) || !(percent > 0)) return null

  const taxOptions = getTaxEstimateOptions(journeyData)
  const contribution = Math.round(gross * (percent / 100))
  const payWithout = estimateNetMonthly(gross, { ...taxOptions, preTaxRate: 0, postTaxRate: 0 })
  const payWith = estimateNetMonthly(gross, {
    ...taxOptions,
    preTaxRate: isRoth ? 0 : percent,
    postTaxRate: isRoth ? percent : 0,
  })
  const cost = Math.max(0, payWithout - payWith)
  const taxSaved = Math.max(0, contribution - cost)

  // Only the *increase* has to come out of money that is currently spare:
  // whatever they already contribute is already accounted for in their
  // budget, so charging them for it twice would call a 1% bump
  // unaffordable for anyone already contributing a lot.
  const savedPercent = Number(journeyData.userContribution) || 0
  const payAtSaved = estimateNetMonthly(gross, {
    ...taxOptions,
    preTaxRate: journeyData.contributingRothIn401k === true ? 0 : savedPercent,
    postTaxRate: journeyData.contributingRothIn401k === true ? savedPercent : 0,
  })
  const extraCost = Math.max(0, payAtSaved - payWith)
  const { free, exceedsFree } = getAffordabilityNote(journeyData, extraCost)

  return (
    <div className="mt-6 animate-fadeIn rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-amber-700">What that costs you</p>
      <div className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <p className="mb-1 text-primary-600">Into your 401(k)</p>
          <p className="font-bold text-primary-900">{money(contribution)}/mo</p>
        </div>
        <div>
          <p className="mb-1 text-primary-600">Less than pay without the contribution</p>
          <p className="font-bold text-rust-700">&minus;{money(cost)}/mo</p>
        </div>
        <div>
          <p className="mb-1 text-primary-600">{isRoth ? 'Qualified withdrawals' : 'Estimated income tax deferred'}</p>
          <p className="font-bold text-accent-green-700">{isRoth ? 'Tax-free' : `${money(taxSaved)}/mo`}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-primary-700">
        {isRoth
          ? `Roth contributions are made after income tax, so the full ${money(contribution)} comes out of your take-home pay. Qualified withdrawals of contributions and earnings are tax-free.`
          : `Because traditional contributions come out before income tax, putting ${money(contribution)} a month in only costs you ${money(cost)} of take-home pay. The ${money(taxSaved)} difference is tax you would have paid anyway.`}
      </p>
      {exceedsFree && (
        <p className="mt-3 rounded-lg bg-rust-50 p-3 text-sm text-rust-800">
          <span className="font-semibold">This is more than you have spare right now.</span>{' '}
          Going from {savedPercent}% to {percent}% takes another {money(extraCost)} a month off
          your take-home, and after your expenses and anything already going into retirement you
          have about {money(free)} a month free. You can still do it &mdash; it would mean cutting
          something else, so it is worth knowing before you set it up rather than after.
        </p>
      )}
      <p className="mt-2 text-xs text-primary-500">
        {journeyData.incomeEntryBasis === 'net' && journeyData.incomeRetirementTreatment === 'included'
          ? 'You entered take-home after retirement deductions. Your budget keeps that take-home amount and shows your 401(k) contribution separately.'
          : 'This is an estimate. Your Budget page shows how the contribution is accounted for.'}
      </p>
    </div>
  )
}

const emptyTier = () => ({ rate: '', width: '' })

const Has401kMatch = ({ journeyData, updateJourneyData, nextStep, prevStep }) => {
  const [simpleMatch, setSimpleMatch] = useState(String(journeyData.companyMatch ?? ''))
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

  const handleNext = () => {
    updateJourneyData({
      companyMatch: unknown ? '' : Number(maximumMatch.toFixed(4)),
      employerMatchTiers: !simple && !unknown
        ? activeTiers.map(({ rate, width }) => ({ rate: Number(rate), width: Number(width) }))
        : [],
      userContribution: contributes === false ? 0 : Number(userContribution),
      matchAfterTenure: hasMatch === false ? futureMatch : null,
      canContributeRothIn401k: canRoth,
      contributingRothIn401k: canRoth === true && contributes === true ? contributingRoth : null,
    })
    transitionTo(nextStep)
  }

  return (
    <StepContainer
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

              {hasEnteredMatch && (
                <p className="rounded-lg bg-accent-green-50 p-3 text-sm text-primary-800" role="status">
                  You contribute <strong>{Number(fullMatchContribution.toFixed(1))}% of your pay</strong> to get the full match.
                  Your employer adds <strong>{Number(maximumMatch.toFixed(4))}% of your pay</strong>.
                </p>
              )}

              <InfoBox
                type="info"
                message="Don't know your match formula? Go to your company's HR site and navigate to your benefits document — there should be info on your match stored there."
                className="mb-0"
              />
            </div>
          )}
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
            <GlossaryTerm id="401k" term="401(k)" /> plan through your employer?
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

          {contributes === true && canRoth === true && (
            <div className="mt-6 animate-fadeIn">
              <label className="block text-lg sm:text-xl font-semibold text-primary-700 mb-3 text-center">
                Is that contribution going in as Roth or traditional?
              </label>
              <OptionGrid options={CONTRIBUTING_ROTH_OPTIONS} selectedValue={contributingRoth} onChange={setContributingRoth} />
            </div>
          )}

          {/* Shown as soon as the percentage is known. When the plan
              supports Roth we wait for the Roth/traditional answer too,
              since that decides whether this costs the full amount or
              noticeably less — which is the whole point of showing it. */}
          {contributes === true && userContribution !== '' && Number(userContribution) > 0
            && (canRoth !== true || contributingRoth !== null) && (
            <ContributionCost
              journeyData={journeyData}
              percent={Number(userContribution)}
              isRoth={canRoth === true && contributingRoth === true}
            />
          )}
        </div>

        <StepNavigation
          onBack={prevStep}
          onNext={handleNext}
          canGoNext={
            (unknown || hasMatch !== null)
            && contributes !== null && (contributes === false || userContribution !== '')
            && (unknown || hasMatch === true || futureMatch !== null)
            && canRoth !== null
            && (!(contributes === true && canRoth === true) || contributingRoth !== null)
          }
          isExiting={isExiting}
          className="mt-0"
        />
      </div>
    </StepContainer>
  )
}

export default Has401kMatch
