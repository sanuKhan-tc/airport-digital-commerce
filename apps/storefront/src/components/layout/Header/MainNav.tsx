'use client'

import { useCallback, useEffect, useRef } from 'react'
import { ChevronDownIcon } from '@/components/icons'
import { useNavigation } from '@/components/providers/NavigationProvider'
import { cn } from '@/lib/cn'
import { MegaMenuPanel } from './MegaMenuPanel'

type MainNavProps = {
  activeIndex: number | null
  onActiveIndexChange: (index: number | null) => void
}

const CLOSE_DELAY_MS = 140

/** Desktop primary nav — mega menu opens on hover/focus with animated panel. */
export function MainNav({ activeIndex, onActiveIndexChange }: MainNavProps) {
  const { navigation } = useNavigation()
  const navRef = useRef<HTMLElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }, [])

  const open = useCallback(
    (index: number) => {
      clearCloseTimer()
      onActiveIndexChange(index)
    },
    [clearCloseTimer, onActiveIndexChange],
  )

  const scheduleClose = useCallback(() => {
    clearCloseTimer()
    closeTimer.current = setTimeout(() => {
      onActiveIndexChange(null)
      closeTimer.current = null
    }, CLOSE_DELAY_MS)
  }, [clearCloseTimer, onActiveIndexChange])

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer])

  // Escape closes the panel for keyboard users.
  useEffect(() => {
    if (activeIndex === null) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onActiveIndexChange(null)
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, onActiveIndexChange])

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="site-header__nav relative"
      onMouseLeave={scheduleClose}
      onMouseEnter={clearCloseTimer}
    >
      {navigation.map((category, index) => {
        const isActive = activeIndex === index

        return (
          <div
            key={category.href}
            className="site-header__nav-item"
            onMouseEnter={() => open(index)}
          >
            {index > 0 && <span className="site-header__nav-sep" aria-hidden />}
            <button
              type="button"
              aria-expanded={isActive}
              aria-haspopup="true"
              onFocus={() => open(index)}
              onClick={() => onActiveIndexChange(isActive ? null : index)}
              className={cn('site-header__nav-link', isActive && 'is-active')}
            >
              <span>{category.label}</span>
              <ChevronDownIcon
                size={12}
                className={cn(
                  'site-header__nav-chevron transition-transform duration-300 ease-out',
                  isActive && 'rotate-180',
                )}
              />
            </button>
          </div>
        )
      })}

      {activeIndex !== null && (
        <MegaMenuPanel
          key={activeIndex}
          category={navigation[activeIndex]}
          onNavigate={() => onActiveIndexChange(null)}
          onMouseEnter={clearCloseTimer}
        />
      )}
    </nav>
  )
}
