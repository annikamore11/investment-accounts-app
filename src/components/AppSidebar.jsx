'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import GuestSaveBanner from './GuestSaveBanner'
import { ArrowUpRight, BookOpen, ChevronRight, Ellipsis, FileText, House, Info, Lock, PiggyBank, Pin, PinOff, RotateCcw, Scale, Settings, Shield, ShieldCheck, TrendingUp, UserCog, Wallet, X, Zap } from 'lucide-react'

// The four sections, which are also the four topic pages — there is no
// separate "Set Up" destination any more. A row always leads to its
// section's page; whether that page still has questions on it is the
// page's business. Notes surface setup and review work that still needs
// attention. Budget & Income unlocks the remaining sections.
const TOPIC_ITEMS = [
  { id: 'budget', label: 'Budget & Income', Icon: Wallet },
  { id: 'emergencyFund', label: 'Emergency Fund', Icon: Shield },
  { id: 'retirement', label: 'Retirement', Icon: PiggyBank },
  { id: 'investing', label: 'Investing', Icon: TrendingUp },
  { id: 'automation', label: 'Automation', Icon: Zap },
]

// Use short labels for the same destinations in the mobile tab bar.
const MOBILE_NAV_ITEMS = [
  { id: 'dashboard', label: 'Home', Icon: House },
  { id: 'budget', label: 'Budget', Icon: Wallet },
  { id: 'emergencyFund', label: 'Emergency', shortLabel: 'Savings', Icon: Shield },
  { id: 'retirement', label: 'Retirement', shortLabel: 'Retire', Icon: PiggyBank },
  { id: 'investing', label: 'Investing', shortLabel: 'Invest', Icon: TrendingUp },
  { id: 'automation', label: 'Automation', shortLabel: 'Auto', Icon: Zap },
]

const GUEST_TABS = [
  ...MOBILE_NAV_ITEMS.filter(({ id }) => ['dashboard', 'budget', 'emergencyFund'].includes(id)),
  { id: 'more', label: 'More', Icon: Ellipsis },
]
const GUEST_MORE_ITEMS = [
  ...TOPIC_ITEMS.filter(({ id }) => !GUEST_TABS.some((tab) => tab.id === id)),
  { id: 'glossary', label: 'Financial glossary' },
]

// Whether the app menu is pinned open. The rail opens on hover either way;
// this is only the preference to keep it open, so it belongs to the device
// rather than the account. Lives here with the rail it controls, because
// every screen that mounts the rail needs the same answer — the app shell
// and the account page both do.
const SIDEBAR_PINNED_KEY = 'sidebar_pinned'

export const useSidebarPin = () => {
  // Read in an effect rather than in the initialiser: the server has no
  // localStorage, and a value that differs between the two is a hydration
  // mismatch. So it starts unpinned — the rail is icons until somebody
  // reaches for it, unless they pinned it last time.
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    // Reading a stored device preference once on mount, which is the one
    // thing this rule's cascading render can't happen to: nothing here
    // depends on the value it sets.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsOpen(localStorage.getItem(SIDEBAR_PINNED_KEY) === 'true')
  }, [])

  const toggle = () => {
    setIsOpen((pinned) => {
      localStorage.setItem(SIDEBAR_PINNED_KEY, String(!pinned))
      return !pinned
    })
  }

  return { isOpen, toggle }
}

