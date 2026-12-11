'use client'

import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { useConvex, useQuery } from 'convex/react'
import { Check } from 'lucide-react'
import { api } from '../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'
import { useChrome } from '@/context/ChromeContext'
import { saveJourneyToDatabase, deleteJourneyFromDatabase } from '@/utils/JourneyStorage'
import { getFlightPlan, TOPIC_LABELS } from '@/utils/flightPlan'
import { SECTION_CONFIGS, INITIAL_JOURNEY_DATA } from './journey/sections'
import {
  KEYSTONE_SECTION_ID,
  SECTION_META,
  getAllSectionStates,
  getNextSection,
  isSectionUnlocked,
} from '@/utils/sectionFlow'
import { hasLegacyProgress, rebuildProgressFromAnswers } from '@/utils/migrateProgress'
import AppSidebar from './AppSidebar'
import SectionFlow from './SectionFlow'
import SectionUnlockReveal from './SectionUnlockReveal'
import AccountMenu from './user/AccountMenu'
import MarketingLanding from './MarketingLanding'
import FlightPlanDashboard from './FlightPlanDashboard'
import GuidePage from './GuidePage'
import LockedTopicPage from './LockedTopicPage'
import BudgetTopicPage from './BudgetTopicPage'
import EmergencyFundTopicPage from './EmergencyFundTopicPage'
import RetirementTopicPage from './RetirementTopicPage'
import InvestingTopicPage from './InvestingTopicPage'

// The four persistent topic pages — reachable from the sidebar at any
// time, but each shows LockedTopicPage instead of its real content until
// its own section of Set Up is actually done (see sectionComplete below).
const TOPIC_PAGES = {
  budget: BudgetTopicPage,
  emergencyFund: EmergencyFundTopicPage,
  retirement: RetirementTopicPage,
  investing: InvestingTopicPage,
}


export default function Home() {
  const { user, loading: authLoading, migrating } = useAuth()
  if (authLoading || migrating) return <div className="min-h-screen" />
  return user ? <SignedInHome key={user.id} user={user} /> : <MarketingLanding />
}

