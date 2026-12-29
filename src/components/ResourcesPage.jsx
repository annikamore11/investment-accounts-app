'use client'

import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowLeftRight, BookOpen, ChevronRight, FileSearch, Landmark } from 'lucide-react'
import GlossaryPage from './GlossaryPage'
import { FundResearchContent } from './FundResearch'
import FidelityTransfers from './journey/sections/EmergencyFund/FidelityTransfers'
import RothIraTransferGuide from './journey/sections/Retirement/RothIraTransferGuide'

const groups = [
  {
    title: 'Learn the basics',
    items: [
      { id: 'glossary', title: 'Financial glossary', detail: 'Search for a term or browse by topic.', Icon: BookOpen, Page: GlossaryPage },
      { id: 'funds', title: 'How to research a fund', detail: 'Compare holdings, risk and fees.', Icon: FileSearch, Page: FundResearchContent, showTitle: true },
    ],
  },
  {
    title: 'Move money',
    items: [
      { id: 'transfers', title: 'Emergency fund transfers', detail: 'Move money between your bank and Fidelity in either direction.', Icon: ArrowLeftRight, Page: FidelityTransfers, showTitle: true },
      { id: 'roth', title: 'Transfer a Roth IRA to Fidelity', detail: 'Move an existing Roth IRA from another provider.', Icon: Landmark, Page: RothIraTransferGuide },
    ],
  },
]

export default function ResourcesPage({ view, onOpen }) {
  const page = groups.flatMap(group => group.items).find(item => item.id === view)
  const heading = useRef(null)
  useEffect(() => {
    const title = heading.current?.querySelector('h1')
    if (title) {
      title.tabIndex = -1
      title.focus({ preventScroll: true })
    }
  }, [view])

  return (
    <div ref={heading} className="plan-type mx-auto mt-4 mb-10 max-w-3xl text-canvas-heading sm:mt-8">
      {page ? (
        <>
          <button type="button" onClick={() => onOpen(null)} className="guide-link mb-4">
            <ArrowLeft className="size-4" /> Back to Resources
          </button>
          {page.showTitle && <h1 tabIndex={-1} className="mb-5 text-3xl font-semibold tracking-tight outline-none">{page.title}</h1>}
          <page.Page />
        </>
      ) : (
        <>
          <h1 tabIndex={-1} className="font-display text-4xl tracking-tight outline-none sm:text-5xl">Resources</h1>
          {groups.map(({ title, items }) => (
            <section key={title} className="mt-8">
              <h2 className="mb-3 text-base font-semibold">{title}</h2>
              <div className="divide-y divide-chrome-border overflow-hidden rounded-2xl border border-chrome-border bg-chrome-panel">
                {items.map(({ id, title, detail, Icon }) => (
                  <button key={id} type="button" onClick={() => onOpen(id)}
                    className="flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-chrome-hover focus-visible:outline-offset-[-3px] sm:p-5">
                    <Icon aria-hidden="true" className="size-5 shrink-0 text-plan-action" strokeWidth={1.7} />
                    <span className="flex-1">
                      <span className="block font-medium">{title}</span>
                      <span className="mt-1 block text-sm leading-relaxed text-canvas-muted">{detail}</span>
                    </span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-canvas-subtle" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
