'use client'

import { useId, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import TierCard from './TierCard'

// The plan tab's own content — every topic page ends up with this one, so
// the shell builds it rather than each page repeating it.
const PlanPanel = ({ tiers, journeyData, onUpdate, onOpenGuide }) => (
  <div className="card">
    <h2 className="font-bold text-primary-900 mb-4">Your steps from your Financial Flight Path</h2>
    {tiers.length > 0 ? (
      <div className="space-y-4">
        {tiers.map((tier) => (
          <TierCard key={tier.id} tier={tier} journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />
        ))}
      </div>
    ) : (
      <p className="text-sm text-primary-600">
        Nothing to flag here right now &mdash; finish Set Up for this section to see tasks here.
      </p>
    )}
  </div>
)

const TabBar = ({ tabs, activeId, onSelect, idPrefix }) => (
  <div
    role="tablist"
    aria-label="Sections of this page"
    className="mb-6 flex gap-1 overflow-x-auto border-b border-chrome-border"
  >
    {tabs.map((tab) => {
      const selected = tab.id === activeId
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${tab.id}`}
          aria-selected={selected}
          aria-controls={`${idPrefix}-panel-${tab.id}`}
          onClick={() => onSelect(tab.id)}
          // -mb-px pulls each tab onto the tablist's own border so the
          // active one visibly joins its panel instead of floating above a
          // continuous line.
          className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors sm:px-4 ${
            selected
              ? 'border-canvas-accent text-canvas-heading'
              : 'border-transparent text-canvas-subtle hover:text-canvas-text'
          }`}
        >
          {tab.label}
        </button>
      )
    })}
  </div>
)

// Shared chrome for every topic page (Emergency Fund, Budget, Retirement,
// Investing) — these are always reachable from the sidebar, whether or not
// Set Up has even started for this section, so the steps list can
// legitimately be empty. Answers live and get edited here directly (see
// each topic page's own inline fields) — there's no redirect back into Set
// Up anymore.
//
// A page can lay its content out in one of two ways. Pass `tabs` — a list
// of { id, label, content } — and the page splits into tabs, with the plan
// put first and opened by default: what to do next is why someone came,
// and the rest of the page is the detail behind it. Pass `children`
// instead and it renders as one scroll with the plan at the bottom, which
// is all the empty state of a page needs.
//
// `banner` is for the one thing that outranks the tabs — an action that
// has to be taken before the rest of the page means much. It sits above
// the tab bar so it's visible whichever tab is open.
const TopicPageShell = ({ title, tiers, journeyData, onUpdate, onOpenGuide, onBack, tabs, banner, children }) => {
  const idPrefix = useId()
  const plan = {
    id: 'plan',
    label: 'Your plan',
    content: <PlanPanel tiers={tiers} journeyData={journeyData} onUpdate={onUpdate} onOpenGuide={onOpenGuide} />,
  }
  const allTabs = tabs ? [plan, ...tabs] : null
  const [activeId, setActiveId] = useState(plan.id)
  const active = allTabs?.find((tab) => tab.id === activeId) || allTabs?.[0]

  return (
    <div className="mb-14">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-semibold text-canvas-muted hover:text-canvas-heading mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Home
      </button>

      <h1 className="text-3xl md:text-4xl font-bold text-canvas-heading mb-5">{title}</h1>

      {banner}

      {allTabs ? (
        <>
          <TabBar tabs={allTabs} activeId={active.id} onSelect={setActiveId} idPrefix={idPrefix} />
          <div
            role="tabpanel"
            id={`${idPrefix}-panel-${active.id}`}
            aria-labelledby={`${idPrefix}-tab-${active.id}`}
            tabIndex={0}
          >
            {active.content}
          </div>
        </>
      ) : (
        <>
          {children}
          {plan.content}
        </>
      )}
    </div>
  )
}

export default TopicPageShell
