'use server'

import { cashManagementSweep, craneQuote, craneUrl, fidelityQuote, fidelityUrl, rateSonarUrl, savingsExamples, sweepRatesUrl } from '@/utils/savingsRates'

async function read(url, parse, fallback) {
  try {
    const response = await fetch(url, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(6000) })
    if (response.ok) return parse(await response.text())
  } catch {
    // A provider outage shouldn't hide the other comparison or block a step.
  }
  return fallback
}

export async function getSpaxxQuote() {
  const crane = await read(craneUrl, craneQuote, null)
  return crane ?? read(fidelityUrl, fidelityQuote, null)
}

export async function getSweepQuote() {
  return read(sweepRatesUrl, text => cashManagementSweep(JSON.parse(text)), null)
}

// Only fetch bank examples when someone wants to compare outside Fidelity.
export async function getBankExamples() {
  return read(rateSonarUrl, text => savingsExamples(JSON.parse(text)), [])
}
