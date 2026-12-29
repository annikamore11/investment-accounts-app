'use client'

import { useState } from 'react'

export default function FidelityAccountHelp() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(width < 48rem)').matches)

  return (
    <div className="mt-3 space-y-3 text-sm leading-relaxed text-primary-800">
      <div role="group" aria-label="Where you’re checking Fidelity" className="grid max-w-xs grid-cols-2 gap-1 rounded-xl border border-primary-300 bg-onboarding-field p-1">
        {['Desktop', 'Mobile app'].map((label, index) => (
          <button
            type="button"
            key={label}
            aria-pressed={mobile === (index === 1)}
            onClick={() => setMobile(index === 1)}
            className="min-h-11 rounded-lg px-2 font-semibold text-primary-700 hover:bg-primary-100 aria-pressed:bg-accent-green-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <ol className="list-decimal space-y-1 pl-5 marker:font-semibold">
          {mobile ? (
            <>
              <li>In the Fidelity app, tap <strong>Home</strong> and find your emergency fund.</li>
              <li>Look at the heading above it. An <strong>Individual</strong> or <strong>Joint</strong> account under <strong>Investment</strong> may be a brokerage account.</li>
              <li>If you’re unsure, check your statement for the account type.</li>
            </>
          ) : (
            <>
              <li>In your Fidelity tab, go to <strong>Accounts &amp; Trade → Portfolio</strong>.</li>
              <li>On the left, select the account where you keep your emergency fund.</li>
              <li>Under <strong>Investment</strong>, look for <strong>Brokerage</strong> beside the number below the account name.</li>
            </>
          )}
        </ol>
      </div>
      <details className="text-primary-700">
        <summary className="w-fit cursor-pointer font-medium text-accent-green-700">Only see SPAXX or a nickname?</summary>
        <p className="mt-1 max-w-prose">SPAXX is a fund. For the account type, check the Portfolio Summary on your Fidelity statement. An IRA can also say “Brokerage,” so leave retirement accounts out of this goal.</p>
      </details>
    </div>
  )
}
