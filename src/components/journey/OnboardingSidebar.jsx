'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, ChevronDown, RotateCcw, TriangleAlert } from 'lucide-react'
import { getSectionCompletion } from './sections'

// A minimal, purpose-built nav for the Set Up wizard only — just the
// onboarding sections themselves, not the dashboard's full app shell (no
// logo, account menu, or collapse toggle; see AppSidebar.jsx for that).
// Desktop only: on a phone, the wizard's own Next/Back buttons carry the
// flow, same as Set Up having no slot in the dashboard's mobile tab bar.
const OnboardingSidebar = ({ sections, journeyData, currentSection, currentStepInSection, onGoToSection, onStartOver }) => {
  const legs = sections.map((section) => ({
    section,
    ...getSectionCompletion(section, journeyData),
  }))

  // Whichever section is active is expanded by default — only an explicit
  // click on its chevron overrides that, in either direction.
  const [expandOverrides, setExpandOverrides] = useState({})
  const isExpanded = (id) => expandOverrides[id] ?? id === currentSection
  const toggleExpanded = (id) => setExpandOverrides((prev) => ({ ...prev, [id]: !isExpanded(id) }))

  return (
    <aside className="hidden md:flex md:flex-col absolute top-0 left-0 bottom-0 z-40 w-72 border-r border-rail-border bg-rail px-5 py-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-canvas-muted hover:text-canvas-heading mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Back to Home
      </Link>

      <h2 className="text-lg font-bold text-canvas-heading mb-3">Set Up</h2>

      <ol className="min-h-0 flex-1 space-y-2 overflow-y-auto">
        {legs.map(({ section, steps, completedSteps, staleSteps, isFullyCompleted }) => {
          const hasStale = staleSteps.length > 0
          const isCurrentSection = section.id === currentSection
          const hasSubSteps = section.multipleSteps && steps.length > 1
          const expanded = isExpanded(section.id)

          return (
            <li key={section.id}>
              <div className={`flex items-center rounded-md ${isCurrentSection ? 'bg-chrome-hover' : ''}`}>
                <button
                  type="button"
                  onClick={() => onGoToSection(section.id)}
                  aria-current={isCurrentSection ? 'page' : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-chrome-hover"
                >
                  {hasStale ? (
                    <TriangleAlert className="w-3.5 h-3.5 text-canvas-accent shrink-0" aria-hidden="true" />
                  ) : isFullyCompleted ? (
                    <Check className="w-3.5 h-3.5 text-canvas-success shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full shrink-0 bg-canvas-subtle" aria-hidden="true" />
                  )}
                  <span
                    className={`truncate text-base ${
                      isCurrentSection ? 'font-bold text-canvas-heading'
                      : hasStale ? 'text-canvas-highlight'
                      : isFullyCompleted ? 'text-canvas-text'
                      : 'text-canvas-subtle'
                    }`}
                  >
                    {section.title}
                  </span>
                </button>
                {hasSubSteps && (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(section.id)}
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} ${section.title}`}
                    aria-expanded={expanded}
                    className="grid size-8 shrink-0 place-items-center rounded-md text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading"
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </button>
                )}
              </div>

              {hasSubSteps && expanded && (
                <ol className="ml-4 mt-1 space-y-1 border-l border-rail-border pl-3">
                  {steps.map((step, index) => {
                    const isCurrentStep = isCurrentSection && index === currentStepInSection
                    const isStepStale = staleSteps.includes(index)
                    const isStepComplete = completedSteps.includes(index)
                    return (
                      <li key={step.name}>
                        <button
                          type="button"
                          onClick={() => onGoToSection(section.id, index)}
                          aria-current={isCurrentStep ? 'page' : undefined}
                          className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-chrome-hover ${isCurrentStep ? 'bg-chrome-hover' : ''}`}
                        >
                          {isStepStale ? (
                            <TriangleAlert className="w-3 h-3 text-canvas-accent shrink-0" aria-hidden="true" />
                          ) : isStepComplete ? (
                            <Check className="w-3 h-3 text-canvas-success shrink-0" aria-hidden="true" />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full shrink-0 bg-canvas-subtle/60" aria-hidden="true" />
                          )}
                          <span className={`truncate ${isCurrentStep ? 'font-bold text-canvas-heading' : 'text-canvas-subtle'}`}>
                            {step.name}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
            </li>
          )
        })}
      </ol>

      <button
        type="button"
        onClick={onStartOver}
        className="mt-4 flex items-center gap-2 rounded-lg border-t border-rail-border px-2 pt-4 text-sm font-medium text-canvas-muted hover:text-canvas-heading"
      >
        <RotateCcw className="w-4 h-4" aria-hidden="true" /> Start Over
      </button>
    </aside>
  )
}

export default OnboardingSidebar
