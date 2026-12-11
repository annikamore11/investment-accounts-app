'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useConvex } from 'convex/react'
import { useChrome } from '@/context/ChromeContext'
import { loadJourneyFromDatabase, deleteJourneyFromDatabase } from '@/utils/JourneyStorage'
import { useJourneySave } from '@/hooks/useJourneySave'
import { getFlightPlan } from '@/utils/flightPlan'
import OnboardingSidebar from './OnboardingSidebar'
import CompletionReveal from './CompletionReveal'

import { SECTION_CONFIGS, INITIAL_JOURNEY_DATA, getSectionSteps } from './sections'

const getSection = (id) => SECTION_CONFIGS.find(s => s.id === id)

const JourneyFlow = () => {
  const convex = useConvex()
  const router = useRouter()
  const { setHideFooter } = useChrome()

  // The journey is a locked, full-screen shell — the marketing footer has no
  // reason to be reachable by scrolling underneath it. Restore it on unmount
  // so leaving the journey brings it back.
  useEffect(() => {
    setHideFooter(true)
    return () => setHideFooter(false)
  }, [setHideFooter])

  // <body> itself is min-h-screen with no overflow lock (set in the root
  // layout, outside this component) — even though the shell below is capped
  // at exactly 100vh, any sub-pixel rounding lets the page itself also
  // become scrollable, producing a second scrollbar next to the content
  // pane's own. Lock it explicitly while the journey is mounted rather than
  // relying on pixel-perfect height math to never be off by a pixel.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [])

  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [showCompletion, setShowCompletion] = useState(false)
  const [journeyData, setJourneyData] = useState(INITIAL_JOURNEY_DATA)
  const [currentSection, setCurrentSection] = useState('welcome')
  const [currentStepInSection, setCurrentStepInSection] = useState(0)
  // Saving stays disabled until the account's existing progress loads.
  const [loaded, setLoaded] = useState(false)
  const mainContentRef = useRef(null)

  // Step components call updateJourneyData() and then nextStep() in the same
  // tick (or after a transition timeout), so nextStep must see the *latest*
  // data rather than the render it was created in. Keep a ref in sync.
  const latest = useRef({ journeyData, currentSection, currentStepInSection })
  useEffect(() => {
    latest.current = { journeyData, currentSection, currentStepInSection }
  }, [journeyData, currentSection, currentStepInSection])

  useEffect(() => {
    let cancelled = false
    const loadProgress = async () => {
      const { success, data } = await loadJourneyFromDatabase(convex)
      if (cancelled || !success) return
      setJourneyData({ ...INITIAL_JOURNEY_DATA, ...data?.journey_data })
      setCurrentSection(data?.current_section || 'welcome')
      setCurrentStepInSection(data?.current_step || 0)
      setLoaded(true)
    }

    loadProgress()
    return () => { cancelled = true }
  }, [convex])

  useJourneySave({
    journeyData,
    currentSection,
    currentStepInSection,
    enabled: loaded,
  })

  const scrollToTop = () => {
    setTimeout(() => {
      mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    }, 50)
  }

  const handleStartOver = async () => {
    await deleteJourneyFromDatabase(convex)
    setJourneyData(INITIAL_JOURNEY_DATA)
    setCurrentSection('welcome')
    setCurrentStepInSection(0)
    setShowResetConfirm(false)
    scrollToTop()
  }

  const updateJourneyData = useCallback((key, value) => {
    latest.current.journeyData = { ...latest.current.journeyData, [key]: value }
    setJourneyData(prev => ({ ...prev, [key]: value }))
  }, [])

  const rememberStep = (sectionId, step) => {
    setJourneyData(prev => ({
      ...prev,
      lastStepInSection: { ...prev.lastStepInSection, [sectionId]: step },
    }))
  }

  const goToSection = useCallback((sectionId, stepIndex = null) => {
    const { journeyData } = latest.current
    setCurrentSection(sectionId)
    setCurrentStepInSection(stepIndex ?? journeyData.lastStepInSection?.[sectionId] ?? 0)
    scrollToTop()
  }, [])

  const nextStep = useCallback(() => {
    const { journeyData, currentSection, currentStepInSection } = latest.current
    const section = getSection(currentSection)
    const steps = getSectionSteps(section, journeyData)
    if (!section || steps.length === 0) return

    const isLastStep = currentStepInSection >= steps.length - 1

    setJourneyData(prev => {
      const completed = prev.completedSteps[currentSection] || []
      const stale = prev.staleSteps?.[currentSection] || []
      return {
        ...prev,
        completedSteps: {
          ...prev.completedSteps,
          [currentSection]: completed.includes(currentStepInSection)
            ? completed
            : [...completed, currentStepInSection],
        },
        // Redoing a step resolves whatever made it stale, same as
        // completing it for the first time.
        staleSteps: {
          ...prev.staleSteps,
          [currentSection]: stale.filter(i => i !== currentStepInSection),
        },
        sectionCompletion: isLastStep
          ? { ...prev.sectionCompletion, [currentSection]: true }
          : prev.sectionCompletion,
      }
    })

    if (!isLastStep) {
      const newStep = currentStepInSection + 1
      setCurrentStepInSection(newStep)
      rememberStep(currentSection, newStep)
    } else {
      rememberStep(currentSection, currentStepInSection)
      const currentIndex = SECTION_CONFIGS.findIndex(s => s.id === currentSection)
      const next = SECTION_CONFIGS[currentIndex + 1]
      if (next) {
        setCurrentSection(next.id)
        setCurrentStepInSection(journeyData.lastStepInSection[next.id] || 0)
      } else {
        setShowCompletion(true)
      }
    }
    scrollToTop()
  }, [])

  const prevStep = useCallback(() => {
    const { journeyData, currentSection, currentStepInSection } = latest.current
    if (currentStepInSection > 0) {
      const newStep = currentStepInSection - 1
      setCurrentStepInSection(newStep)
      rememberStep(currentSection, newStep)
    } else {
      const currentIndex = SECTION_CONFIGS.findIndex(s => s.id === currentSection)
      const prev = SECTION_CONFIGS[currentIndex - 1]
      if (prev) {
        const prevSteps = getSectionSteps(prev, journeyData)
        setCurrentSection(prev.id)
        setCurrentStepInSection(
          journeyData.lastStepInSection[prev.id] || Math.max(0, prevSteps.length - 1)
        )
      }
    }
    scrollToTop()
  }, [])

  // Lets a step deep-link back to a specific step of another section
  // Matched by name, not by Component reference — two import paths to the
  // same file are the same module in practice, but name matching needs no
  // such guarantee and doesn't require the caller to import the step's
  // component at all, just to know its label.
  const getStepIndexInSection = useCallback((sectionId, stepName) => {
    const section = getSection(sectionId)
    if (!section) return 0
    const index = getSectionSteps(section, latest.current.journeyData)
      .findIndex(step => step.name === stepName)
    return Math.max(index, 0)
  }, [])

  const section = getSection(currentSection)
  const steps = section ? getSectionSteps(section, journeyData) : []
  const StepComponent = steps[currentStepInSection]?.Component

  if (showCompletion) {
    return (
      <CompletionReveal
        tiers={getFlightPlan(journeyData).tiers}
        onDone={() => router.replace('/')}
      />
    )
  }

  return (
    <div className="journey-theme journey-background relative isolate h-dvh overflow-hidden">
      {showResetConfirm && (
        <ResetConfirmModal
          onCancel={() => setShowResetConfirm(false)}
          onConfirm={handleStartOver}
        />
      )}

      <OnboardingSidebar
        sections={SECTION_CONFIGS}
        journeyData={journeyData}
        currentSection={currentSection}
        currentStepInSection={currentStepInSection}
        onGoToSection={goToSection}
        onStartOver={() => setShowResetConfirm(true)}
      />

      <div className="h-full md:ml-72">
        <div ref={mainContentRef} className="h-full overflow-y-auto overscroll-contain">
          <div className="min-h-full w-full px-2 pb-4 pt-16 md:px-8 md:py-8">
            {section?.multipleSteps && steps.length > 1 && (
              <div className="mx-auto mb-6 max-w-6xl">
                <SectionProgressBar
                  currentStep={currentStepInSection + 1}
                  totalSteps={steps.length}
                />
              </div>
            )}

            <div key={`${currentSection}-${currentStepInSection}`} className="fadeInCard">
              {StepComponent ? (
                <StepComponent
                  journeyData={journeyData}
                  updateJourneyData={updateJourneyData}
                  nextStep={nextStep}
                  prevStep={prevStep}
                  goToSection={goToSection}
                  getStepIndexInSection={getStepIndexInSection}
                />
              ) : (
                <div className="bg-primary-50 rounded-2xl shadow-xl p-8 text-center">
                  <p className="text-primary-600">Step not found</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const SectionProgressBar = ({ currentStep, totalSteps }) => {
  const progress = (currentStep / totalSteps) * 100
  return (
    <div className="journey-theme flex-1 min-w-0">
      <div className="w-full bg-chrome-border/60 rounded-full h-2.5 overflow-hidden">
        <div
          className="bg-amber-400 h-2.5 rounded-full transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex justify-between items-center mt-2 text-sm text-canvas-text">
        <span className="font-medium">Section Progress</span>
        <span>Step {currentStep} of {totalSteps}</span>
      </div>
    </div>
  )
}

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

export default JourneyFlow