// Keep the primary menu compact when two full menus would crowd the page.
const wideLayout = () => window.matchMedia('(min-width: 80rem)')
const subscribeToWidth = (onChange) => {
  const query = wideLayout()
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

// Keep the icon anchored and lay out the text at its final width even
// while the rail is narrow. Only the background and clip area resize.
const menuRow = 'flex min-h-14 w-full items-center gap-3 overflow-clip rounded-xl px-2.5 text-left transition-colors hover:bg-chrome-hover'
const reveal = (visible) => `transition-opacity motion-reduce:transition-none ${visible ? 'opacity-100 delay-100 duration-100' : 'opacity-0 duration-75'}`

const AppSidebar = ({
  currentSection,
  user,
  isOpen,
  onToggle,
  onGoToTopic,
  onDashboardClick,
  onStartOver,
  sectionStates = [],
  automationUnlocked = false,
  // The section whose figures have moved since the person last saw them,
  // if any — marked here so it's visible from anywhere in the app, not
  // only once you happen to open the page (see IncomeChangeNotice.jsx).
  figuresChangedSectionId = null,
}) => {
  // One line of state per section, so the sidebar answers "what's left?"
  // without anybody opening anything.
  const stateById = Object.fromEntries(
    sectionStates.map((state) => {
      const reviewCount = state.unlocked ? (state.reviewSteps?.length ?? 0) : 0
      let note
      let noteClass = 'text-canvas-subtle'
      if (!state.unlocked) {
        note = 'Opens after Budget & Income'
      } else if (state.id === figuresChangedSectionId) {
        note = 'Your pay figures changed'
        noteClass = 'text-canvas-accent'
      } else if (reviewCount > 0) {
        note = `${reviewCount} ${reviewCount === 1 ? 'answer' : 'answers'} to review`
        noteClass = 'text-canvas-accent'
      } else if (!state.done) {
        // "Setup available" described a form, which is exactly the wrong
        // thing for a row that leads to a dashboard — it is the page's own
        // state that belongs here, not an invitation to fill something in.
        note = state.started ? `${state.settled.size} of ${state.total} answered` : 'Nothing recorded yet'
      }
      return [state.id, { ...state, note, noteClass, reviewCount }]
    })
  )

  if (sectionStates.length && !automationUnlocked) {
    stateById.automation = { unlocked: false, note: 'Confirm your Paycheck Plan' }
  }
  const isDashboard = currentSection === 'dashboard'
  const moreMenu = useRef(null)
  const tabs = user ? MOBILE_NAV_ITEMS : GUEST_TABS

  const [pointerInside, setPointerInside] = useState(false)
  const [keyboardInside, setKeyboardInside] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsButton = useRef(null)
  const wide = useSyncExternalStore(subscribeToWidth, () => wideLayout().matches, () => false)
  const expanded = settingsOpen ? wide : isOpen || pointerInside || keyboardInside
  const PinIcon = isOpen ? PinOff : Pin

  const closeSettings = () => {
    setSettingsOpen(false)
    settingsButton.current?.focus()
  }

  return (
    <>
      <aside
        id="journey-sidebar"
        aria-label="App menu"
        onPointerEnter={(event) => { if (event.pointerType !== 'touch') setPointerInside(true) }}
        onPointerLeave={() => setPointerInside(false)}
        // Keyboard travel opens it too, otherwise tabbing through the app
        // means tabbing through six unlabelled icons. Only on
        // :focus-visible: a mouse click lands focus on a row as well, and
        // that must not latch the rail open after the cursor has left.
        onFocus={(event) => { if (event.target.matches(':focus-visible')) setKeyboardInside(true) }}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return
          setKeyboardInside(false)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          if (settingsOpen) closeSettings()
          else setKeyboardInside(false)
        }}
        className="plan-type row-span-2 hidden min-h-0 bg-rail md:flex"
      >
        <div className={`
          flex min-w-0 flex-col overflow-clip border-r border-rail-border pt-2
          transition-[width] duration-200 ease-out motion-reduce:transition-none
          ${expanded ? 'w-72' : 'w-20'}
        `}>
          <div className="flex h-16 w-72 shrink-0 items-center justify-between px-4">
            <Link href="/" aria-label="Monjoy home" className="relative flex h-14 items-center rounded-lg">
              <Image src="/assets/logo/Sprout2.svg" alt="" width={36} height={36} className={`brand-logo absolute left-1.5 size-9 ${reveal(!expanded)}`} />
              <Image src="/assets/logo/Title.svg" alt="" width={96} height={96} className={`brand-logo size-24 ${reveal(expanded)}`} />
            </Link>
            {expanded && (
              <button
                type="button"
                onClick={onToggle}
                aria-label={isOpen ? 'Unpin app menu' : 'Pin app menu open'}
                aria-pressed={isOpen}
                aria-controls="app-menu"
                className="grid size-11 shrink-0 place-items-center rounded-lg text-canvas-text hover:bg-chrome-hover"
              >
                <PinIcon aria-hidden="true" className="size-[18px]" />
              </button>
            )}
          </div>

          <nav
            id="app-menu"
            aria-label="App sections"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-6 pb-4"
          >
            <Link
              href="/"
              onClick={onDashboardClick}
              aria-current={isDashboard ? 'page' : undefined}
              className={`${menuRow} ${isDashboard ? 'bg-chrome-hover' : ''}`}
            >
              <WaypointMarker active={isDashboard} Icon={House} />
              <span className={`shrink-0 text-sm ${reveal(expanded)} ${isDashboard ? 'font-semibold text-canvas-heading' : 'text-canvas-text'}`}>
                Home
              </span>
            </Link>

            <ol className="mt-2 grid grid-cols-1 gap-2">
              {TOPIC_ITEMS.map(({ id, label, Icon }) => {
                const isCurrent = currentSection === id
                const state = stateById[id]
                const locked = state && !state.unlocked
                const needsReview = state?.reviewCount > 0 || id === figuresChangedSectionId
                const compactLabel = needsReview && state ? `${label}, ${state.note}` : label

                const lockedAutomation = locked && id === 'automation'

                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onGoToTopic(id)}
                      aria-label={locked ? `${label}, locked. ${state.note}` : expanded ? undefined : compactLabel}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`${menuRow} ${isCurrent ? 'bg-chrome-hover' : ''} ${locked && !expanded ? 'opacity-45' : ''}`}
                    >
                      <WaypointMarker active={isCurrent} Icon={lockedAutomation ? Lock : Icon} needsReview={needsReview} />
                      <span className={`flex w-48 shrink-0 items-center justify-between whitespace-nowrap ${reveal(expanded)}`}>
                        <span>
                          <span className={`block text-sm ${isCurrent ? 'font-semibold text-canvas-heading' : locked ? 'text-canvas-muted' : 'text-canvas-text'}`}>
                            {label}
                          </span>
                          {state?.note && (!locked || lockedAutomation) && <span className={`block text-xs ${state.noteClass ?? 'text-canvas-subtle'}`}>{state.note}</span>}
                        </span>
                        {locked && !lockedAutomation && <Lock aria-hidden="true" className="size-3.5 shrink-0 text-canvas-subtle" />}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          <div className="shrink-0 border-t border-rail-border px-2 pt-2 pb-3">
            <SettingsRow buttonRef={settingsButton} expanded={expanded} open={settingsOpen} onToggle={() => setSettingsOpen((open) => !open)} />
          </div>
        </div>

        <SettingsPanel signedIn={!!user} onStartOver={onStartOver} open={settingsOpen} onClose={closeSettings} currentSection={currentSection} onGoToTopic={onGoToTopic} />
      </aside>

      {/* Phone-sized screens use the same destinations in a bottom tab bar. */}
      <nav
        aria-label="App sections"
        className="plan-type md:hidden fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-rail-border bg-rail pb-[env(safe-area-inset-bottom)]"
      >
        {tabs.map(({ id, label, shortLabel, Icon }) => {
          const more = id === 'more'
          const isCurrent = more ? !tabs.some((tab) => tab.id === currentSection) : currentSection === id
          const state = stateById[id]
          const locked = state && !state.unlocked
          const TabIcon = locked && id === 'automation' ? Lock : Icon
          const needsReview = state?.reviewCount > 0 || id === figuresChangedSectionId
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (more) moreMenu.current.showModal()
                else if (id === 'dashboard') onDashboardClick()
                else onGoToTopic(id)
              }}
              aria-haspopup={more ? 'dialog' : undefined}
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={locked ? `${label}, locked. ${state.note}` : needsReview && state?.note ? `${label}, ${state.note}` : label}
              className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 py-2 ${isCurrent ? 'text-plan-action' : 'text-canvas-subtle'}`}
            >
              <span className="relative">
                <TabIcon className="size-5" strokeWidth={isCurrent ? 2.3 : 1.7} aria-hidden="true" />
                {needsReview && <ReviewMarker />}
              </span>
              <span className={`text-[12px] min-[440px]:text-[13px] ${isCurrent ? 'font-semibold' : 'font-medium'}`}>
                {shortLabel ? (
                  <>
                    <span className="hidden min-[440px]:inline">{label}</span>
                    <span className="min-[440px]:hidden">{shortLabel}</span>
                  </>
                ) : label}
              </span>
            </button>
          )
        })}
      </nav>
      {!user && (
        <dialog
          ref={moreMenu}
          aria-labelledby="guest-menu-title"
          onClick={(event) => { if (event.target === event.currentTarget) moreMenu.current.close() }}
          className="plan-type fixed inset-x-0 top-auto bottom-0 mx-auto w-full max-w-lg rounded-t-2xl bg-chrome-panel text-canvas-heading backdrop:bg-black/40"
        >
          <div className="px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <h2 id="guest-menu-title" className="text-lg font-semibold">More</h2>
              <button type="button" className="grid size-11 place-items-center" aria-label="Close menu" onClick={() => moreMenu.current.close()}>
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex justify-center border-b border-chrome-border py-3">
              <GuestSaveBanner />
            </div>
            {GUEST_MORE_ITEMS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => { moreMenu.current.close(); onGoToTopic(id) }}
                aria-label={stateById[id]?.unlocked === false ? `${label}, locked. ${stateById[id].note}` : undefined}
                aria-current={currentSection === id ? 'page' : undefined}
                className="flex min-h-13 w-full items-center justify-between border-b border-chrome-border text-sm aria-[current=page]:font-semibold"
              >
                {label}
                {stateById[id]?.unlocked === false
                  ? <Lock aria-hidden="true" className="size-4 text-canvas-subtle" />
                  : <ChevronRight aria-hidden="true" className="size-4 text-canvas-subtle" />}
              </button>
            ))}
            <Link href="/about" className="flex min-h-13 items-center justify-between border-b border-chrome-border text-sm">
              About Monjoy
              <ArrowUpRight aria-hidden="true" className="size-4 text-canvas-subtle" />
            </Link>
            {onStartOver && (
              <button type="button" onClick={() => { moreMenu.current.close(); onStartOver() }} className="mt-3 min-h-11 text-xs font-medium text-canvas-muted">
                Start over
              </button>
            )}
          </div>
        </dialog>
      )}
    </>
  )
}

const WaypointMarker = ({ active, Icon, needsReview }) => (
  <span className={`relative grid size-11 shrink-0 place-items-center ${active ? 'text-plan-action' : 'text-canvas-muted'}`}>
    {Icon && <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />}
    {needsReview && <ReviewMarker />}
  </span>
)

const ReviewMarker = () => (
  <span aria-hidden="true" className="absolute -right-1 -top-1 grid size-3.5 place-items-center rounded-full bg-amber-400 text-[9px] font-bold leading-none text-primary-900">
    !
  </span>
)

const SETTINGS_GROUPS = [
  {
    id: 'account',
    label: null,
    // Starting over and deleting the account live on this page too — both
    // need a confirm step, which a rail row is the wrong place for.
    items: [{ href: '/account', label: 'Account', Icon: UserCog, leaves: false }],
  },
  {
    id: 'legal',
    label: 'Legal',
    items: [
      { href: '/terms', label: 'Terms of Service', Icon: Scale, leaves: true },
      { href: '/privacy', label: 'Privacy Policy', Icon: FileText, leaves: true },
      { href: '/security', label: 'Security', Icon: ShieldCheck, leaves: true },
    ],
  },
  {
    id: 'resources',
    label: 'Resources',
    items: [
      { topic: 'glossary', label: 'Financial glossary', Icon: BookOpen },
      { href: '/about', label: 'About', Icon: Info, leaves: true },
    ],
  },
]

const SettingsRow = ({ buttonRef, expanded, open, onToggle }) => (
  <button
    ref={buttonRef}
    type="button"
    onClick={onToggle}
    aria-expanded={open}
    aria-controls="settings-support-rail"
    className={`${menuRow} ${open ? 'bg-chrome-hover' : ''}`}
  >
    <WaypointMarker active={open} Icon={Settings} />
    <span className={`shrink-0 whitespace-nowrap text-sm text-canvas-text ${reveal(expanded)}`}>Settings and support</span>
  </button>
)

const SettingsPanel = ({ signedIn, open, onClose, currentSection, onGoToTopic, onStartOver }) => (
  <div
    id="settings-support-rail"
    inert={!open}
    className={`overflow-hidden transition-[width] duration-200 ease-out motion-reduce:transition-none ${open ? 'w-72' : 'w-0'}`}
  >
    <div className="flex h-full w-72 flex-col border-r border-rail-border pt-2">
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-5">
        <h2 className="truncate text-base font-semibold text-canvas-heading">Settings and support</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings and support"
          className="-mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      <nav aria-label="Settings and support" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
        {!signedIn && (
          <div className="flex justify-center py-1">
            <GuestSaveBanner />
          </div>
        )}
        {SETTINGS_GROUPS.map(({ id, label, items }, index) => id === 'account' && !signedIn ? null : (
          <div key={id} className={index > 0 ? 'mt-4 border-t border-rail-border pt-4' : ''}>
            {label && (
              <h3 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-canvas-subtle">
                {label}
              </h3>
            )}
            <ul>
              {items.map(({ href, topic, label: itemLabel, Icon, leaves }) => {
                const Item = topic ? 'button' : Link
                const Indicator = leaves ? ArrowUpRight : ChevronRight
                return (
                  <li key={topic ?? href}>
                    <Item
                      {...(topic ? { type: 'button' } : { href })}
                      aria-current={(topic ?? href) === currentSection ? 'page' : undefined}
                      onClick={topic ? () => onGoToTopic(topic) : undefined}
                      className="group/row flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left transition-colors hover:bg-chrome-hover aria-[current=page]:bg-chrome-hover"
                    >
                      <Icon aria-hidden="true" className="size-[18px] shrink-0 text-canvas-muted" strokeWidth={1.75} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-canvas-heading">{itemLabel}</span>
                      <Indicator aria-hidden="true" className="size-4 shrink-0 text-canvas-subtle group-hover/row:text-canvas-muted" />
                    </Item>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        {!signedIn && onStartOver && (
          <div className="mt-4 border-t border-rail-border pt-2">
            <button type="button" onClick={() => { onClose(); onStartOver() }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-xs font-medium text-canvas-muted hover:bg-chrome-hover hover:text-canvas-heading">
              <RotateCcw className="size-4" aria-hidden="true" /> Start over
            </button>
          </div>
        )}
      </nav>
    </div>
  </div>
)

export default AppSidebar