function SignedInHome({ user }) {
  const convex = useConvex()
  const searchParams = useSearchParams()
  const { setHideFooter } = useChrome()
  const doc = useQuery(api.journey.get)
  // Reflect Flight Plan edits immediately while Convex saves them.
  const [journeyDataOverride, setJourneyDataOverride] = useState(null)
  // Same locked-shell pattern as JourneyFlow.jsx: open by default on
  // desktop, closed on phones so the full-width menu doesn't cover content.
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 768
  )
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  // Which step-by-step account guide is showing instead of the dashboard
  // or topic page, if any — see GuidePage.jsx. These are the same
  // components the journey itself shows inline; opened from here instead,
  // once there's a real plan to act on.
  const [activeGuide, setActiveGuide] = useState(null)
  // Which topic page is showing instead of the main Dashboard view, if
  // any — set from the sidebar's always-available topic items (see
  // TOPIC_PAGES above).
  // The sidebar's topic items navigate here with `?topic=` when clicked
  // from /journey (a separate page, so there's no local state to set
  // directly) — read once at mount, since a fresh route to "/" remounts
  // this component anyway.
  const [activeTopic, setActiveTopic] = useState(() => {
    const topic = searchParams.get('topic')
    return topic && TOPIC_PAGES[topic] ? topic : null
  })
  // Which section's questions are showing instead of the dashboard, if
  // any. Onboarding is no longer a separate place you navigate to — a
  // section and its page are the same destination in two states.
  const [activeSection, setActiveSection] = useState(null)
  // Set when a section finishes and there's something to celebrate.
  const [unlockReveal, setUnlockReveal] = useState(null)
  const mainContentRef = useRef(null)
  const latestJourneyData = useRef(null)

  useEffect(() => {
    setHideFooter(true)
    return () => setHideFooter(false)
  }, [setHideFooter])

  // Same reasoning as JourneyFlow.jsx: without this, sub-pixel rounding on
  // the locked shell below can still leave <body> itself scrollable by a
  // hair, producing a second scrollbar next to the content pane's own.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [])

  // The base updateJourneyData composes the next write from. Synced after
  // each render so a Convex round-trip landing between two writes can't be
  // clobbered by a stale ref; updateJourneyData also writes it directly, so
  // a run of single-field calls in one tick still composes.
  useEffect(() => {
    const base = journeyDataOverride || { ...INITIAL_JOURNEY_DATA, ...doc?.journeyData }
    latestJourneyData.current = hasLegacyProgress(base) ? { ...base, ...rebuildProgressFromAnswers(base) } : base
  })

  // min-h-screen, not null: rendering nothing here collapses <main> to zero
  // height for the brief window auth/Convex are still resolving, which
  // pulls everything below it (the footer included) up to the top of the
  // page — enough for a scroll-reveal observer watching the footer to see
  // it as "in view" immediately and fire before real content ever renders.
  if (doc === undefined) return <div className="min-h-screen" />

  const saved = journeyDataOverride || { ...INITIAL_JOURNEY_DATA, ...doc?.journeyData }
  // Progress recorded before onboarding was split by section points at
  // step positions that have moved. Rebuild it from the answers, which
  // haven't. Done at read time so the view is right immediately; the
  // next write persists it.
  const journeyData = hasLegacyProgress(saved) ? { ...saved, ...rebuildProgressFromAnswers(saved) } : saved

  // Writes straight through (no debounce) — unlike the journey wizard's
  // continuous typing, a Flight Plan quick edit is one deliberate click, so
  // there's nothing to coalesce and no reason to delay the save.
  // Takes either (key, value) or one object of several fields. The object
  // form is required whenever an action sets more than one field at once:
  // `journeyData` here is this render's snapshot, so back-to-back
  // (key, value) calls each spread the same stale base and the last one
  // silently wins. That's what made "I've opened my account" — three
  // fields in one click — look like it did nothing.
  const updateJourneyData = (keyOrFields, value) => {
    const fields = typeof keyOrFields === 'string' ? { [keyOrFields]: value } : keyOrFields
    // Composed from the latest write rather than this render's snapshot:
    // several helpers (clearIncomeFields, clearEmployer401kFields) fire a
    // run of single-field calls in one tick, and spreading the same stale
    // base each time means only the last one survives.
    const base = latestJourneyData.current || journeyData
    const updated = { ...base, ...fields }
    latestJourneyData.current = updated
    setJourneyDataOverride(updated)
    saveJourneyToDatabase(convex, updated, doc?.currentSection || KEYSTONE_SECTION_ID, doc?.currentStep || 0)
    // Handed back so a caller mid-tick can read what it just wrote —
    // SectionFlow needs it to work out whether the answer it just saved
    // changed how many questions are left (see Retirement's step list).
    return updated
  }

  const toTop = () => mainContentRef.current?.scrollTo({ top: 0 })

  // Opening a section's questions. This is the whole of "onboarding" now:
  // no route change, no separate shell, just another view in the same
  // page — so answering a question and reading the dashboard feel like
  // the same product rather than two.
  const openSectionFlow = (sectionId, stepIndex = null) => {
    setActiveGuide(null)
    setActiveTopic(null)
    setActiveSection({ id: sectionId, startStep: stepIndex })
    toTop()
  }

  // Clicking a section in the sidebar: its questions while it still has
  // unanswered ones, its page once it hasn't. Same destination, two
  // states — which is the point of the restructure.
  const handleGoToTopic = (topicId) => {
    setActiveGuide(null)
    setActiveSection(null)
    setActiveTopic(topicId)
    toTop()
  }

  // The guide replaces the content area in the same scroll container, so
  // without this it would open scrolled to wherever the button that opened
  // it happened to sit.
  const showGuide = (guideId) => {
    setActiveGuide(guideId)
    mainContentRef.current?.scrollTo({ top: 0 })
  }

  const handleStartOver = async () => {
    await deleteJourneyFromDatabase(convex)
    latestJourneyData.current = INITIAL_JOURNEY_DATA
    setJourneyDataOverride(INITIAL_JOURNEY_DATA)
    setActiveTopic(null)
    setActiveSection(null)
    setShowResetConfirm(false)
  }

  const sectionStates = getAllSectionStates(journeyData)
  const totalSteps = sectionStates.reduce((sum, s) => sum + s.total, 0)
  const totalSettled = sectionStates.reduce((sum, s) => sum + s.settled.size, 0)
  const percent = totalSteps > 0 ? Math.round((totalSettled / totalSteps) * 100) : 0

  const firstName = user?.displayName?.split(/\s+/)[0] || user?.username

  // Nobody's answered anything yet — the dashboard shouldn't pretend to
  // have a Flight Path to show, just a single clear way to start one.
  const setupStarted = totalSettled > 0
  const setupComplete = sectionStates.every((s) => s.done)
  // Per-section completion, keyed by section id — lets the dashboard lock
  // a tier (and its fabricated-looking numbers) until the one section it's
  // actually based on has real answers behind it.
  const sectionComplete = Object.fromEntries(sectionStates.map((s) => [s.id, s.done]))
  const nextSection = getNextSection(journeyData)
  const plan = getFlightPlan(journeyData)

  // Finishing a section's last question. The keystone earns the full
  // unlock screen the first time, because that's the moment three other
  // sections open and the person gets their first ranking; every other
  // section hands straight over to its own now-filled page, which is a
  // better reward than a modal saying "nice".
  const handleSectionFinished = (sectionId) => {
    // The answer that finished the section was written this same tick, so
    // the render's snapshot is one behind — rank off the latest write or
    // someone can finish Budget and be told they're still unranked.
    const settled = latestJourneyData.current || journeyData
    const opened = sectionId === KEYSTONE_SECTION_ID
      ? SECTION_CONFIGS
          .filter((s) => s.id !== KEYSTONE_SECTION_ID)
          .map((s) => ({ id: s.id, ...SECTION_META[s.id] }))
      : []
    setActiveSection(null)
    if (opened.length > 0) {
      setUnlockReveal({ sectionId, opened, rank: getFlightPlan(settled).rank })
    } else {
      setActiveTopic(sectionId)
    }
    toTop()
  }
  // The first complete tier that hasn't had its celebration yet — "Continue"
  // marks it celebrated, which naturally surfaces the next one (if any) on
  // the very next render, so no separate queue/index needs tracking here.
  const celebratingTier = plan.tiers.find(
    (tier) => tier.complete && !(journeyData.celebratedTierIds || []).includes(tier.id)
  ) || null

  const handleCelebrationContinue = () => {
    updateJourneyData('celebratedTierIds', [...(journeyData.celebratedTierIds || []), celebratingTier.id])
  }

  return (
    <div className="journey-theme journey-background relative isolate h-dvh overflow-hidden">
      {showResetConfirm && (
        <ResetConfirmModal
          onCancel={() => setShowResetConfirm(false)}
          onConfirm={handleStartOver}
        />
      )}

      {celebratingTier && (
        <TierCelebrationModal tier={celebratingTier} onContinue={handleCelebrationContinue} />
      )}

      <AppSidebar
        currentSection={activeSection?.id || activeTopic || 'dashboard'}
        journeyData={journeyData}
        sectionStates={sectionStates}
        onGoToStep={openSectionFlow}
        onStartOver={() => setShowResetConfirm(true)}
        user={user}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(open => !open)}
        onGoToTopic={handleGoToTopic}
        onDashboardClick={() => { setActiveSection(null); setActiveTopic(null); setActiveGuide(null); toTop() }}
      />

      {/* Mobile has no sidebar to hold the account menu (see AppSidebar.jsx's
          bottom tab bar) — profile is weaved into Home here instead of
          getting its own tab. */}
      <div className="md:hidden fixed top-3 right-3 z-30">
        <AccountMenu user={user} onStartOver={() => setShowResetConfirm(true)} />
      </div>

      <div className={`h-full md:transition-[margin] md:duration-300 motion-reduce:transition-none max-md:pb-16 ${isSidebarOpen ? 'md:ml-80' : 'md:ml-16'}`}>
        <div ref={mainContentRef} className="h-full overflow-y-auto overscroll-contain">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-16 md:px-8 md:py-16">
            {(() => {
              // The unlock screen owns the whole content area for a beat —
              // it's the one moment in the product worth stopping for.
              if (unlockReveal) {
                return (
                  <SectionUnlockReveal
                    sectionLabel={SECTION_META[unlockReveal.sectionId].label}
                    rank={unlockReveal.rank}
                    opened={unlockReveal.opened}
                    onDone={() => { setUnlockReveal(null); toTop() }}
                  />
                )
              }

              // A guide takes over the content area but keeps the sidebar
              // and reads as a page of whichever topic opened it.
              if (activeGuide) {
                return (
                  <GuidePage
                    guide={activeGuide}
                    journeyData={journeyData}
                    backLabel={activeTopic ? TOPIC_LABELS[activeTopic] : 'Home'}
                    onBack={() => { setActiveGuide(null); toTop() }}
                  />
                )
              }

              // A section's questions, in the same shell as everything
              // else — no separate wizard to navigate to and back from.
              if (activeSection) {
                return (
                  <SectionFlow
                    sectionId={activeSection.id}
                    startStep={activeSection.startStep}
                    journeyData={journeyData}
                    onUpdate={updateJourneyData}
                    onExit={() => { setActiveSection(null); toTop() }}
                    onFinish={handleSectionFinished}
                  />
                )
              }

              const TopicPage = activeTopic && TOPIC_PAGES[activeTopic]
              if (TopicPage) {
                // Locked only means "the keystone section isn't done yet".
                // A section that's merely unanswered isn't locked — it
                // opens its own questions, which is the whole point.
                if (!isSectionUnlocked(activeTopic, journeyData)) {
                  return (
                    <LockedTopicPage
                      title={SECTION_META[activeTopic].label}
                      onBack={() => setActiveTopic(null)}
                      onGoToSetupSection={() => openSectionFlow(KEYSTONE_SECTION_ID)}
                    />
                  )
                }
                if (!sectionComplete[activeTopic]) {
                  return (
                    <SectionFlow
                      sectionId={activeTopic}
                      journeyData={journeyData}
                      onUpdate={updateJourneyData}
                      onExit={() => { setActiveTopic(null); toTop() }}
                      onFinish={handleSectionFinished}
                    />
                  )
                }
                return (
                  <TopicPage
                    journeyData={journeyData}
                    plan={plan}
                    onUpdate={updateJourneyData}
                    onOpenGuide={showGuide}
                    onBack={() => setActiveTopic(null)}
                  />
                )
              }
              return (
                <FlightPlanDashboard
                  firstName={firstName}
                  plan={plan}
                  journeyData={journeyData}
                  setupStarted={setupStarted}
                  setupComplete={setupComplete}
                  setupPercent={percent}
                  sectionStates={sectionStates}
                  nextSection={nextSection}
                  sectionComplete={sectionComplete}
                  onStartSection={openSectionFlow}
                  onGoToTopic={handleGoToTopic}
                />
              )
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}

const TierCelebrationModal = ({ tier, onContinue }) => (
  <div className="journey-theme fixed inset-0 bg-primary-900/60 flex items-center justify-center z-50 p-4">
    <div className="bg-primary-50 rounded-2xl shadow-xl max-w-md w-full p-6 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent-green-500 text-white shadow-sm">
        <Check className="w-7 h-7" strokeWidth={2.5} />
      </div>
      <h3 className="text-xl font-bold text-primary-900 mb-1">Tier complete</h3>
      <p className="text-primary-600 mb-6">
        You&apos;ve finished <span className="font-semibold text-primary-900">{tier.title}</span>. On to the next one.
      </p>
      <button onClick={onContinue} className="w-full btn-secondary px-4 py-2 font-semibold">
        Continue
      </button>
    </div>
  </div>
)

const ResetConfirmModal = ({ onCancel, onConfirm }) => (
  <div className="journey-theme fixed inset-0 bg-primary-900/60 flex items-center justify-center z-50 p-4">
    <div className="bg-primary-50 rounded-2xl shadow-xl max-w-md w-full p-6">
      <h3 className="text-xl font-bold text-primary-900 mb-2">Start Over?</h3>
      <p className="text-primary-600 mb-6">
        This will delete all your progress and start your journey from the beginning. This cannot be undone.
      </p>
      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 border border-primary-300 text-primary-700 rounded-lg hover:bg-primary-100 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 px-4 py-2 bg-rust-600 text-white rounded-lg hover:bg-rust-700 transition-colors"
        >
          Start Over
        </button>
      </div>
    </div>
  </div>
)
