'use client'

import DollarInput from '@/components/ui/DollarInput'

export default function EmergencyBalance({ hasAccount, goal, balance, onChange }) {
  const remaining = Math.max(0, goal - balance)
  const percent = goal > 0 ? Math.min(100, Math.floor(100 * balance / goal)) : 0

  return (
    <div className="mt-6 animate-fadeIn">
      <label htmlFor="emergency-balance" className="mb-3 block">
        <span className="block text-base font-semibold text-primary-900">
          {hasAccount ? 'How much is in your emergency fund?' : 'How much could you put into a new emergency fund today?'}
        </span>
        {!hasAccount && (
          <span className="mt-1 block text-sm text-primary-600">
            Only count money left after bills. Starting at $0 is fine.
          </span>
        )}
      </label>
      <DollarInput id="emergency-balance" value={balance} onChange={onChange} compact />

      {goal > 0 && balance !== '' && (
        <div className="mt-5 text-sm font-medium tabular-nums text-primary-700">
          <div className="mb-2 flex flex-wrap justify-between gap-2">
            <span>{percent}% of your ${goal.toLocaleString('en-US')} goal</span>
            <span>{remaining > 0 ? `$${remaining.toLocaleString('en-US')} to go` : 'Goal reached'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-primary-200">
            <div className="h-full rounded-full bg-accent-green-600 transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
          </div>
        </div>
      )}
    </div>
  )
}
