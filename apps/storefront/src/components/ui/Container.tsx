import type { ComponentPropsWithoutRef, ElementType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type ContainerOwnProps<T extends ElementType> = {
  as?: T
  children: ReactNode
  className?: string
}

type ContainerProps<T extends ElementType> = ContainerOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof ContainerOwnProps<T>>

/** Centralized page gutter/max-width so every section lines up identically. */
export function Container<T extends ElementType = 'div'>({
  as,
  children,
  className,
  ...rest
}: ContainerProps<T>) {
  const Tag = (as ?? 'div') as ElementType
  return (
    <Tag
      className={cn(
        'mx-auto w-full max-w-[var(--container-page,80rem)] px-[var(--page-gutter,1rem)]',
        className,
      )}
      {...rest}
    >
      {children}
    </Tag>
  )
}
