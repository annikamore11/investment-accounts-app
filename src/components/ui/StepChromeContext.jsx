'use client'

import { createContext, useContext } from 'react'

// Lets SectionFlow put a Skip and a Back into every step's own footer
// without touching the fifteen step components that render that footer.
// They all go through StepNavigation, so the section supplies the extras
// here and StepNavigation picks them up — the alternative was adding two
// more props to the step contract and threading them through every step
// by hand, for a control none of those steps has an opinion about.
const StepChromeContext = createContext({})

export const StepChromeProvider = StepChromeContext.Provider

export const useStepChrome = () => useContext(StepChromeContext)
