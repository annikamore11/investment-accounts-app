export default function FundResearch({ onboarding = false }) {
  const link = onboarding ? 'text-accent-green-700' : 'text-plan-action'
  const surface = onboarding ? 'border-primary-300 bg-onboarding-field text-primary-800' : 'border-chrome-border bg-chrome text-canvas-text'

  return (
    <details className="mt-1 text-sm leading-relaxed">
      <summary className={`w-fit cursor-pointer py-2.5 font-semibold ${link}`}>How to research a fund</summary>
      <div className={`max-w-prose space-y-3 rounded-xl border p-4 ${surface}`}>
        <p>Search for the fund’s name or ticker (its short code) on your provider’s site. Open the fact sheet or summary prospectus.</p>
        <ol className="list-decimal space-y-3 pl-5 marker:font-semibold">
          <li><strong>Read the objective.</strong> What does the fund aim to do? Check the main risks and whether you could wait out a drop before you need the money.</li>
          <li><strong>Look at the holdings.</strong> These are the investments inside the fund. Check how much is in stocks, bonds and cash, then look at the largest companies, industries and countries.</li>
          <li><strong>Check for overlap.</strong> Two funds that track the same index can own nearly identical stocks. Compare their largest holdings with what you already own. What would the second fund add?</li>
          <li><strong>Compare annual costs.</strong> Look for the expense ratio. On a steady $1,000 balance, 0.10% costs about $1 a year and 1% costs about $10. Check for trading and advisory fees too.</li>
        </ol>
        <a className={`inline-block font-medium underline underline-offset-4 ${link}`} href="https://www.investor.gov/introduction-investing/getting-started/asset-allocation" target="_blank" rel="noopener noreferrer">Learn about diversification at Investor.gov</a>
      </div>
    </details>
  )
}
