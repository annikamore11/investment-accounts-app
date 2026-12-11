'use client'

import { ArrowLeft, Lock } from 'lucide-react'

// Shown instead of a topic page's real content until that section of Set
// Up has actually been answered — otherwise the page would show numbers
// (goals, contributions, balances) nobody entered yet.
const LockedTopicPage = ({ title, onBack, onGoToSetupSection }) => (
  <div className="mb-14">
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-2 text-sm font-semibold text-canvas-muted hover:text-canvas-heading mb-6"
    >
      <ArrowLeft className="w-4 h-4" /> Back to Home
    </button>

    <h1 className="text-3xl md:text-4xl font-bold text-canvas-heading mb-6">{title}</h1>

    <div className="card flex flex-col items-start gap-3 border-dashed border-primary-300 bg-primary-50/60">
      <span className="w-11 h-11 rounded-full bg-white border-[3px] border-dashed border-primary-300 flex items-center justify-center">
        <Lock className="w-5 h-5 text-primary-400" />
      </span>
      <div>
        <p className="text-base font-bold text-primary-900">Finish Set Up before you can access this</p>
        <p className="text-sm text-primary-700 mt-1">
          Answer {title}&apos;s questions in Set Up first &mdash; once they&apos;re in, this page will show your real numbers and plan.
        </p>
      </div>
      <button type="button" onClick={onGoToSetupSection} className="btn-secondary px-4 py-2 text-sm font-semibold mt-1">
        Finish Set Up
      </button>
    </div>
  </div>
)

export default LockedTopicPage
