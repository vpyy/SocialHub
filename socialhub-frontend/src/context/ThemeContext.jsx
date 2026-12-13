import { createContext, useState, useEffect, useCallback } from 'react'

export const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [isDarkMode, setIsDarkMode] = useState(() => {
    // Only restore dark mode if the user explicitly toggled it; default is light mode
    if (localStorage.getItem('theme-explicit') === 'true') {
      return localStorage.getItem('theme') === 'dark'
    }
    return false
  })

  // Update HTML class when theme changes
  useEffect(() => {
    const html = document.documentElement
    if (isDarkMode) {
      html.classList.add('dark')
    } else {
      html.classList.remove('dark')
    }
  }, [isDarkMode])

  const toggleTheme = useCallback(() => {
    setIsDarkMode((prev) => {
      const next = !prev
      localStorage.setItem('theme', next ? 'dark' : 'light')
      localStorage.setItem('theme-explicit', 'true')
      return next
    })
  }, [])

  return (
    <ThemeContext.Provider value={{ isDarkMode, isDark: isDarkMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
