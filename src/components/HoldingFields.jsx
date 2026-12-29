'use client'

import { useEffect, useMemo, useState } from 'react'
import { investmentTypes } from '@/utils/retirementInvestments'
import { guideFunds } from '@/utils/symbolDirectory'
import InvestmentSearch from './InvestmentSearch'

export const logExplanation = 'This is your personal log for planning. Monjoy won’t place trades, move money or change your account.'

export const blankHolding = { type: '', name: '', percent: '' }

const requests = new Map()
function loadDirectory(url) {
  if (!requests.has(url)) requests.set(url, fetch(url)
    .then(response => response.ok ? response.json() : [])
    .catch(() => [])
    .finally(() => requests.delete(url)))
  return requests.get(url)
}

export default function HoldingFields({ label, draft, setDraft, error, total, allowClear = false, onboarding = false, planned = false }) {
  const [symbols, setSymbols] = useState(null)
  const [funds, setFunds] = useState(null)
  const [searching, setSearching] = useState(false)
  useEffect(() => {
    let mounted = true
    loadDirectory('/api/symbols').then(items => { if (mounted) setSymbols(items) })
    loadDirectory('/api/symbols?group=funds').then(items => { if (mounted) setFunds(items) })
    return () => { mounted = false }
  }, [])
  const directory = useMemo(() => {
    const entries = new Map()
    for (const list of [funds, guideFunds, symbols]) {
      for (const item of list ?? []) entries.set(item.symbol, item)
    }
    return [...entries.values()]
  }, [symbols, funds])
  const status = !symbols || !funds ? 'loading' : !symbols.length || !funds.length ? 'partial' : 'ready'
  const untouched = draft.length === 1 && draft[0] === blankHolding
  const change = (index, patch) => setDraft(draft.map((row, i) => i === index ? { ...row, ...patch } : row))
  const action = `min-h-11 text-sm font-semibold hover:underline ${onboarding ? 'text-accent-green-700' : 'text-plan-action'}`
  const field = `mt-1 min-h-11 w-full min-w-0 rounded-lg border px-3 text-base ${onboarding ? 'border-primary-300 bg-onboarding-field text-primary-900' : 'border-chrome-border bg-chrome text-canvas-heading'}`
  return (
    <div className={`space-y-2 text-sm ${onboarding ? 'text-primary-700' : 'text-canvas-text'}`}
      onFocus={event => setSearching(event.target.getAttribute('role') === 'combobox')}
      onBlur={() => setSearching(false)}>
      <p>Search stocks, ETFs and mutual funds by name or ticker. Select a result to fill in the type, or choose one manually.
        {planned && ' Add percentages totaling 100% to see an example split.'}</p>
      {status === 'partial' && <p role="status">Some listings are unavailable. You can still enter a holding manually.</p>}
      {draft.map((row, index) => (
        <fieldset key={index} className={`min-w-0 rounded-xl border px-3 py-2 ${onboarding ? 'border-primary-300' : 'border-chrome-border'}`}>
          <legend className="px-1 font-semibold">{label} investment {index + 1}</legend>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_6rem]">
            <InvestmentSearch row={row} change={patch => change(index, patch)} field={field}
              directory={directory} status={status} onboarding={onboarding} />
            <label className="min-w-0">Investment type
              <select className={field} value={row.type} required onChange={(event) => change(index, { type: event.target.value })}>
                <option value="" disabled>Auto or select</option>
                {investmentTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label className="min-w-0">Share (%)
              <input className={field} inputMode="decimal" value={row.percent ?? ''} onChange={(event) => change(index, { percent: event.target.value })} />
            </label>
          </div>
          {(allowClear || draft.length > 1) && (
            <button className={action} type="button" aria-label={`Remove ${label} investment ${index + 1}`} onClick={() => setDraft(draft.filter((_, i) => i !== index))}>Remove</button>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <button type="button" className={action} onClick={() => setDraft([...draft, blankHolding])}>+ Add investment</button>
        <p aria-live="polite" hidden={searching && draft.some(row => !row.type)} className={error && !untouched && !onboarding ? 'text-plan-warning' : ''}>
          {(!untouched && error) || (draft.length === 0 ? 'Saving will clear your recorded holdings for this account.'
            : planned ? `${total || 0}% of future deposits assigned`
              : total ? `${total}% of the account recorded` : 'Share is the percentage of this account.')}
        </p>
      </div>
    </div>
  )
}
