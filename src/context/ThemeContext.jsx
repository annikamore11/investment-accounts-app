'use client'

import { createContext, useContext, useState } from 'react'
import { THEME_COOKIE } from '@/utils/theme'

const ThemeContext = createContext(null)

export function ThemeProvider({ initialTheme, children }) {
  const [theme, setTheme] = useState(initialTheme)

  function changeTheme(nextTheme) {
    document.documentElement.dataset.theme = nextTheme
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${THEME_COOKIE}=${nextTheme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
    setTheme(nextTheme)
  }

  return (
    <ThemeContext.Provider value={{ theme, changeTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
