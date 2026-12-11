'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Check, ChevronsLeft, ChevronsRight, Lock, House, Wallet, Shield, PiggyBank, TrendingUp } from 'lucide-react'
import AccountMenu from './user/AccountMenu'

// The four sections, which are also the four topic pages — there is no
// separate "Set Up" destination any more. A row leads to its section's
// questions while it still has unanswered ones and to that section's
// dashboard once it doesn't, so the rows never change identity; they
// just fill up. Everything but Budget & Income shows as locked until
// that one is done (see utils/sectionFlow.js for why it's the only gate).
const TOPIC_ITEMS = [
  { id: 'budget', label: 'Budget & Income', Icon: Wallet },
  { id: 'emergencyFund', label: 'Emergency Fund', Icon: Shield },
  { id: 'retirement', label: 'Retirement', Icon: PiggyBank },
  { id: 'investing', label: 'Investing', Icon: TrendingUp },
]

// Same five destinations as TOPIC_ITEMS (plus Home), just with short labels
// that fit under a bottom-tab icon on a phone screen.
const MOBILE_NAV_ITEMS = [
  { id: 'dashboard', label: 'Home', Icon: House },
  { id: 'budget', label: 'Budget', Icon: Wallet },
  { id: 'emergencyFund', label: 'Emergency', Icon: Shield },
  { id: 'retirement', label: 'Retirement', Icon: PiggyBank },
  { id: 'investing', label: 'Investing', Icon: TrendingUp },
]

// Icons carry no decoration of their own — current/not-current is shown by
// color plus the row's own background highlight, nothing more.
const StepDot = ({ done, skipped }) => {
  if (done) {
    return (
      <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-accent-green-600">
        <Check className="h-2.5 w-2.5 text-white" strokeWidth={4} aria-hidden="true" />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`h-[18px] w-[18px] shrink-0 rounded-full border-2 ${
        skipped ? 'border-dashed border-canvas-accent' : 'border-chrome-border'
      }`}
    />
  )
}

