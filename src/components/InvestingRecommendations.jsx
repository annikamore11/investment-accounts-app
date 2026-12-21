'use client'

import FundResearch from './FundResearch'
import { getGoalAccountType, isShortTermGoal } from '@/utils/accountSetup'
import { TrendingUp, PiggyBank, Shield, BarChart3, Clock, AlertTriangle } from 'lucide-react'

// Fund data with Fidelity research links
const FUNDS = {
  SPAXX: {
    name: 'SPAXX',
    fullName: 'Fidelity Government Money Market Fund',
    description: 'A money market fund that invests in short-term securities.',
    riskLevel: 'money-market',
    stockPercent: 0,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/31617H102'
  },
  FASIX: {
    name: 'FASIX',
    fullName: 'Fidelity Asset Manager 20%',
    description: '20% stocks, 80% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 20,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912105'
  },
  FTANX: {
    name: 'FTANX',
    fullName: 'Fidelity Asset Manager 30%',
    description: '30% stocks, 70% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 30,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912402'
  },
  FFANX: {
    name: 'FFANX',
    fullName: 'Fidelity Asset Manager 40%',
    description: '40% stocks, 60% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 40,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912501'
  },
  FASMX: {
    name: 'FASMX',
    fullName: 'Fidelity Asset Manager 50%',
    description: '50% stocks, 50% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 50,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912204'
  },
  FSANX: {
    name: 'FSANX',
    fullName: 'Fidelity Asset Manager 60%',
    description: '60% stocks, 40% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 60,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912600'
  },
  FASGX: {
    name: 'FASGX',
    fullName: 'Fidelity Asset Manager 70%',
    description: '70% stocks, 30% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 70,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912303'
  },
  FAMRX: {
    name: 'FAMRX',
    fullName: 'Fidelity Asset Manager 85%',
    description: '85% stocks, 15% bonds/short-term investments',
    riskLevel: 'blended',
    stockPercent: 85,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315912709'
  },
  FSKAX: {
    name: 'FSKAX',
    fullName: 'Fidelity Total Market Index Fund',
    description: 'Tracks the entire US stock market',
    riskLevel: 'stocks',
    stockPercent: 100,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315911693'
  },
  FXAIX: {
    name: 'FXAIX',
    fullName: 'Fidelity 500 Index Fund',
    description: 'Tracks the S&P 500 (500 largest US companies)',
    riskLevel: 'stocks',
    stockPercent: 100,
    url: 'https://fundresearch.fidelity.com/mutual-funds/summary/315911750'
  }
}

// A short timeline changes the explanation, never the available choices.
const fundsToCompare = (riskTolerance) => {
  if (riskTolerance <= 3) return [FUNDS.FASIX, FUNDS.FTANX, FUNDS.FFANX, FUNDS.FASMX]
  if (riskTolerance <= 6) return [FUNDS.FFANX, FUNDS.FASMX, FUNDS.FSANX, FUNDS.FASGX]
  return [FUNDS.FASGX, FUNDS.FAMRX, FUNDS.FSKAX, FUNDS.FXAIX]
}

const formatAmount = (amount) => {
  if (!amount) return ''
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

const FundCard = ({ fund }) => {
  const getRiskBadge = () => {
    if (fund.riskLevel === 'money-market') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-chrome-hover text-canvas-success text-xs font-medium rounded-full">
          <Shield className="w-3 h-3" />
          Money market
        </span>
      )
    }
    if (fund.riskLevel === 'stocks') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-1 bg-rust-100 text-rust-800 text-xs font-medium rounded-full">
          <AlertTriangle className="w-3 h-3" />
          100% Stocks
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-1 bg-chrome-hover text-canvas-success text-xs font-medium rounded-full">
        <BarChart3 className="w-3 h-3" />
        {fund.stockPercent}% Stocks
      </span>
    )
  }

  const getRiskExplanation = () => {
    if (fund.riskLevel === 'money-market') {
      return 'The yield changes over time. You can lose money, and the fund has no FDIC insurance.'
    }
    if (fund.riskLevel === 'stocks') {
      return 'A stock fund can grow over time and can also fall sharply before you need the money.'
    }
    return 'Stocks and bonds can both lose value. Check the fund’s current holdings and fees before deciding.'
  }

  return (
    <div className="plan-surface border border-chrome-border/70 transition-colors hover:border-chrome-border">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="text-lg font-semibold text-canvas-heading">{fund.name}</h4>
          <p className="text-sm text-canvas-muted">{fund.fullName}</p>
        </div>
        {getRiskBadge()}
      </div>

      <p className="text-canvas-text mb-3">{fund.description}</p>

      <div className="bg-chrome-hover rounded-lg p-3 mb-4">
        <p className="text-sm text-canvas-text">{getRiskExplanation()}</p>
      </div>

      {fund.stockPercent > 0 && fund.stockPercent < 100 && (
        <div className="mb-4">
          <div className="flex justify-between text-xs text-canvas-muted mb-1">
            <span>Stocks ({fund.stockPercent}%)</span>
            <span>Other assets ({100 - fund.stockPercent}%)</span>
          </div>
          <div className="h-3 bg-chrome-hover rounded-full overflow-hidden">
            <div
              className="h-full bg-canvas-highlight"
              style={{ width: `${fund.stockPercent}%` }}
            />
          </div>
        </div>
      )}

      <a
        href={fund.url}
        target="_blank"
        rel="noopener noreferrer"
        className="plan-action w-full text-sm"
      >
        View on Fidelity
      </a>
    </div>
  )
}

