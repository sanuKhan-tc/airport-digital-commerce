'use client'

import type { ButtonHTMLAttributes } from 'react'
import { CloseIcon } from '@/components/icons'
import { cn } from '@/lib/cn'

export type CloseButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Icon pixel size. Default 16. */
  iconSize?: number
  /** Visual weight — `muted` matches modal / toast dismiss. */
  tone?: 'muted' | 'onDark'
}

/**
 * Shared circular dismiss control (modal, mini-cart, toasts).
 * Uses the site `CloseIcon` so the X glyph stays consistent everywhere.
 */
export function CloseButton({
  className,
  iconSize = 16,
  tone = 'muted',
  type = 'button',
  'aria-label': ariaLabel = 'Close',
  ...rest
}: CloseButtonProps) {
  return (
    <button
      type={type}
      aria-label={ariaLabel}
      className={cn('ui-close-btn', tone === 'onDark' && 'ui-close-btn--on-dark', className)}
      {...rest}
    >
      <CloseIcon size={iconSize} className="ui-close-btn__icon" />
    </button>
  )
}
