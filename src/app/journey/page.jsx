'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import PlaneGlyph from '@/components/PlaneGlyph'

// Onboarding no longer lives at its own route. Each section runs its own
// questions from its own page inside the app (see SectionFlow.jsx), so
// there is nothing here to render — but saved links, browser history and
// the odd bookmark still point at /journey, so it forwards home rather
// than 404ing. Home decides what to show: a locked day-zero path with one
// question to answer, or the full Financial Flight Path.
export default function JourneyPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/')
  }, [router])

  return (
    <div className="journey-theme journey-background flex min-h-screen flex-col items-center justify-center gap-3">
      <span className="plane-ready-for-takeoff-wrap">
        <PlaneGlyph className="w-14 h-8 text-canvas-muted plane-ready-for-takeoff" />
      </span>
      <p className="text-sm text-canvas-subtle">Taking you to your Financial Flight Path&hellip;</p>
    </div>
  )
}
