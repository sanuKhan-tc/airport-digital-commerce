import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type BadgeProps = {
  children: ReactNode
  tone?: 'accent' | 'brand' | 'neutral'
  className?: string
}

/** Small rounded promo/status pill, e.g. "Save 15%" on quick-link cards. */
export function Badge({ children, tone = 'accent', className }: BadgeProps) {
  const toneClasses = {
    accent: 'bg-accent-400 text-action-700',
    brand: 'bg-brand-100 text-brand-700',
    neutral: 'bg-line-100 text-ink-700',
  }[tone]

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-4 py-1.5 text-[10px] font-medium leading-none text-ink-900',
        toneClasses,
        className,
      )}
    >
      {children}
    </span>
  )
}