const AppSidebar = ({
  currentSection,
  user,
  isOpen,
  onToggle,
  onGoToTopic,
  onGoToStep,
  onDashboardClick,
  onStartOver,
  sectionStates = [],
}) => {
  // One line of state per section, so the sidebar answers "what's left?"
  // without anybody opening anything.
  const stateById = Object.fromEntries(
    sectionStates.map((state) => {
      let note = `${state.total} question${state.total === 1 ? '' : 's'}`
      let noteClass = 'text-canvas-subtle'
      if (!state.unlocked) {
        note = 'Opens after Budget'
      } else if (state.done && state.skipped.length > 0) {
        note = `${state.skipped.length} still to answer`
        noteClass = 'text-canvas-accent'
      } else if (state.done) {
        note = 'Done'
        noteClass = 'text-canvas-success'
      } else if (state.started) {
        note = `${state.settled.size} of ${state.total} answered`
        noteClass = 'text-canvas-accent'
      }
      return [state.id, { ...state, note, noteClass }]
    })
  )

  const isDashboard = currentSection === 'dashboard'
  const ToggleIcon = isOpen ? ChevronsLeft : ChevronsRight

  // Collapsed icons have no visible text, so a hovered or keyboard-focused
  // one gets a floating label instead — only relevant while collapsed,
  // hence getLabel bailing out immediately once isOpen.
  const [hoverLabel, setHoverLabel] = useState(null)
  const [focusLabel, setFocusLabel] = useState(null)
  const label = hoverLabel ?? focusLabel

  const getLabel = (target, sidebar) => {
    if (isOpen) return null
    const trigger = target.closest('[data-sidebar-label]')
    if (!trigger) return null
    const { top, height } = trigger.getBoundingClientRect()
    const center = top + height / 2
    const nav = trigger.closest('nav')?.getBoundingClientRect()
    if (nav && (center < nav.top || center > nav.bottom)) return null
    return {
      text: trigger.dataset.sidebarLabel,
      y: center - sidebar.getBoundingClientRect().top,
    }
  }

  const clearLabels = () => {
    setHoverLabel(null)
    setFocusLabel(null)
  }

  const handleScroll = ({ currentTarget: nav }) => {
    setHoverLabel(null)
    const focused = document.activeElement
    if (nav.contains(focused) && focused.matches(':focus-visible')) {
      setFocusLabel(getLabel(focused, nav.parentElement))
    }
  }

  return (
    <>
      <aside
        id="journey-sidebar"
        aria-label="App menu"
        onPointerOver={(event) => { if (event.pointerType !== 'touch') setHoverLabel(getLabel(event.target, event.currentTarget)) }}
        onPointerLeave={() => setHoverLabel(null)}
        onFocus={(event) => setFocusLabel(event.target.matches(':focus-visible') ? getLabel(event.target, event.currentTarget) : null)}
        onBlur={() => setFocusLabel(null)}
        onPointerDown={clearLabels}
        onKeyDown={(event) => { if (event.key === 'Escape') clearLabels() }}
        className={`
          hidden md:flex md:flex-col absolute top-0 left-0 bottom-0 z-40
          border-r border-rail-border bg-rail
          transition-[width] duration-300 motion-reduce:transition-none
          ${isOpen ? 'w-80' : 'w-16'}
        `}
      >
        <div className={`flex shrink-0 items-center py-2 ${isOpen ? 'justify-between px-4' : 'flex-col'}`}>
          <Link href="/" aria-label="FundJoi home" data-sidebar-label={isOpen ? undefined : 'FundJoi home'} className="flex h-14 items-center justify-center rounded-lg">
            {isOpen ? (
              <Image src="/assets/logo/Title.svg" alt="" width={96} height={96} className="brand-logo size-24" />
            ) : (
              <Image src="/assets/logo/Sprout2.svg" alt="" width={28} height={28} className="brand-logo size-7" />
            )}
          </Link>
          <button
            type="button"
            onClick={() => { clearLabels(); onToggle() }}
            aria-label={isOpen ? 'Collapse app menu' : 'Expand app menu'}
            data-sidebar-label={isOpen ? undefined : 'Expand app menu'}
            aria-expanded={isOpen}
            aria-controls="app-menu"
            className="grid size-11 place-items-center rounded-lg text-canvas-text hover:bg-chrome-hover"
          >
            <ToggleIcon aria-hidden="true" className="size-5" />
          </button>
        </div>

        <nav id="app-menu" aria-label="App sections" onScroll={handleScroll} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pt-2 pb-4 ${isOpen ? 'px-5' : 'px-2'}`}>
          {!isOpen ? (
            <Link
              href="/"
              onClick={onDashboardClick}
              aria-label="Home"
              aria-current={isDashboard ? 'page' : undefined}
              data-sidebar-label="Home"
              className={`grid min-h-11 w-full place-items-center rounded-lg hover:bg-chrome-hover ${isDashboard ? 'bg-chrome-hover' : ''}`}
            >
              <WaypointMarker active={isDashboard} Icon={House} />
            </Link>
          ) : (
            <Link
              href="/"
              onClick={onDashboardClick}
              aria-current={isDashboard ? 'page' : undefined}
              className="flex min-h-11 w-full items-center gap-3 text-left rounded-md -mx-1 p-1 transition-colors hover:bg-chrome-hover"
            >
              <WaypointMarker active={isDashboard} Icon={House} />
              <span className={`block text-base md:text-lg ${isDashboard ? 'font-bold text-canvas-heading' : 'font-medium text-canvas-text'}`}>
                Home
              </span>
            </Link>
          )}

          <ol className="mt-3 grid gap-2">
            {TOPIC_ITEMS.map(({ id, label, Icon }) => {
              const isCurrent = currentSection === id
              const state = stateById[id]
              const locked = state && !state.unlocked

              if (!isOpen) {
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onGoToTopic(id)}
                      aria-label={locked ? `${label} (opens after Budget & Income)` : label}
                      aria-current={isCurrent ? 'page' : undefined}
                      data-sidebar-label={label}
                      className={`grid min-h-11 w-full place-items-center rounded-lg hover:bg-chrome-hover ${isCurrent ? 'bg-chrome-hover' : ''} ${locked ? 'opacity-45' : ''}`}
                    >
                      <WaypointMarker active={isCurrent} Icon={locked ? Lock : Icon} />
                    </button>
                  </li>
                )
              }

              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onGoToTopic(id)}
                    aria-current={isCurrent ? 'page' : undefined}
                    aria-expanded={state ? isCurrent : undefined}
                    className={`flex min-h-11 w-full items-center gap-3 text-left rounded-md -mx-1 p-1 transition-colors hover:bg-chrome-hover ${locked ? 'opacity-55' : ''}`}
                  >
                    <WaypointMarker active={isCurrent} Icon={locked ? Lock : Icon} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] md:text-base ${isCurrent ? 'font-bold text-canvas-heading' : 'font-medium text-canvas-text'}`}>
                        {label}
                      </span>
                      {state && <span className={`block text-xs ${state.noteClass}`}>{state.note}</span>}
                    </span>
                  </button>

                  {/* The step list is for seeing where you are and going
                      back to one question, not for starting the section —
                      clicking the section itself does that. So it only
                      unfolds for the section you're actually in. */}
                  {isCurrent && state && !locked && state.total > 1 && (
                    <ol className="mt-1 ml-[22px] border-l border-chrome-border pl-3">
                      {state.steps.map((step, index) => {
                        const done = state.answered.includes(index)
                        const skipped = state.skipped.includes(index)
                        return (
                          <li key={step.name}>
                            <button
                              type="button"
                              onClick={() => onGoToStep?.(id, index)}
                              className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-1.5 text-left transition-colors hover:bg-chrome-hover"
                            >
                              <StepDot done={done} skipped={skipped} />
                              <span className={`text-[13px] ${done || skipped ? 'text-canvas-muted' : 'font-semibold text-canvas-text'}`}>
                                {step.name}
                              </span>
                              {skipped && <span className="ml-auto text-[11px] font-semibold text-canvas-accent">skipped</span>}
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
        </nav>

        <div className={`shrink-0 pb-3 ${isOpen ? 'px-4' : 'px-2'}`}>
          <AccountMenu user={user} showName={isOpen} inSidebar onStartOver={onStartOver} />
        </div>

        {!isOpen && label && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-full z-50 ml-2 hidden max-w-[calc(100vw-5rem)] -translate-y-1/2 truncate rounded-lg border border-chrome-border bg-chrome px-3 py-1.5 text-sm font-medium text-canvas-heading shadow-lg md:block"
            style={{ top: label.y }}
          >
            {label.text}
          </span>
        )}
      </aside>

      {/* Phone-sized screens get a native-app-style bottom tab bar instead
          of the desktop rail above — Set Up and the account menu aren't
          here; Set Up lives on the dashboard and profile is reached from
          Home, so this stays at five destinations. */}
      <nav
        aria-label="App sections"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-rail-border bg-rail pb-[env(safe-area-inset-bottom)]"
      >
        {MOBILE_NAV_ITEMS.map(({ id, label, Icon }) => {
          const isCurrent = currentSection === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => (id === 'dashboard' ? onDashboardClick() : onGoToTopic(id))}
              aria-current={isCurrent ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 min-h-14 py-2 ${isCurrent ? 'text-canvas-accent' : 'text-canvas-muted'}`}
            >
              <Icon className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}

// Just the destination's own icon — current/not-current is color only
// (amber vs. muted), no ring, badge or dashed outline around it.
const WaypointMarker = ({ active, Icon }) => (
  <span className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ${active ? 'text-canvas-accent' : 'text-canvas-muted'}`}>
    {Icon && <Icon className="w-5 h-5" strokeWidth={2} />}
  </span>
)

export default AppSidebar
