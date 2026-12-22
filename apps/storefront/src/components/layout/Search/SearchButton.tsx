'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { SearchIcon } from '@/components/icons'
import { OPEN_SEARCH_EVENT, type OpenSearchDetail } from '@/lib/site-search'

const SiteSearchOverlay = dynamic(
  () => import('./SiteSearchOverlay').then((mod) => ({ default: mod.SiteSearchOverlay })),
  { ssr: false },
)

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * Header search control. Overlay JS/CSS load only after the first open
 * so homepage / shopping LCP stay unaffected.
 *
 * Shortcuts: `/` and Ctrl/⌘+K (ignored while typing in fields).
 */
export function SearchButton() {
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [initialQuery, setInitialQuery] = useState('')

  const openSearch = useCallback((query = '') => {
    setInitialQuery(query)
    setReady(true)
    setOpen(true)
  }, [])

  const closeSearch = useCallback(() => {
    setOpen(false)
  }, [])

  useEffect(() => {
    function onOpen(event: Event) {
      const detail = (event as CustomEvent<OpenSearchDetail>).detail
      openSearch(detail?.query ?? '')
    }

    window.addEventListener(OPEN_SEARCH_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_SEARCH_EVENT, onOpen)
  }, [openSearch])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return

      const metaK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
      const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey

      if (!metaK && !slash) return
      if (open) return
      if (slash && isTypingTarget(event.target)) return

      event.preventDefault()
      openSearch()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, openSearch])

  return (
    <>
      <button
        type="button"
        className="site-header__icon-btn"
        aria-label="Search"
        aria-keyshortcuts="Control+K Meta+K Slash"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => openSearch()}
      >
        <SearchIcon size={24} />
      </button>

      {ready ? (
        <SiteSearchOverlay open={open} onClose={closeSearch} initialQuery={initialQuery} />
      ) : null}
    </>
  )
}
