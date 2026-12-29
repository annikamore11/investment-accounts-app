'use client'

import { useEffect, useState } from 'react'
import { annualEarningsCents, spaxxYear, sweepApy, sweepUrl } from '@/utils/savingsRates'
import { formatCents } from '@/utils/paycheckPlan'
import { getBankExamples, getSpaxxQuote, getSweepQuote } from '@/app/savingsComparison'

const date = day => new Date(day).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })
const minimum = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(value)
const link = 'underline underline-offset-2'
const cashOptionsUrl = 'https://www.fidelity.com/spend-save/faqs-cash-management-account'

function useComparison(load, eager = false) {
  const [requested, setRequested] = useState(eager)
  const [data, setData] = useState()
  useEffect(() => {
    if (!requested || data !== undefined) return
    let active = true
    load().then(value => {
      if (active) setData(value)
    }).catch(() => {
      if (active) setData(null)
    })
    return () => { active = false }
  }, [requested, data, load])
  function onToggle(event) {
    if (event.currentTarget.open) setRequested(true)
  }
  return { data, loading: requested && data === undefined, refresh: () => setData(undefined), onToggle }
}

function SweepSource({ quote }) {
  return <a className={link} href={sweepUrl} target="_blank" rel="noreferrer">
    Fidelity Cash Management rates{quote && ` · ${date(quote.date)}`}
  </a>
}

function SweepTiers({ quote }) {
  return <div className="text-sm tabular-nums">
    <p>Under $100,000 · <strong>{quote.apy.toFixed(2)}% APY</strong></p>
    <p>$100,000 and up · <strong>{quote.upperApy.toFixed(2)}% APY</strong></p>
  </div>
}

function SpaxxEarnings({ year, rate, balanceCents, monthlyCents }) {
  return <>
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 className="font-semibold">Estimated total earnings in 1 year</h3>
      <span className="text-[14px] tabular-nums">{rate.toFixed(2)}% 7-day yield</span>
    </div>
    <p className="mt-1 text-3xl font-semibold tabular-nums">{formatCents(year.earnings)}</p>
    {year.deposits > 0 && <p className="mt-2 leading-relaxed">
      Includes earnings on {balanceCents > 0 && 'your current balance and '}all 12 monthly deposits of {formatCents(monthlyCents)}.
    </p>}
    <details className="mt-2 text-[14px]">
      <summary className="cursor-pointer py-1 font-medium">See projected balance</summary>
      <dl className="mt-2 space-y-1 tabular-nums">
        <div className="flex justify-between gap-2"><dt>Starting balance</dt><dd>{formatCents(balanceCents)}</dd></div>
        {year.deposits > 0 && <div className="flex justify-between gap-2"><dt>Your deposits</dt><dd>+{formatCents(year.deposits)}</dd></div>}
        <div className="flex justify-between gap-2"><dt>Total earnings</dt><dd>+{formatCents(year.earnings)}</dd></div>
        <div className="flex justify-between gap-2 border-t border-current/20 pt-2 font-semibold"><dt>Balance in 1 year</dt><dd>{formatCents(year.endingBalance)}</dd></div>
      </dl>
    </details>
    <p className="mt-2 text-[13px] leading-relaxed">
      Assumes a steady yield, {year.deposits > 0 && 'month-end deposits, '}monthly dividend reinvestment and no withdrawals. The yield can change.
    </p>
  </>
}

export function CurrentCashRate({ type, balanceCents, monthlyCents = 0 }) {
  const spaxx = type === 'money-market'
  const supported = spaxx || type === 'fidelity-sweep'
  const { data: quote, loading, refresh } = useComparison(spaxx ? getSpaxxQuote : getSweepQuote, supported)
  const plan = monthlyCents > 0 && <p className="mt-3 text-sm text-canvas-muted">
    Your paycheck plan sets aside {formatCents(monthlyCents)} a month for emergencies.
  </p>
  if (!supported) return plan
  const rate = spaxx ? quote?.yield : sweepApy(quote, balanceCents)
  const year = spaxx && spaxxYear(balanceCents, monthlyCents, rate)
  const earnings = spaxx ? null : annualEarningsCents(balanceCents, rate)
  return <>
    <div className="mt-4 rounded-xl bg-plan-highlight-surface p-4 text-sm text-plan-action" aria-live="polite">
      {loading ? (spaxx ? 'Getting the SPAXX yield…' : 'Getting the sweep APY…') : quote ? <>
        {year ? <SpaxxEarnings {...{ year, rate, balanceCents, monthlyCents }} /> : <>
          {rate == null ? <SweepTiers quote={quote} /> : <dl className="flex flex-wrap gap-x-4 gap-y-3 sm:gap-x-12">
            <div>
              <dt className="text-[14px]">{spaxx ? '7-day yield' : 'Cash Management APY'}</dt>
              <dd className="text-xl font-semibold tabular-nums sm:text-2xl">{rate.toFixed(2)}%</dd>
            </div>
            {earnings != null && <div>
              <dt className="text-[14px]">Est. 1-year earnings</dt>
              <dd className="text-xl font-semibold tabular-nums sm:text-2xl">{formatCents(earnings)}</dd>
            </div>}
          </dl>}
          <p className="mt-2 leading-relaxed">
            {spaxx ? 'The yield' : 'The APY'} can change.
            {earnings != null && <> This example assumes it stays the same on {formatCents(balanceCents)} with no deposits or withdrawals.</>}
          </p>
        </>}
        <p className="mt-2 text-[13px]">{spaxx
          ? <><a className={link} href={quote.url} target="_blank" rel="noreferrer">{quote.source}</a> · {date(quote.date)} · No FDIC insurance</>
          : <SweepSource quote={quote} />}</p>
      </> : spaxx ? <>SPAXX yield unavailable. <button type="button" className={link} onClick={refresh}>Retry</button></>
        : <>Sweep APY unavailable. <SweepSource /></>}
    </div>
    <p className="mt-3 text-sm leading-relaxed">{spaxx
      ? 'If SPAXX is your core position, Fidelity invests new cash deposits in SPAXX automatically.'
      : 'Fidelity places cash with participating banks. FDIC coverage applies to eligible deposits up to applicable limits.'}</p>
    {!year && plan}
  </>
}

