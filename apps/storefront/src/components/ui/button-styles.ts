import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'soft'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-action-600 !text-white hover:bg-action-700 focus-visible:outline-action-600',
  secondary: 'bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-brand-700',
  outline: 'border border-line-200 bg-surface text-ink-900 hover:border-brand-500 hover:text-brand-700',
  ghost: 'bg-transparent text-ink-900 hover:bg-brand-50',
  soft: 'bg-action-50 text-action-600 hover:bg-action-100 focus-visible:outline-action-600',
}

const sizeClasses: Record<ButtonSize, string> = {
  xs: 'min-h-8 py-1 px-3.5 text-xs gap-1.5',
  sm: 'min-h-9 py-1.5 px-4 fs-cta-link gap-1.5',
  md: 'min-h-11 py-2 px-6 fs-cta gap-2',
  lg: 'min-h-11 py-2 px-7 fs-cta gap-2',
}

export function buttonClasses(variant: ButtonVariant, size: ButtonSize, fullWidth?: boolean, className?: string) {
  return cn(
    'inline-flex max-w-full items-center justify-center cursor-pointer rounded-full font-semibold transition-colors duration-150',
    'disabled:cursor-not-allowed disabled:opacity-50',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className,
  )
}
