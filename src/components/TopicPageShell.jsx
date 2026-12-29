'use client'

import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { SectionIntro } from './GlossaryPage'
import { PlanUpdateContext } from './PlanUpdateActions'

export const formatDollars = value => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
}).format(value)

// Only explicit guide links open a full page. The four summaries live on Home.
export default function TopicPageShell({ title, sectionState, onReviewStep, views, viewId, onChangeView, onOpenGlossary }) {
  const heading = useRef(null)
  const view = views.find(item => item.id === viewId)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [viewId])

  return (
    <PlanUpdateContext.Provider value={{ state: sectionState, onEdit: onReviewStep }}>
      <div className="plan-type mb-10">
        <button type="button" onClick={() => onChangeView(null)} className="guide-link mb-3">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to Home
        </button>
        <h1 ref={heading} tabIndex={-1} className="mb-6 text-3xl font-semibold tracking-tight text-canvas-heading outline-none md:text-4xl">
          {view?.title || title}
        </h1>
        {view ? <div className="space-y-5">{view.content}</div> : <>
          <SectionIntro sectionId={sectionState.id} onOpenGlossary={onOpenGlossary} />
          <p>This guide no longer applies to your current answers.</p>
        </>}
      </div>
    </PlanUpdateContext.Provider>
  )
}
