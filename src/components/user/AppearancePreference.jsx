'use client'

import { useTheme } from '@/context/ThemeContext'

export default function AppearancePreference() {
  const { theme, changeTheme } = useTheme()

  return (
    <div className="mt-6 space-y-1.5 border-t border-primary-300 pt-5">
      <label htmlFor="appearance" className="block text-sm font-semibold">Appearance</label>
      <select
        id="appearance"
        className="min-h-11 w-full rounded-lg border border-primary-400 bg-white px-3 text-primary-900"
        value={theme}
        onChange={(event) => changeTheme(event.target.value)}
        aria-describedby="appearance-description"
      >
        <option value="dark">Dark</option>
        <option value="light">Light</option>
      </select>
      <p id="appearance-description" className="text-sm text-primary-600">Applies immediately and is saved in this browser.</p>
    </div>
  )
}
