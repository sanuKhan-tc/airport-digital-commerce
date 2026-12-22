import { useId, useState, type ReactNode } from 'react'
import { ChevronDownIcon } from '@/components/icons'
import { cn } from '@/lib/cn'

export type AccordionProps = {
  title: string
  icon?: ReactNode
  variant?: 'default' | 'flush'
  motion?: 'default' | 'soft'
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  children: ReactNode
}

export function Accordion({
  title,
  icon,
  variant = 'default',
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  className,
  children,
}: AccordionProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen)
  const panelId = useId()
  const isOpen = controlledOpen ?? uncontrolledOpen

  function toggle() {
    const next = !isOpen
    if (controlledOpen === undefined) setUncontrolledOpen(next)
    onOpenChange?.(next)
  }

  return (
    <div
      className={cn(
        variant === 'default' && 'rounded-lg border border-line-200 bg-surface',
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={toggle}
        className="flex w-full items-center justify-between gap-3 py-3 text-start font-semibold text-ink-900"
      >
        <span className="inline-flex items-center gap-3">
          {icon ? <span className="shrink-0 text-brand-700">{icon}</span> : null}
          <span>{title}</span>
        </span>
        <ChevronDownIcon
          size={16}
          className={cn('shrink-0 text-ink-500 transition-transform duration-200', isOpen && 'rotate-180')}
          aria-hidden
        />
      </button>

      <div id={panelId} hidden={!isOpen} className="pb-3">
        {children}
      </div>
    </div>
  )
}
