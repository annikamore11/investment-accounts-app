'use client'

import { useEffect, useRef, useState } from 'react'
import { Bell, Check } from 'lucide-react'

// The bell shows what the app already knows needs attention — answers
// waiting to be reviewed, figures that moved, sections with questions
// left. Nothing invented: every item here comes from section state, and
// every item is a way into the page that would settle it.
export default function NotificationsBell({ items = [], onSelect }) {
  const panel = useRef(null)
  const [open, setOpen] = useState(false)
  const count = items.length

  useEffect(() => {
    if (!open) return
    const closeOutside = (event) => {
      if (panel.current && !panel.current.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={panel} className="shrink-0">
      <button
        type="button"
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={count ? `Notifications, ${count} waiting` : 'Notifications, none waiting'}
        className={`relative grid size-11 place-items-center rounded-lg text-canvas-heading transition-colors hover:bg-chrome-hover ${open ? 'bg-chrome-hover' : ''}`}
      >
        <Bell aria-hidden="true" className="size-[22px]" strokeWidth={1.75} />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-4 text-primary-900"
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-3rem)] rounded-xl border border-chrome-border bg-chrome p-1.5 shadow-2xl"
        >
          <p className="px-2 pb-1.5 pt-1 text-xs font-semibold uppercase tracking-wide text-canvas-subtle">
            Notifications
          </p>
          {count === 0 ? (
            <p className="flex items-center gap-2 px-2 pb-2 text-sm text-canvas-text">
              <Check aria-hidden="true" className="size-4 text-canvas-success" />
              You&rsquo;re all caught up.
            </p>
          ) : (
            items.map(({ id, title, note, sectionId, view }) => (
              <button
                key={id}
                type="button"
                role="menuitem"
                onClick={() => { setOpen(false); onSelect?.(sectionId, view) }}
                className="flex w-full min-h-11 items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-chrome-hover"
              >
                <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-400" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-canvas-heading">{title}</span>
                  {note && <span className="block text-xs text-canvas-muted">{note}</span>}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
