import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

type StatePanelProps = {
  variant: 'loading' | 'empty' | 'error'
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function StatePanel({
  variant,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: StatePanelProps) {
  const isError = variant === 'error'
  const isLoading = variant === 'loading'

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-line-200 bg-surface px-6 py-10 text-center',
        className,
      )}
    >
      {isLoading ? (
        <span
          aria-hidden
          className="mb-3 h-7 w-7 animate-spin rounded-full border-2 border-brand-100 border-t-brand-700"
        />
      ) : null}
      <p className="fs-h6 font-semibold text-ink-900">{title}</p>
      {description ? <p className="mt-1.5 max-w-md text-sm text-ink-500">{description}</p> : null}
      {actionLabel && onAction ? (
        <Button type="button" variant="outline" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}