function OtherBanks({ accent }) {
  const { data: banks, loading, refresh, onToggle } = useComparison(getBankExamples)
  return (
    <details className="border-t border-current/15 pt-2" onToggle={onToggle}>
      <summary className={`cursor-pointer py-2 font-semibold ${accent}`}>Explore high-yield savings at other banks</summary>
      {loading ? <p role="status">Getting savings rates…</p> : banks?.length ? <>
        <p className="mt-1 text-[13px] leading-relaxed">Highest APYs among the <a className={link} href="https://usrates.ratesonar.com/savings/" target="_blank" rel="noreferrer">RateSonar</a> accounts we compared. Eligibility and terms vary.</p>
        {banks.map(item => (
          <div key={item.bank} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-current/15 py-3">
            <a className={`font-medium ${link}`} href={item.url} target="_blank" rel="noreferrer">{item.bank}</a>
            <strong className="tabular-nums">{item.apy.toFixed(2)}% APY</strong>
            <p className="mt-1 w-full text-[13px]">{item.product} · {date(item.date)}
              {item.minimum != null && (item.minimum === 0 ? ' · No minimum deposit' : ' · ' + minimum(item.minimum) + ' minimum deposit')}
            </p>
          </div>
        ))}
      </> : banks !== undefined && (
        <p role="status">Savings rates are unavailable. <button type="button" className={link} onClick={refresh}>Retry bank rates</button></p>
      )}
    </details>
  )
}

export default function SavingsComparison({ onboarding = false, currentType }) {
  const { data: fund, loading, refresh, onToggle } = useComparison(getSpaxxQuote)
  const sweepRequest = useComparison(getSweepQuote)
  const sweep = sweepRequest.data
  const showFund = currentType !== 'money-market'
  const showSweep = currentType !== 'fidelity-sweep'
  function loadRates(event) {
    if (showSweep) sweepRequest.onToggle(event)
    if (showFund) onToggle(event)
  }
  const accent = onboarding ? 'text-accent-green-700' : 'text-plan-action'
  return (
    <details className="mt-2 text-sm" onToggle={loadRates}>
      <summary className={`cursor-pointer py-2 font-medium ${accent}`}>Compare emergency savings options</summary>
      <div className={`mt-2 space-y-4 rounded-xl p-4 sm:p-5 ${onboarding ? 'bg-onboarding-field text-primary-800' : 'bg-plan-highlight-surface text-canvas-text'}`}>
        <p className="border-b border-current/15 pb-4 leading-relaxed">
          <strong>Rates and yields can change.</strong> The option that pays the most today might come in second next week.
          High-yield savings accounts and money market funds typically earn more than a basic savings account that pays very little interest.
        </p>
        <div>
          <h4 className="text-base font-semibold">{showFund && showSweep ? 'Keeping cash at Fidelity' : 'Another option at Fidelity'}</h4>
          <p className="mt-1 leading-relaxed">A Fidelity <a className={link} href={cashOptionsUrl} target="_blank" rel="noreferrer">Cash Management Account</a> can hold uninvested cash in SPAXX or the FDIC deposit sweep.</p>
        </div>
        {showFund && <div className={`rounded-lg p-4 ${onboarding ? 'border border-primary-300 bg-onboarding-paper' : 'bg-chrome-panel'}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h5 className="font-semibold">Fidelity SPAXX</h5>
            <div aria-live="polite">
              {loading ? <span className="text-[13px]">Getting yield…</span> : fund ? (
                <span className={accent}><strong className="text-xl tabular-nums">{fund.yield.toFixed(2)}%</strong> 7-day yield</span>
              ) : fund === null && <button type="button" className={link} onClick={refresh}>Retry SPAXX yield</button>}
            </div>
          </div>
          <p className="mt-2 leading-relaxed">If SPAXX is your core position, new cash deposits go into this money market fund automatically. <strong>No separate purchase needed.</strong></p>
          <p className="mt-2 text-[13px]">No FDIC insurance{fund && <> · <a className={link} href={fund.url} target="_blank" rel="noreferrer">{fund.source}</a> · {date(fund.date)}</>}</p>
        </div>}
        {showSweep && <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h5 className="font-semibold">FDIC-insured deposit sweep</h5>
            <div className={accent} aria-live="polite">
              {sweepRequest.loading ? 'Getting sweep APY…' : sweep ? (
                sweep.apy === sweep.upperApy
                  ? <span><strong className="text-xl tabular-nums">{sweep.apy.toFixed(2)}%</strong> APY</span>
                  : <SweepTiers quote={sweep} />
              ) : sweep === null && <button type="button" className={link} onClick={sweepRequest.refresh}>Retry sweep APY</button>}
            </div>
          </div>
          <p className="mt-1 leading-relaxed">Fidelity sends cash to participating banks, where eligible deposits have FDIC coverage up to applicable limits.</p>
          <p className="mt-2 text-[13px]"><SweepSource quote={sweep} /></p>
        </div>}
        <p className="text-[13px] leading-relaxed">APY includes a year of compounding. A 7-day yield shows what a fund’s past week of income would look like over a year.</p>
        <OtherBanks accent={accent} />
      </div>
    </details>
  )
}
