'use client'

import { useEffect, useRef, useState } from 'react'
import { GLOSSARY_GROUPS, getSectionIntro } from '@/utils/glossary'

// The browsable reference for every account and bit of jargon in the app.
// Its content comes from utils/glossary.js, which the inline popovers in
// the step questions read from too, so a term is defined once and reads
// the same wherever it is met.
//
// One scroll, not tabs — same rule as the topic pages. The row of links
// under the heading jumps down the page rather than swapping panels, so
// nothing is ever hidden behind a control.

export const termAnchorId = (id) => `term-${id}`

const Entry = ({ id, term, aka, what, why, focused }) => (
  <div
    id={termAnchorId(id)}
    tabIndex={-1}
    className={`scroll-mt-4 border-t border-chrome-border py-5 first:border-t-0 first:pt-0 ${
      focused ? 'bg-chrome-hover' : ''
    }`}
  >
    <h3 className="font-semibold text-canvas-heading">{term}</h3>
    {aka && <p className="mt-0.5 text-xs text-canvas-subtle">{aka}</p>}
    <p className="mt-2 max-w-prose text-sm leading-relaxed text-canvas-text">{what}</p>
    <p className="mt-3 max-w-prose border-l-2 border-chrome-border pl-3 text-sm leading-relaxed text-canvas-muted">{why}</p>
  </div>
)

// One sentence under a section's title saying what it is, with a way into
// the full definition. This replaced a row of every relevant term at the
// foot of the page: that read as a dump of jargon rather than as help, and
// it arrived after the questions instead of before them.
//
// Rendered in two places, which is the point: a section's own page, and the
// header above its questions. A beta user answered every emergency-fund
// question without ever learning what an emergency fund was, because the
// only sentence that said so was on a page he had clicked past. Spacing
// differs between the two, so the caller passes its own.
export const SectionIntro = ({ sectionId, onOpenGlossary, sentence, className = '-mt-3 mb-6' }) => {
  const intro = getSectionIntro(sectionId)
  if (!sentence && !intro) return null

  return (
    <p className={`max-w-prose leading-relaxed text-canvas-muted ${className}`}>
      {sentence ?? intro.sentence}{' '}
      {intro && onOpenGlossary && (
        <button
          type="button"
          onClick={() => onOpenGlossary(intro.termId)}
          className="whitespace-nowrap text-sm font-medium text-plan-action hover:underline"
        >
          Learn more
        </button>
      )}
    </p>
  )
}

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

export default function GlossaryPage({ focusTermId }) {
  const heading = useRef(null)
  const [search, setSearch] = useState('')
  const query = normalize(search)
  const groups = query ? GLOSSARY_GROUPS.map((group) => ({
    ...group,
    terms: group.terms.filter(({ term, aka }) =>
      normalize(term).includes(query) || normalize(aka ?? '').includes(query)),
  })).filter(({ terms }) => terms.length) : GLOSSARY_GROUPS

  useEffect(() => {
    // Arriving from a section's "Words on this page" means arriving for one
    // definition, so go to it rather than to the top of a long page. The
    // heading still takes focus when no term was asked for, so keyboard and
    // screen-reader users land somewhere sensible either way.
    const target = focusTermId && document.getElementById(termAnchorId(focusTermId))
    if (target) {
      target.scrollIntoView({ block: 'start' })
      target.focus?.({ preventScroll: true })
      return
    }
    heading.current?.focus({ preventScroll: true })
  }, [focusTermId])

  return (
    <div className="plan-type mb-10 space-y-7">
      <header>
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-tight text-canvas-heading outline-none md:text-4xl">
          Financial glossary
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-canvas-muted">
          Look up a term to see what it means and how it affects your plan.
        </p>
        <input
          type="search"
          aria-label="Search financial terms"
          placeholder="Search terms like 401(k) or Roth IRA"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="mt-5 min-h-12 w-full max-w-lg rounded-lg border border-chrome-border bg-chrome-panel px-4 text-sm text-canvas-heading placeholder:text-canvas-subtle"
        />
      </header>

      {query ? (
        <p role="status" className="text-sm text-canvas-muted">
          {groups.length ? `Matching terms · ${groups.reduce((count, group) => count + group.terms.length, 0)}` : 'No matching terms. Try a shorter search.'}
        </p>
      ) : (
        <nav aria-label="Jump to a group" className="flex flex-wrap gap-x-5 gap-y-1">
          {GLOSSARY_GROUPS.map(({ id, title }) => (
            <a
              key={id}
              href={`#glossary-${id}`}
              className="inline-flex min-h-11 items-center text-sm font-medium text-plan-action hover:underline"
            >
              {title}
            </a>
          ))}
        </nav>
      )}

      {groups.map(({ id, title, blurb, terms }) => (
        <section key={id} id={`glossary-${id}`} aria-labelledby={`glossary-${id}-heading`} className="scroll-mt-4">
          <h2 id={`glossary-${id}-heading`} className="font-medium text-canvas-heading">{title}</h2>
          {!query && <p className="mt-1 max-w-prose text-sm text-canvas-muted">{blurb}</p>}
          <div className="plan-surface mt-3">
            {terms.map((entry) => (
              <Entry key={entry.id} {...entry} focused={entry.id === focusTermId} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
