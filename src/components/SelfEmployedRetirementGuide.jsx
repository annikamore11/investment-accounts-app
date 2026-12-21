const sourceClass = 'inline-flex min-h-11 items-center text-sm font-medium text-plan-action hover:underline'

export default function SelfEmployedRetirementGuide({ onOpenPaycheckPlan }) {
  return (
    <div className="space-y-4">
      <section className="plan-surface space-y-2">
        <h2 className="font-semibold text-canvas-heading">Choose an account for additional savings</h2>
        <p className="text-sm leading-relaxed text-canvas-text">
          If you have room to save more after contributing to an IRA, compare a SEP IRA and a solo 401(k).
          A solo 401(k) generally covers a business owner with no employees other than a spouse.
          Eligibility and contribution rules depend on your business and income.
        </p>
        <a className={sourceClass} href="https://www.irs.gov/retirement-plans/retirement-plans-for-self-employed-people" target="_blank" rel="noreferrer">
          Compare retirement accounts at the IRS
        </a>
      </section>
      <section className="plan-surface space-y-2">
        <h2 className="font-semibold text-canvas-heading">Check what happens after you contribute</h2>
        <p className="text-sm leading-relaxed text-canvas-text">
          After you transfer money into a retirement account, check its cash balance and holdings. The contribution may sit in cash until you choose investments or set up a recurring purchase.
        </p>
        <a className={sourceClass} href="https://www.investor.gov/introduction-investing" target="_blank" rel="noreferrer">
          Read Investor.gov’s introduction to investing
        </a>
      </section>
      <section className="plan-surface space-y-2">
        <h2 className="font-semibold text-canvas-heading">Learn what you can invest in</h2>
        <p className="text-sm leading-relaxed text-canvas-text">
          Stock funds let you invest in many companies through one purchase. Broad funds spread that exposure across companies and industries, and can still lose value.
          Bond funds and target-date funds are other options to compare. Look at what the fund holds, its costs, and how much risk you can take given when you’ll need the money.
        </p>
        <a className={sourceClass} href="https://www.investor.gov/introduction-investing/getting-started/asset-allocation" target="_blank" rel="noreferrer">
          Learn how diversification works
        </a>
      </section>
      <button type="button" className="plan-action" onClick={onOpenPaycheckPlan}>Review what fits in my Paycheck Plan</button>
    </div>
  )
}
