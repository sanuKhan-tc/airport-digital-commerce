import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type CardOwnProps<T extends ElementType> = {
  as?: T
  children: ReactNode
  className?: string
}

type CardProps<T extends ElementType> = CardOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof CardOwnProps<T>>

export function Card<T extends ElementType = 'div'>({ as, children, className, ...rest }: CardProps<T>) {
  const Tag = (as ?? 'div') as ElementType

  return (
    <Tag
      className={cn(
        'rounded-[16px] bg-white shadow-[0_2px_10px_rgba(16,28,27,0.06)]',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
