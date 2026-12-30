'use client'

import { useId, useState } from 'react'
import { Plus, X } from 'lucide-react'
import OptionGrid from '@/components/ui/OptionGrid'
import StepPrompt from '@/components/ui/StepPrompt'
import { formatCents } from '@/utils/paycheckPlan'
import { monthlyExtraCents, validExtras } from '@/utils/budgetExtras'

const payPeriods = { monthly: 'Monthly', semimonthly: 'Twice a month', biweekly: 'Every 2 weeks', weekly: 'Weekly' }
const billPeriods = { yearly: 'Once a year', semiannual: 'Every 6 months', quarterly: 'Every 3 months' }
const field = 'mt-1 block h-13 w-full min-w-0 rounded-lg border border-primary-300 bg-onboarding-field px-2 text-base text-primary-900'

const choices = [{ value: true, label: 'Yes' }, { value: false, label: 'No' }]

// An empty saved list means the user chose No. Keep draft items while they
// switch answers, but only preview and save the items they choose to include.
export function useBudgetExtras(saved) {
  const [include, setInclude] = useState(saved == null ? null : saved.length > 0)
  const [rows, setRows] = useState(saved ?? [])
  const onChange = next => {
    setRows(next)
    if (!next.length) setInclude(false)
  }
  return {
    value: include ? rows : [],
    complete: include === false || (include === true && rows.length > 0 && validExtras(rows)),
    question: { include, setInclude, rows, onChange },
  }
}

export default function BudgetExtras({ income = false, include, setInclude, rows, onChange }) {
  const id = useId()
  const question = income ? 'Do you have other regular income?' : 'Do you have expenses that come up a few times a year?'
  const options = income ? payPeriods : billPeriods
  const examples = income ? ['Second job', 'Rental income', 'Child support'] : ['Car repairs', 'Insurance', 'Gifts']
  const monthly = monthlyExtraCents(rows)
  const complete = validExtras(rows)
  const patch = (index, fields) => onChange(rows.map((row, i) => i === index ? { ...row, ...fields } : row))

  return <section className="my-7 text-sm leading-relaxed text-primary-700">
    <StepPrompt label={question} />
    <p className="-mt-1 mb-3">{income
      ? 'Think of a second job, rent you receive or child support. We’ll add the amount you can count on to your monthly budget.'
      : 'Think of car repairs, insurance or gifts. We’ll spread the cost over the year so you know how much to set aside each month.'}</p>
    <OptionGrid options={choices} groupLabel={question} selectedValue={include} onChange={setInclude} />
    {include === false && rows.length > 0 && <p className="mt-3" role="status">
      Continuing will remove {income ? 'the other income' : 'the occasional expenses'} you entered. Choose Yes to keep {income ? 'it' : 'them'}.
    </p>}
    {include && <div className="mt-4 space-y-3">
      <p>{income
        ? 'Enter what you keep after taxes and costs each time. Skip pay and bonuses already listed, and benefits you can only spend on certain things.'
        : 'Only add costs you left out of your monthly total. For a $600 insurance bill every six months, enter $600 and choose “Every 6 months.” For repairs, estimate a whole year.'}</p>
      {rows.map(({ label, amount, frequency }, index) => {
        const key = id + '-' + index
        return <fieldset key={key} className="min-w-0 border-t border-primary-300 pt-3">
          <legend className="sr-only">{(income ? 'Income source ' : 'Occasional expense ') + (index + 1)}</legend>
          <div className="flex items-center justify-between">
            <label className="font-semibold" htmlFor={key}>{income ? 'Income source' : 'Expense'}</label>
            <button type="button" className="inline-flex min-h-10 items-center gap-1" aria-label={'Remove ' + (label || 'entry')}
              onClick={() => onChange(rows.filter((_, i) => i !== index))}><X className="size-4" aria-hidden="true" /> Remove</button>
          </div>
          <input id={key} value={label} placeholder={income ? 'e.g. Weekend work' : 'e.g. Car insurance'} maxLength={48}
            onChange={e => patch(index, { label: e.target.value })} className={field} />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-semibold" htmlFor={key + '-amount'}>{income ? 'Take-home each time' : 'Cost each time'}</label>
              <div className={field + ' flex! items-center gap-2'}>
                <span aria-hidden="true">$</span>
                <input id={key + '-amount'} inputMode="decimal" maxLength={15} className="h-full min-w-0 grow font-semibold tabular-nums"
                  placeholder="0" value={amount} onChange={e => patch(index, { amount: e.target.value })} />
              </div>
            </div>
            <label className="font-semibold">How often?
              <select value={frequency} onChange={e => patch(index, { frequency: e.target.value })} className={field}>
                {Object.entries(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
          </div>
        </fieldset>
      })}
      {!complete && <p>Enter a name and an amount above $0 for each item, or remove it.</p>}
      <p className="font-semibold text-primary-900">{rows.length ? 'Add another item' : income ? 'Choose an income source to add' : 'Choose an expense to add'}</p>
      <div className="flex flex-wrap gap-2">
        {[...examples, 'Other'].map(name => <button key={name} type="button"
          onClick={() => onChange([...rows, { label: name === 'Other' ? '' : name, amount: '', frequency: income ? 'monthly' : 'yearly' }])}
          className="inline-flex min-h-10 items-center gap-1 rounded-full border border-primary-300 px-3 font-semibold text-primary-900 hover:border-accent-green-700">
          <Plus className="size-4" aria-hidden="true" />{name}
        </button>)}
      </div>
      {monthly > 0 && <div role="status" className="rounded-lg bg-accent-green-50 p-3 text-accent-green-800">
        <p className="text-base font-semibold">{income ? 'Adds ' : 'Set aside '}{formatCents(monthly)} a month</p>
        {income ? 'We include the monthly average in your budget. Wait for each deposit before using it.'
          : 'We’ll leave this out of the money available for goals. If a bill is due soon, check that you have enough for the first payment.'}
      </div>}
    </div>}
  </section>
}
