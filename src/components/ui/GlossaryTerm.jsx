'use client'

import { useState, useEffect, useRef, useId } from 'react'
import { Info } from 'lucide-react'
import { getGlossaryEntry } from '@/utils/glossary'

// Pass `id` to pull the definition from utils/glossary.js, which is also
// what the Plain English page reads — a term then reads the same wherever
// it is met, and gets written once. `children` still works for a
// definition too specific to belong in a general glossary (a particular
// Fidelity fund, say).
const GlossaryTerm = ({ id, term, children }) => {
  const entry = id ? getGlossaryEntry(id) : null
  const [showDefinition, setShowDefinition] = useState(false)
  const popupRef = useRef(null)
  const triggerRef = useRef(null)
  const popupId = useId()

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (popupRef.current && !popupRef.current.contains(e.target)) {
        setShowDefinition(false)
      }
    }

    if (showDefinition) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showDefinition])

  // Close on Escape and return focus to the trigger, like any dismissible popup
  useEffect(() => {
    if (!showDefinition) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowDefinition(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showDefinition])

  // Auto-adjust position if clipped by viewport
  useEffect(() => {
    if (showDefinition && popupRef.current) {
      const rect = popupRef.current.getBoundingClientRect()
      const viewportHeight = window.innerHeight

      // If popup goes below viewport, flip it above the term
      if (rect.bottom > viewportHeight) {
        popupRef.current.style.bottom = '100%'
        popupRef.current.style.top = 'auto'
        popupRef.current.style.marginBottom = '0.5rem'
        popupRef.current.style.marginTop = '0'
      }

      // It always opens rightward from the term and is then nudged left by
      // however much overruns the screen, rather than being flipped to the
      // term's other side. Two things that cost us before:
      //
      // Right-aligning to the term on desktop put any definition in the
      // left half of the page underneath the sidebar, which sits in its own
      // stacking context and wins whatever the z-index says — so the first
      // line was simply covered.
      //
      // And flipping sides on a phone overshoots: a 320px box right-aligned
      // to a term 256px in starts at -64px. Shifting can't do that, because
      // the left edge is clamped after the right one.
      const margin = 8
      let shift = 0
      if (rect.right > window.innerWidth - margin) shift = window.innerWidth - margin - rect.right
      if (rect.left + shift < margin) shift = margin - rect.left
      if (shift !== 0) popupRef.current.style.transform = `translateX(${shift}px)`
    }
  }, [showDefinition])

  return (
    <span className="relative inline-block">
      <button
        ref={triggerRef}
        onClick={() => setShowDefinition(!showDefinition)}
        aria-expanded={showDefinition}
        aria-haspopup="true"
        aria-controls={popupId}
        className="inline-flex items-center gap-1 text-accent-green-600 hover:text-accent-green-700 underline decoration-dotted cursor-pointer"
      >
        {term}
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {showDefinition && (
        <span
          id={popupId}
          ref={popupRef}
          role="note"
          className="absolute z-50 bg-primary-50 border-2 border-accent-green-500 rounded-xl shadow-2xl p-5 w-80 max-w-[calc(100vw-2rem)] mt-2 left-0 block max-h-[80vh] overflow-y-auto"
        >
          <span className="text-sm text-primary-700 text-left block">
            {children || (entry && (
              <>
                <span className="mb-2 block font-semibold text-primary-900">{entry.term}</span>
                <span className="block">{entry.what}</span>
                <span className="mt-2 block border-t border-primary-200 pt-2 text-primary-600">{entry.why}</span>
              </>
            ))}
          </span>
        </span>
      )}
    </span>
  )
}

export default GlossaryTerm
