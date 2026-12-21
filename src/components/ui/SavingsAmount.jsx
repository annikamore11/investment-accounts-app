import { parseBalanceCents } from '@/utils/paycheckPlan'

export const retirementBalanceHint = 'Include IRAs, current and past workplace plans, and any other money set aside for retirement. Count each balance once.'

export default function SavingsAmount({ id, label, hint, value, onChange, optional = false }) {
  const invalid = value !== '' && parseBalanceCents(value) === null
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-base font-semibold text-primary-900">{label}{optional && <span className="text-sm font-normal text-primary-600"> (optional)</span>}</label>
      <p id={id + '-hint'} className="mt-1 text-sm leading-relaxed text-primary-600">{hint}</p>
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-primary-300 bg-onboarding-field p-3 focus-within:border-accent-green-600">
        <span aria-hidden="true" className="text-lg text-primary-600">$</span>
        <input
          id={id} type="text" inputMode="decimal" placeholder="0" value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid} aria-describedby={invalid ? id + '-error' : id + '-hint'}
          className="min-w-0 flex-1 bg-transparent text-lg font-semibold tabular-nums text-primary-900 outline-none"
        />
      </div>
      {invalid && <p id={id + '-error'} role="alert" className="mt-2 text-sm text-primary-700">Enter a positive amount or $0 with up to two decimal places.</p>}
    </div>
  )
}

export function RetirementSavingsAmount({ value, onChange }) {
  return (
    <SavingsAmount
      id="retirement-balance" label="How much have you saved or invested for retirement?"
      hint={retirementBalanceHint} optional value={value} onChange={onChange}
    />
  )
}
