'use client'

import { ArrowLeft } from 'lucide-react'
import { SectionIntro } from './GlossaryPage'
import PlanActionCard from './PlanActionCard'

// Shown instead of a topic page's real content until that section of Set
// Up has actually been answered — otherwise the page would show numbers
// (goals, contributions, balances) nobody entered yet.
const LockedTopicPage = ({ title, sectionId, onBack, onGoToSetupSection, onOpenGlossary }) => (
  <div className="mb-14">
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-2 text-sm font-semibold text-canvas-muted hover:text-canvas-heading mb-6"
    >
      <ArrowLeft className="w-4 h-4" /> Back to Home
    </button>

    <h1 className="text-3xl md:text-4xl font-bold text-canvas-heading mb-6">{title}</h1>

    <SectionIntro sectionId={sectionId} onOpenGlossary={onOpenGlossary} />

    <PlanActionCard
      title="Budget & Income"
      description={sectionId === 'emergencyFund'
        ? 'Your monthly spending helps us suggest a savings goal.'
        : `Your answers about pay and spending help set up ${title}.`}
      label="Open Budget & Income questions"
      onClick={onGoToSetupSection}
    />

  </div>
)

export default LockedTopicPage