export function FundComparisons({ riskTolerance }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {fundsToCompare(riskTolerance).map(fund => <FundCard key={fund.name} fund={fund} />)}
    </div>
  )
}

const InvestingRecommendations = ({ journeyData }) => {
  const goal = journeyData.investingGoals?.[0] || {}
  const riskTolerance = Number(journeyData.riskTolerance) || 5
  const shortTerm = isShortTermGoal(goal)
  const cash = getGoalAccountType(goal, journeyData.goalAccountSetup) === 'cash'
  const investments = <FundComparisons riskTolerance={riskTolerance} />

  return (
    <div className="space-y-6 mb-6">
      <div className="plan-surface plan-priority">
        <h3 className="text-xl font-semibold text-canvas-heading mb-3">{goal.name || 'Your Goal'}</h3>
        <div className="flex flex-wrap gap-4 text-sm text-canvas-text">
          {goal.amount && (
            <div className="flex items-center gap-2">
              <PiggyBank className="w-4 h-4 text-canvas-success" />
              <span><strong>Target:</strong> {formatAmount(goal.amount)}</span>
            </div>
          )}
          {goal.timeframe && (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-canvas-success" />
              <span>
                <strong>Timeline:</strong>{' '}
                {goal.timeframe === 'none'
                  ? 'No specific timeline'
                  : goal.timeframe === '<1'
                    ? 'Less than 1 year'
                    : Number(goal.timeframe) === 1 ? '1 year' : `${goal.timeframe} years`}
              </span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-canvas-success" />
            <span><strong>Risk Tolerance:</strong> {riskTolerance}/10</span>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-semibold text-canvas-heading">{cash ? 'Money market example' : 'Funds to compare'}</h3>
        <p className="text-sm text-canvas-text">
          {shortTerm
            ? 'With less than three years, a money market fund may help limit swings. Stocks and bonds could be down when you need to sell.'
            : 'Consider how a drop in value could affect your plans, especially if your date is fixed.'}
        </p>
        {!cash && <FundResearch />}
        {cash ? <FundCard fund={FUNDS.SPAXX} /> : investments}
      </section>
      <details>
        <summary className="cursor-pointer py-3 font-medium text-plan-action">
          {cash ? 'Compare stock and bond funds' : 'Compare a money market fund'}
        </summary>
        {cash ? investments : <FundCard fund={FUNDS.SPAXX} />}
      </details>

      <div className="plan-surface">
        <h4 className="font-semibold text-canvas-heading mb-2">Before You Invest</h4>
        <ul className="space-y-2 text-sm text-canvas-text">
          <li className="flex gap-2">
            <span className="text-canvas-muted font-bold">•</span>
            <span>Click &quot;View on Fidelity&quot; to research each fund&apos;s performance, fees, and details</span>
          </li>
          <li className="flex gap-2">
            <span className="text-canvas-muted font-bold">•</span>
            <span>Past performance doesn&apos;t guarantee future results</span>
          </li>
          <li className="flex gap-2">
            <span className="text-canvas-muted font-bold">•</span>
            <span>Consider consulting a financial advisor for personalized advice</span>
          </li>
        </ul>
      </div>
    </div>
  )
}

export default InvestingRecommendations
