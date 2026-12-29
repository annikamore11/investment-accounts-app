'use client'

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { useConvex, useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { useAuth } from '@/context/AuthContext'
import { useChrome } from '@/context/ChromeContext'
import { saveJourneyToDatabase, deleteJourneyFromDatabase } from '@/utils/JourneyStorage'
import { getAccountSetupAction, hasRothIraAnswer, needsRetirementAccount, needsWorkplace401kSetup } from '@/utils/accountSetup'
import { readGuestJourney, writeGuestJourney, clearGuestJourney } from '@/utils/guestJourney'
import { getFlightPlan, TOPIC_LABELS } from '@/utils/flightPlan'
import { SECTION_CONFIGS, INITIAL_JOURNEY_DATA } from './journey/sections'
import {
  KEYSTONE_SECTION_ID,
  SECTION_META,
  getAllSectionStates,
  getSectionState,
  getNextSection,
  isSectionDone,
  isSectionUnlocked,
  preserveRetirementProgress,
} from '@/utils/sectionFlow'
import { hasLegacyProgress, rebuildProgressFromAnswers } from '@/utils/migrateProgress'
import { getPaycheckPlanState } from '@/utils/paycheckPlan'
import { getBudgetCashflow, getIncomeChangeNotice, getIncomeFiguresSnapshot } from '@/utils/budgetMath'
import { getDashboardValues, previousDashboardValues } from '@/utils/dashboardMetrics'
import AppSidebar, { useSidebarPin } from './AppSidebar'
import SectionFlow from './SectionFlow'
import GuidedPlan from './GuidedPlan'
import GuidedHome from './GuidedHome'
import { getActionPlan } from '@/utils/actionPlan'
import ActionPlan from './ActionPlan'
import { guidedChecklist, INTRO, resumeGuidedPlan } from '@/utils/guidedPlan'
import SectionUnlockReveal from './SectionUnlockReveal'
import { ProfileBar } from './user/AccountMenu'
import NotificationsBell from './NotificationsBell'
import SaveFailureNotice from './SaveFailureNotice'
import GuestSaveBanner from './GuestSaveBanner'
import FlightPlanDashboard from './FlightPlanDashboard'
import GuidePage from './GuidePage'
import LockedTopicPage from './LockedTopicPage'
import BudgetTopicPage from './BudgetTopicPage'
import EmergencyFundTopicPage from './EmergencyFundTopicPage'
import RetirementTopicPage from './RetirementTopicPage'
import InvestingTopicPage from './InvestingTopicPage'
import AutomationPage from './AutomationPage'
import GlossaryPage from './GlossaryPage'
import ResourcesPage from './ResourcesPage'

const TOPIC_PAGES = {
  budget: BudgetTopicPage,
  emergencyFund: EmergencyFundTopicPage,
  retirement: RetirementTopicPage,
  investing: InvestingTopicPage,
}


export default function Home() {
  const { user, loading: authLoading, migrating } = useAuth()
  if (authLoading || migrating) return <div className="min-h-screen" />
  return user ? <SignedInHome key={user.id} user={user} /> : <GuestHome />
}

// Convex-backed. The doc gate lives here rather than in AppHome so the
// guest path doesn't have to fake a loading state it never has.
function SignedInHome({ user }) {
  const convex = useConvex()
  const doc = useQuery(api.journey.get)

  // min-h-screen, not null: rendering nothing here collapses <main> to
  // zero height for the brief window Convex is still resolving, which
  // pulls everything below it (the footer included) up to the top of the
  // page — enough for a scroll-reveal observer watching the footer to see
  // it as "in view" immediately and fire before real content ever renders.
  if (doc === undefined) return <div className="min-h-screen" />

  return (
    <AppHome
      user={user}
      savedJourney={doc?.journeyData}
      persist={(data) =>
        saveJourneyToDatabase(
          convex,
          data,
          doc?.currentSection || KEYSTONE_SECTION_ID,
          doc?.currentStep || 0
        )
      }
      reset={() => deleteJourneyFromDatabase(convex)}
    />
  )
}

function GuestHome() {
  const [initial] = useState(() => readGuestJourney()?.data || INITIAL_JOURNEY_DATA)

  return (
    <AppHome
      user={null}
      savedJourney={initial}
      // Both persist and reset answer with { success } on either path, so
      // AppHome has one shape to check rather than a boolean here and a
      // promise there.
      persist={(data) => ({ success: writeGuestJourney(data) })}
      reset={() => {
        clearGuestJourney()
        const success = writeGuestJourney(INITIAL_JOURNEY_DATA)
        return { success }
      }}
    />
  )
}

function dashboardValues(data) {
  const flow = getBudgetCashflow(data, getSectionState('budget', data))
  return getDashboardValues(data, flow, getSectionState('retirement', data))
}

function AppHome({ user, savedJourney, persist, reset }) {
  const searchParams = useSearchParams()
  const { setHideFooter } = useChrome()
  // Reflect Flight Plan edits immediately while Convex saves them.
  const [journeyDataOverride, setJourneyDataOverride] = useState(null)
  const { isOpen: isSidebarOpen, toggle: toggleSidebarPin } = useSidebarPin()
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  // 'save' | 'reset' | null — set when a write came back unsuccessful, so
  // the failure reaches the person instead of only console.error. See
  // SaveFailureNotice.jsx.
  const [writeFailure, setWriteFailure] = useState(null)
  // Which step-by-step account guide is showing instead of the dashboard
  // or topic page, if any — see GuidePage.jsx. These are the same
  // components the journey itself shows inline; opened from here instead,
  // once there's a real plan to act on.
  const [activeGuide, setActiveGuide] = useState(null)
  const [completedChapter, setCompletedChapter] = useState(null)
  const [homeView, setHomeView] = useState(() => searchParams.get('start') === 'plan' || searchParams.get('topic') === 'answers' ? 'overview' : null)
  // Account settings links to the same destinations using ?topic=.
  const saved = journeyDataOverride || { ...INITIAL_JOURNEY_DATA, ...savedJourney }
  // Progress recorded before onboarding was split by section points at
  // step positions that have moved. Rebuild it from the answers, which
  // haven't. Done at read time so the view is right immediately; the
  // next write persists it.
  const journeyData = hasLegacyProgress(saved) ? { ...saved, ...rebuildProgressFromAnswers(saved) } : saved

  const sectionStates = getAllSectionStates(journeyData)
  const checklist = guidedChecklist(journeyData, sectionStates)
  const onboardingComplete = checklist.every(item => item.done)
  const [activeTopic, setActiveTopic] = useState(() => {
    const topic = searchParams.get('topic')
    if (topic === 'glossary') return topic
    return onboardingComplete && (TOPIC_PAGES[topic] || topic === 'automation' || topic === 'actions' || topic === 'resources') ? topic : null
  })

  const [activeSection, setActiveSection] = useState(() => {
    const start = searchParams.get('start')
    if (activeTopic || start !== 'budget') return null
    if (!journeyData.guidedPlan && checklist[0].done) return null
    const cursor = resumeGuidedPlan(journeyData, sectionStates)
    return cursor && { ...cursor, guided: true }
  })

  // Consume one-time shortcuts and discard blocked links so they cannot
  // unexpectedly open a topic on refresh after onboarding.
  useEffect(() => {
    const blocked = !onboardingComplete && searchParams.has('topic') && searchParams.get('topic') !== 'glossary'
    if (!blocked && !['budget', 'plan'].includes(searchParams.get('start'))) return
    const url = new URL(window.location.href)
    if (blocked) url.searchParams.delete('topic')
    url.searchParams.delete('start')
    window.history.replaceState(null, '', url)
  }, [searchParams, onboardingComplete])

  const [topicView, setTopicView] = useState(null)
  // Set when a section finishes and there's something to celebrate.
  const [unlockReveal, setUnlockReveal] = useState(null)
  const mainContentRef = useRef(null)
  const latestJourneyData = useRef(null)
  const returnToUpdate = useRef(null)
  const writeSeq = useRef(0)
  const pendingWrite = useRef(null)
  const flushQueued = useRef(false)

  useEffect(() => {
    setHideFooter(true)
    return () => setHideFooter(false)
  }, [setHideFooter])

  useEffect(() => {
    if (!activeTopic || activeSection || !returnToUpdate.current) return
    const { topic, step } = returnToUpdate.current
    returnToUpdate.current = null
    if (activeTopic !== topic) return
    const action = Array.from(mainContentRef.current?.querySelectorAll('[data-plan-update]') ?? [])
      .find((button) => button.dataset.planUpdate === step)
    action?.focus({ preventScroll: true })
    action?.scrollIntoView({ block: 'center' })
  }, [activeTopic, activeSection])

  // The base updateJourneyData composes the next write from. Synced after
  // each render so a Convex round-trip landing between two writes can't be
  // clobbered by a stale ref; updateJourneyData also writes it directly, so
  // a run of single-field calls in one tick still composes.
  useEffect(() => {
    latestJourneyData.current = journeyData
  })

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
    const next = preserveRetirementProgress(base, { ...base, ...fields })
    // Compare against the start of this save, never an intermediate field
    // in a multi-field answer.
    const before = pendingWrite.current?.before ?? base
    const updated = {
      ...next,
      previousMetrics: previousDashboardValues(before.previousMetrics, dashboardValues(before), dashboardValues(next)),
    }
    latestJourneyData.current = updated
    setJourneyDataOverride(updated)
    schedulePersist(before, updated)
    // Handed back so a caller mid-tick can read what it just wrote —
    // SectionFlow needs it to work out whether the answer it just saved
    // changed how many questions are left (see Retirement's step list).
    return updated
  }

  // Answering one question still means two updateJourneyData calls in the
  // same tick: the step writes its answer, then SectionFlow writes the
  // progress bookkeeping for having answered it. Both compose onto
  // latestJourneyData, so the second already contains the first — which
  // makes the first write pure waste, and makes the pair non-atomic for no
  // benefit. Coalescing here fixes it for every step at once, rather than
  // changing the signature of all of them. A microtask runs before paint,
  // so nothing is delayed in any way a person could notice.
  const schedulePersist = (before, data) => {
    pendingWrite.current = { before, data }
    if (flushQueued.current) return
    flushQueued.current = true
    queueMicrotask(() => {
      flushQueued.current = false
      const next = pendingWrite.current
      pendingWrite.current = null
      if (next) persistData(next.data)
    })
  }

  // Every write goes through here so a failure can't pass unnoticed.
  // Sequenced because the flag has to reflect the LAST write, not the last
  // response: Convex preserves mutation order, but a success arriving after
  // a stale failure would otherwise leave the warning up on a plan that is
  // in fact saved (and the reverse would hide a real failure).
  const persistData = async (data) => {
    const seq = ++writeSeq.current
    let failed = false
    try {
      const result = await persist(data)
      failed = result?.success === false
    } catch {
      // saveJourneyToDatabase already catches, so this is only for a
      // synchronous throw from the guest path.
      failed = true
    }
    if (seq === writeSeq.current) setWriteFailure(failed ? 'save' : null)
    return !failed
  }

  const toTop = () => mainContentRef.current?.scrollTo({ top: 0 })

  // Opening a section's questions. This is the whole of "onboarding" now:
  // no route change, no separate shell, just another view in the same
  // page — so answering a question and reading the dashboard feel like
  // the same product rather than two.
  const openSectionFlow = (sectionId, stepIndex = null, { reviewing = false, returnHome = false, replay = null } = {}) => {
    const stepName = reviewing ? sectionStates.find(({ id }) => id === sectionId)?.steps[stepIndex]?.name : null
    setActiveGuide(null)
    setActiveTopic(null)
    setActiveSection({ id: sectionId, startStep: stepIndex, reviewing, replay, stepName, returnHome, topicView: activeTopic === sectionId ? topicView : null })
    toTop()
  }

  const reviewSectionAnswer = (sectionId, stepIndex, { returnHome = false } = {}) => openSectionFlow(sectionId, stepIndex, { reviewing: true, returnHome })

  const handleGoToTopic = (topicId, view = null) => {
    setCompletedChapter(null)
    setHomeView(topicId === 'answers' ? 'overview' : null)
    setActiveGuide(null)
    setActiveSection(null)
    setActiveTopic(topicId === 'answers' ? null : topicId)
    setTopicView(view)
    toTop()
  }

  const returnToSectionCard = (sectionId) => {
    if (activeSection.returnHome) {
      handleGoToTopic(null)
      return
    }
    returnToUpdate.current = { topic: sectionId, step: activeSection.stepName }
    handleGoToTopic(sectionId, activeSection.topicView)
  }

  const finishAnswerUpdate = (sectionId) => {
    const updated = latestJourneyData.current || journeyData
    if (sectionId === KEYSTONE_SECTION_ID && !updated.keystoneUnlockSeen && isSectionDone(sectionId, updated)) {
      updateJourneyData('keystoneUnlockSeen', true)
    }
    if (sectionId === 'retirement' && activeSection.stepName === 'Other retirement savings' && needsRetirementAccount(updated)) {
      handleGoToTopic('retirement', 'account-setup')
      return
    }
    if (sectionId === 'retirement' && activeSection.stepName === '401(k) details' && needsWorkplace401kSetup(updated) && hasRothIraAnswer(updated)) {
      handleGoToTopic('retirement', 'workplace-401k')
      return
    }
    returnToSectionCard(sectionId)
  }

  // The guide replaces the content area in the same scroll container, so
  // without this it would open scrolled to wherever the button that opened
  // it happened to sit.
  const showGuide = (guideId) => {
    if (guideId === 'roth-401k-setup') {
      handleGoToTopic('retirement', 'workplace-401k')
      return
    }
    if (guideId === 'fidelity-plan') handleGoToTopic(null)
    setActiveGuide(guideId)
    mainContentRef.current?.scrollTo({ top: 0 })
  }

  const handleStartOver = async () => {
    // Checked, not fired and forgotten: a failed delete used to clear the
    // screen while the old journey stayed in the database, so the next
    // reload brought back everything they had just chosen to erase.
    // Drop anything queued: it would otherwise land after the delete and
    // write the journey straight back.
    pendingWrite.current = null
    const { success } = (await reset()) ?? { success: true }
    if (!success) {
      setWriteFailure('reset')
      setShowResetConfirm(false)
      return
    }
    writeSeq.current += 1
    setWriteFailure(null)
    latestJourneyData.current = INITIAL_JOURNEY_DATA
    setJourneyDataOverride(INITIAL_JOURNEY_DATA)
    setHomeView(null)
    setCompletedChapter(null)
    setActiveTopic(null)
    setActiveSection(null)
    setActiveGuide(null)
    setTopicView(null)
    setShowResetConfirm(false)
  }

  const { cashflow, retirementKnown, confirmedPlan } = getPaycheckPlanState(journeyData, sectionStates)
  // Take-home and gross are worked out live from whichever figure the
  // person gave us, so an answer in a later section can move one of them.
  // This is non-null until the comparison has been viewed — see
  // getIncomeChangeNotice in utils/budgetMath.js.
  const incomeNotice = getIncomeChangeNotice(journeyData)
  const acknowledgeIncomeChange = () =>
    updateJourneyData('budgetFiguresSeen', getIncomeFiguresSnapshot(journeyData))
  const totalSettled = sectionStates.reduce((sum, s) => sum + s.settled.size, 0)

  // What the bell has to say. Every item is read from the same section
  // state the sidebar reads, and every one opens the page that settles
  // it — so there's never a badge with nothing behind it.
  const notifications = [
    ...(incomeNotice
      ? [{
          id: 'income-changed',
          title: 'Review your budget changes',
          note: 'See the before and after amounts',
          sectionId: 'budget',
          view: 'pay',
        }]
      : []),
    ...sectionStates.flatMap((state) => {
      if (!state.unlocked) return []
      const reviewCount = state.reviewSteps?.length ?? 0
      // The income notice already speaks for the keystone section.
      if (incomeNotice && state.id === KEYSTONE_SECTION_ID) return []
      if (reviewCount > 0) {
        return [{
          id: `${state.id}-review`,
          title: `${reviewCount} ${reviewCount === 1 ? 'answer' : 'answers'} to review`,
          note: state.label,
          sectionId: state.id,
        }]
      }
      if (!state.done) {
        return [{
          id: `${state.id}-setup`,
          title: state.started ? `Continue ${state.label}` : state.exploreLabel ?? `${state.label} is ready to set up`,
          note: state.started ? `${state.settled.size} of ${state.total} answered` : 'A few questions',
          sectionId: state.id,
        }]
      }
      return []
    }),
  ]

  // Nobody's answered anything yet — the dashboard shouldn't pretend to
  // have a Flight Path to show, just a single clear way to start one.
  const setupStarted = totalSettled > 0
  // Per-section completion, keyed by section id — lets the dashboard lock
  // a tier (and its fabricated-looking numbers) until the one section it's
  // actually based on has real answers behind it.
  const sectionComplete = Object.fromEntries(sectionStates.map((s) => [s.id, s.done]))
  const nextSection = getNextSection(journeyData)
  const plan = getFlightPlan(journeyData)
  const budgetReady = isSectionUnlocked('investing', journeyData)
  const pendingAccountSetup = budgetReady ? getAccountSetupAction(journeyData, {
    includeGoal: ['goal', 'auto'].includes(journeyData.planFocus?.kind),
    includeWorkplace: false,
  }) : null

  const actionPlan = getActionPlan(journeyData, confirmedPlan)
  const openAction = step => handleGoToTopic('actions', step)
  const finishAction = step => {
    handleGoToTopic(null)
    setCompletedChapter(step)
  }

  const guided = activeSection?.guided
  const showOverview = !onboardingComplete || homeView === 'overview'
  const onOverview = showOverview && !activeSection && !activeTopic && !activeGuide && !unlockReveal
  const goGuided = (id, step, options = {}) => {
    setCompletedChapter(null)
    setHomeView(null)
    const review = guided && activeSection.id === id ? activeSection.review : checklist.find(item => item.id === id)?.done
    const cursor = { id, step, ...(options.returnTo ? { returnTo: options.returnTo } : {}) }
    updateJourneyData('guidedPlan', cursor)
    setActiveSection({ ...cursor, guided: true, review })
    setActiveTopic(null)
    setActiveGuide(null)
    setTopicView(null)
    toTop()
  }
  const finishGuided = (id, fields = {}) => {
    const updated = { ...journeyData, ...fields }
    const items = guidedChecklist(updated, sectionStates)
    const next = items.find(item => !item.done)
    updateJourneyData({ ...fields, guidedPlan: next?.cursor ?? null })
    handleGoToTopic(next ? 'answers' : null)
    if (!activeSection.review) setCompletedChapter(id)
  }
  const startSetup = (id, index, options) => {
    if (options?.replay || !nextSection && !journeyData.guidedPlan) {
      openSectionFlow(id, index, options)
      return
    }
    const section = sectionStates.find(item => item.id === id)
    goGuided(id, section.steps[index ?? section.resumeStep].name)
  }

  const openFocusAction = ({ topic, step, assessment, view }) => {
    const section = sectionStates.find(({ id }) => id === topic)
    const index = step ? (section?.steps.findIndex(({ name }) => name === step) ?? -1) : -1
    if (section?.unlocked && assessment) {
      startSetup(topic)
    } else if (section?.unlocked && index >= 0) {
      openSectionFlow(topic, index, { reviewing: true, returnHome: true })
    } else {
      handleGoToTopic(topic, view)
    }
  }

  // The first Budget finish shows the sections that have just opened.
  const handleSectionFinished = (sectionId) => {
    const settled = latestJourneyData.current || journeyData
    if (activeSection.replay === 'all') {
      const next = sectionStates[sectionStates.findIndex(({ id }) => id === sectionId) + 1]
      if (next) openSectionFlow(next.id, 0, { replay: 'all' })
      else handleGoToTopic(null)
      return
    }
    if (activeSection.reviewing) {
      finishAnswerUpdate(sectionId)
      return
    }
    if (activeSection.replay === 'section') {
      handleGoToTopic(sectionId)
      return
    }
    if (sectionId === 'retirement' && needsWorkplace401kSetup(settled) && hasRothIraAnswer(settled)) {
      handleGoToTopic('retirement', 'workplace-401k')
      return
    }
    if (activeSection.returnHome) {
      handleGoToTopic(null)
      return
    }
    // The last answer was written this tick, so use the latest saved draft.
    // Once only. The three sections open the first time Budget is
    // finished and they stay open, so replaying "these just unlocked"
    // would be a lie — and finishing Budget again is now an ordinary
    // thing to do, whether by filling in a question that was skipped or
    // by redoing the section outright.
    // Anyone who has already worked in one of the other three sections
    // has plainly seen them open, flag or no flag — which covers the
    // people whose progress predates it.
    const alreadyOpen = sectionStates.some((state) => state.id !== KEYSTONE_SECTION_ID && state.started)
    const firstKeystoneFinish =
      sectionId === KEYSTONE_SECTION_ID && !settled.keystoneUnlockSeen && !alreadyOpen
    const opened = firstKeystoneFinish
      ? SECTION_CONFIGS
          .filter((s) => s.id !== KEYSTONE_SECTION_ID)
          .map((s) => ({ id: s.id, ...SECTION_META[s.id] }))
      : []
    setActiveSection(null)
    if (opened.length > 0) {
      updateJourneyData('keystoneUnlockSeen', true)
      setUnlockReveal({ sectionId, opened })
    } else {
      setActiveTopic(sectionId)
      setTopicView(null)
    }
    toTop()
  }
  return (
    <div className={`journey-theme plan-shell plan-readable ${guided ? 'guided-shell' : activeSection || activeGuide || unlockReveal ? 'journey-background' : 'plan-background'} relative isolate grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-cols-[auto_minmax(0,1fr)]`}>
      {showResetConfirm && (
        <ResetConfirmModal
          onCancel={() => setShowResetConfirm(false)}
          onConfirm={handleStartOver}
        />
      )}

      {writeFailure && (
        <SaveFailureNotice
          kind={writeFailure}
          isGuest={!user}
          onRetry={() =>
            writeFailure === 'reset' ? handleStartOver() : persistData(latestJourneyData.current)
          }
        />
      )}

      <AppSidebar
        currentSection={onOverview || guided ? 'answers' : activeSection?.id || activeTopic || 'dashboard'}
        settingsOnly={!onboardingComplete}
        sectionStates={sectionStates}
        onStartOver={() => setShowResetConfirm(true)}
        user={user}
        isOpen={isSidebarOpen}
        onToggle={toggleSidebarPin}
        onGoToTopic={handleGoToTopic}
        onDashboardClick={() => handleGoToTopic(null)}
      />

      {/* The header belongs to the scroll pane so the dashboard can pass
          through its full height. Only the compact desktop profile floats. */}
      <div className="row-span-2 min-h-0 min-w-0 max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]">
        <div ref={mainContentRef} className="h-full scroll-pt-21 overflow-y-auto overscroll-contain">
          {guided ? null : user ? (
            <ProfileBar user={user}>
              {onboardingComplete && !onOverview && <NotificationsBell items={notifications} onSelect={handleGoToTopic} />}
            </ProfileBar>
          ) : (
            <div className="plan-type @container relative z-30 mx-4 flex items-center justify-end gap-2 bg-transparent pt-4 pb-6 sm:mx-6">
              <button type="button" aria-label="Monjoy home" onClick={() => handleGoToTopic(null)} className="mr-auto grid min-h-11 min-w-8 place-items-center md:hidden">
                <Image src="/assets/logo/Sprout2.svg" alt="" width={30} height={30} className="brand-logo" />
              </button>
              <GuestSaveBanner />
              {setupStarted && onboardingComplete && !onOverview && <NotificationsBell items={notifications} onSelect={handleGoToTopic} />}
            </div>
          )}

          <div className={guided ? 'mx-auto max-w-[1160px] px-5 pt-4 pb-16 sm:px-8 lg:px-12 lg:pt-7' : 'mx-auto max-w-5xl px-4 pt-1 pb-16 sm:px-6 md:px-8'}>
            {(() => {
              // The unlock screen owns the whole content area for a beat —
              // it's the one moment in the product worth stopping for.
              if (unlockReveal && onboardingComplete) {
                return (
                  <SectionUnlockReveal
                    sectionLabel={SECTION_META[unlockReveal.sectionId].label}
                    opened={unlockReveal.opened}
                    chooseFocus={!journeyData.planFocus}
                    onDone={() => { setUnlockReveal(null); toTop() }}
                  />
                )
              }

              // A guide takes over the content area but keeps the sidebar
              // and reads as a page of whichever topic opened it.
              if (activeGuide && onboardingComplete) {
                return (
                  <GuidePage
                    guide={activeGuide}
                    onUpdate={updateJourneyData}
                    journeyData={journeyData}
                    backLabel={activeTopic ? TOPIC_LABELS[activeTopic] : 'Home'}
                    onBack={() => { setActiveGuide(null); toTop() }}
                  />
                )
              }

              if (guided) {
                return (
                  <GuidedPlan
                    key={activeSection.id + ':' + activeSection.step}
                    cursor={activeSection} sections={sectionStates}
                    {...{ journeyData, cashflow, retirementKnown, plan }}
                    onUpdate={updateJourneyData} go={goGuided}
                    leave={() => handleGoToTopic('answers')} finish={finishGuided}
                  />
                )
              }

              if (showOverview && activeTopic !== 'glossary' && !activeSection) {
                return (
                  <GuidedHome
                    data={journeyData} items={checklist} completed={completedChapter}
                    onOpen={cursor => onboardingComplete ? goGuided(cursor.id, INTRO) : goGuided(cursor.id, cursor.step, cursor)}
                    onDashboard={() => handleGoToTopic(null)}
                  />
                )
              }
              // A section's questions, in the same shell as everything
              // else — no separate wizard to navigate to and back from.
              if (activeSection) {
                return (
                  <SectionFlow
                    key={activeSection.id}
                    sectionId={activeSection.id}
                    reviewSections={activeSection.replay === 'all' ? sectionStates
                      : activeSection.replay ? sectionStates.filter(({ id }) => id === activeSection.id) : null}
                    onJump={(id, index) => openSectionFlow(id, index, { replay: activeSection.replay })}
                    startStep={activeSection.startStep}
                    reviewing={activeSection.reviewing}
                    returnHome={activeSection.returnHome}
                    journeyData={journeyData}
                    onUpdate={updateJourneyData}
                    onExit={() => activeSection.reviewing
                      ? returnToSectionCard(activeSection.id)
                      : handleGoToTopic(activeSection.replay === 'section' ? activeSection.id : null)}
                    onFinish={handleSectionFinished}
                    onOpenGlossary={(termId) => handleGoToTopic('glossary', termId)}
                  />
                )
              }

              if (activeTopic === 'actions') {
                const target = topicView
                const step = actionPlan.steps.find(item => item.id === target)
                const available = step?.done || actionPlan.steps[actionPlan.current]?.id === target || (target === 'automation' && confirmedPlan)
                return (
                  <ActionPlan key={target || 'list'} plan={actionPlan} step={available ? target : null}
                    {...{ journeyData, cashflow, retirementKnown, confirmedPlan }}
                    budget={sectionStates.find(item => item.id === 'budget')}
                    onOpen={openAction} onExit={() => handleGoToTopic(null)} onFinish={() => finishAction(target)}
                    onUpdate={updateJourneyData} onTopic={handleGoToTopic} onEdit={reviewSectionAnswer} />
                )
              }

              if (activeTopic === 'automation') {
                return (
                  <AutomationPage
                    onUpdate={updateJourneyData}
                    {...{ journeyData, cashflow, confirmedPlan, pendingAccountSetup }}
                    onOpenSchedule={() => openAction('automation')}
                    onGoToTopic={handleGoToTopic}
                    onOpenBudget={budgetReady ? undefined : () => openSectionFlow(KEYSTONE_SECTION_ID)}
                  />
                )
              }

              if (activeTopic === 'resources') {
                return <ResourcesPage view={topicView} onOpen={view => handleGoToTopic('resources', view)} />
              }

              if (activeTopic === 'glossary') {
                return <>
                  <button type="button" className="guide-link" onClick={() => handleGoToTopic(onboardingComplete ? 'resources' : null)}>
                    {onboardingComplete ? 'Back to Resources' : 'Back to overview'}
                  </button>
                  <GlossaryPage focusTermId={topicView} />
                </>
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
                      sectionId={activeTopic}
                      onBack={() => setActiveTopic(null)}
                      onGoToSetupSection={() => openSectionFlow(KEYSTONE_SECTION_ID)}
                      onOpenGlossary={(termId) => handleGoToTopic('glossary', termId)}
                    />
                  )
                }
                // The page is always the destination now. Opening a
                // section with questions left used to drop straight into
                // the first one, which made the page itself unreachable
                // until you'd finished answering — so the page carries
                // one clear button into the questions instead (see
                // SectionSetupCard in TopicPageShell.jsx).
                return (
                  <TopicPage
                    journeyData={journeyData}
                    plan={plan}
                    onUpdate={updateJourneyData}
                    onOpenGuide={showGuide}
                    viewId={topicView}
                    onChangeView={(view) => { setTopicView(view); toTop() }}
                    sectionState={sectionStates.find((state) => state.id === activeTopic)}
                    onStartSetup={(stepIndex) => startSetup(activeTopic, stepIndex)}
                    onRedoSetup={() => openSectionFlow(activeTopic, 0, { replay: 'section' })}
                    onReviewStep={(stepIndex) => reviewSectionAnswer(activeTopic, stepIndex)}
                    incomeNotice={incomeNotice}
                    onAcknowledgeIncomeChange={acknowledgeIncomeChange}
                    cashflow={cashflow}
                    retirementKnown={retirementKnown}
                    pendingAccountSetup={pendingAccountSetup}
                    onOpenAccountSetup={openFocusAction}
                    onOpenHome={() => handleGoToTopic(null)}
                    onOpenRetirement={() => handleGoToTopic('retirement')}
                    onOpenAutomation={() => handleGoToTopic('automation')}
                    onOpenPaycheckPlan={() => handleGoToTopic('budget', 'paycheck-plan')}
                    onOpenGlossary={(termId) => handleGoToTopic('glossary', termId)}
                    fundingNotice={activeTopic !== 'budget' && ['balanced', 'shortfall'].includes(cashflow.status) ? {
                      label: cashflow.status === 'shortfall' ? 'Review your budget' : 'Open your paycheck plan',
                      description: cashflow.status === 'shortfall'
                        ? 'Your monthly budget has a shortfall. Review it before adding contributions.'
                        : 'Your current commitments use all of your take-home pay.',
                      onClick: () => handleGoToTopic('budget', cashflow.status === 'shortfall' ? 'pay' : 'paycheck-plan'),
                    } : null}
                  />
                )
              }
              return (
                <FlightPlanDashboard
                  incomeNotice={incomeNotice}
                  actionPlan={actionPlan} confirmedPlan={confirmedPlan} onAction={openAction} recent={completedChapter}
                  isGuest={!user}
                  plan={plan}
                  journeyData={journeyData}
                  sectionStates={sectionStates}
                  sectionComplete={sectionComplete}
                  cashflow={cashflow}
                  retirementKnown={retirementKnown}
                  onReviewStep={reviewSectionAnswer}
                  onGoToTopic={handleGoToTopic}
                  budgetReady={budgetReady}
                  onSaveFocus={updateJourneyData}
                  onOpenFocusAction={openFocusAction}
                />
              )
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}

const ResetConfirmModal = ({ onCancel, onConfirm }) => (
  <div className="journey-theme fixed inset-0 bg-primary-900/60 flex items-center justify-center z-60 p-4">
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
