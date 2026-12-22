'use client'

import type { FormEvent, ReactNode } from 'react'
import { SearchIcon } from '@/components/icons'
import { cn } from '@/lib/cn'
import { openSiteSearch } from '@/lib/site-search'

export type SearchFieldProps = {
  placeholder?: string
  'aria-label'?: string
  /** `plain` = white field; `framed` = thick brand frame (cart/PDP/listing). */
  variant?: 'plain' | 'framed'
  /** Optional eyebrow label inside the framed panel. */
  label?: string
  /** Content below the input inside the frame (e.g. category tabs). */
  children?: ReactNode
  /** Hide from `lg` up (shopping home mobile-only search). */
  hideOnDesktop?: boolean
  className?: string
}

/** Shared airport search field — opens the lazy site-search overlay (no eager search JS). */
export function SearchField({
  placeholder = 'Search for product or brands',
  'aria-label': ariaLabel = 'Search products or brands',
  variant = 'plain',
  label,
  children,
  hideOnDesktop = false,
  className,
}: SearchFieldProps) {
  function activate(query?: string) {
    openSiteSearch(query)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const input = form.elements.namedItem('q')
    const value = input instanceof HTMLInputElement ? input.value : ''
    activate(value)
  }

  const field = (
    <form
      className={cn(
        'search-field',
        variant === 'plain' && 'search-field--plain',
        hideOnDesktop && 'search-field--hide-desktop',
        variant === 'framed' && 'search-field--framed-inner',
        className,
      )}
      role="search"
      onSubmit={onSubmit}
      onFocusCapture={() => activate()}
    >
      <SearchIcon size={24} aria-hidden />
      <input
        type="search"
        name="q"
        placeholder={placeholder}
        aria-label={ariaLabel}
        readOnly
        onClick={() => activate()}
      />
    </form>
  )

  if (variant === 'framed') {
    return (
      <div
        className={cn(
          'search-field-frame w-full rounded-sm bg-brand-700',
          (label || children) && 'search-field-frame--panel',
          hideOnDesktop && 'search-field-frame--hide-desktop',
        )}
      >
        {label ? <p className="search-field-frame__label">{label}</p> : null}
        {field}
        {children}
      </div>
    )
  }

  return field
}
