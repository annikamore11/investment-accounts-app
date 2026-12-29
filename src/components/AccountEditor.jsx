'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { accountDraft, accountEdit, goalBrokerage } from '@/utils/accountEdits'
import { GOAL_LOCATIONS } from '@/utils/goalAccount'
import { EMERGENCY_ACCOUNTS, emergencyAccount, emergencyAccountLabel } from './journey/sections/EmergencyFund/accountTypes'
import HoldingFields, { blankHolding } from './HoldingFields'

const field = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-chrome-border bg-chrome px-3 text-base font-normal text-canvas-heading'

export default function AccountEditor({ data, account, onSave, onCancel, planOnly = false }) {
  const dialog = useRef(null)
  const [initial] = useState(() => {
    const saved = accountDraft(data, account)
    return planOnly && !saved.planned ? { ...saved, planned: true, holdings: [blankHolding] } : saved
  })
  const [draft, setDraft] = useState(initial)
  const patch = fields => setDraft(previous => ({ ...previous, ...fields }))
  const emergency = account.id === 'emergency'
  const goal = account.id === 'goal'
  const investments = !emergency && (!goal || goalBrokerage(draft.location))
  const { fields, total, error } = accountEdit(data, account, draft)
  const changed = JSON.stringify(draft) !== JSON.stringify(initial)

  useLayoutEffect(() => {
    const panel = dialog.current
    panel.showModal()
    return () => panel.close()
  }, [])

  const selectType = type => {
    const fixed = emergencyAccount(type)?.institution
    const provider = type === initial.type ? initial.provider : emergencyAccount(draft.type)?.institution ? '' : draft.provider
    patch({ type, provider: fixed || provider })
  }
  const submit = event => {
    event.preventDefault()
    if (fields && changed) onSave(fields)
  }

  return (
    <dialog ref={dialog} aria-labelledby="edit-account-title" onCancel={onCancel}
      className="m-auto max-h-[90dvh] w-[min(94vw,46rem)] overflow-y-auto overscroll-contain rounded-2xl bg-chrome-panel px-4 text-canvas-text backdrop:bg-black/40 sm:px-7">
      <form onSubmit={submit}>
        <div className="flex items-center justify-between gap-3 py-4">
          <h2 id="edit-account-title" className="text-xl font-semibold text-canvas-heading wrap-anywhere">{planOnly ? `${account.label} choices` : account.label}</h2>
          <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-chrome-hover" aria-label="Close editor" onClick={onCancel}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mb-5 text-sm text-canvas-muted">{planOnly
          ? 'Save your own ideas separately from your current holdings. No trades will be placed.'
          : 'Changes update your Monjoy plan and financial snapshot. Nothing changes at your bank or brokerage.'}</p>
        <div className="space-y-4">
          {emergency && <label className="block font-medium">Account type
            <select className={field} value={draft.type} onChange={event => selectType(event.target.value)}>
              <option value="" disabled>Choose an account type</option>
              {initial.type && !emergencyAccount(initial.type) && <option value={initial.type}>{emergencyAccountLabel(initial.type) || 'Other account'}</option>}
              {EMERGENCY_ACCOUNTS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>}
          {goal && <label className="block font-medium">Where you keep this money
            <select className={field} value={draft.location} onChange={event => patch({ location: event.target.value })}>
              <option value="" disabled>Choose an account</option>
              {GOAL_LOCATIONS.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>}
          {!planOnly && !goal && !(emergency && emergencyAccount(draft.type)?.institution) && <label className="block font-medium">Provider (optional)
            <input className={field} value={draft.provider} maxLength={80} onChange={event => patch({ provider: event.target.value })} />
          </label>}
          {emergency && <label className="block font-medium">Emergency savings balance ($)
            <input className={field} inputMode="decimal" value={draft.balance} onChange={event => patch({ balance: event.target.value })} />
          </label>}
          {goal && !investments && initial.holdings.length > 0 && <p className="text-sm text-plan-warning">
            Saving a cash account will remove the investment list for this goal from your plan.
          </p>}
          {goal && investments && data.investingGoals?.[0]?.approach === 'cash' && <p className="text-sm text-plan-warning">
            Saving this investment account will switch your goal from saving in cash to investing.
          </p>}
          {investments && <div className="space-y-3 border-t border-chrome-border pt-4">
            <h3 className="font-semibold text-canvas-heading">{draft.planned ? 'Planned investments' : 'Current holdings'}</h3>
            {!planOnly && initial.planned && <label className="flex items-center gap-2 text-sm">
              <input className="size-5 shrink-0 accent-plan-action" type="checkbox" checked={!draft.planned}
                onChange={event => patch({ planned: !event.target.checked })} />
              I now own these investments. Replace my recorded holdings with this list.
            </label>}
            {draft.holdings.length > 0 && (goal ? draft.location !== initial.location : draft.provider.trim() !== initial.provider) &&
              <p className="text-sm text-plan-warning">Check that the investments below belong to this account before saving.</p>}
            {draft.holdings.length > 0 ? <HoldingFields label={account.label} draft={draft.holdings}
              setDraft={holdings => patch({ holdings })} error={error} total={total}
              allowClear={!planOnly || initial.holdings[0] !== blankHolding} planned={draft.planned} />
              : <div className="text-sm">
                <p>{initial.holdings.length ? 'Saving will clear this list in Monjoy.' : 'No investments listed yet.'}</p>
                <button type="button" className="guide-link" onClick={() => patch({ holdings: [blankHolding] })}>+ Add investment</button>
              </div>}
          </div>}
          {!investments && error && <p role="alert" className="text-sm text-plan-warning">{error}</p>}
        </div>
        <div className="sticky bottom-0 z-10 mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-chrome-border bg-chrome-panel py-3">
          <button className="plan-action disabled:opacity-50" type="submit" disabled={!fields || !changed}>Save changes</button>
          <button className="guide-link" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </dialog>
  )
}
