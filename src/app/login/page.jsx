'use client'

import { Suspense } from 'react'
import Login from '@/components/user/Login'
import PlaneGlyph from '@/components/PlaneGlyph'

// Login reads search params, which requires a Suspense boundary. The fallback
// matches the component's own loading state so the first paint doesn't flash
// a differently-coloured screen.
const Fallback = () => (
  <div className="journey-theme plan-type plan-background flex min-h-dvh items-center justify-center">
    <span className="plane-ready-for-takeoff-wrap">
      <PlaneGlyph className="h-9 w-16 text-canvas-subtle plane-ready-for-takeoff" />
    </span>
  </div>
)

export default function LoginPage() {
  return (
    <Suspense fallback={<Fallback />}>
      <Login />
    </Suspense>
  )
}
