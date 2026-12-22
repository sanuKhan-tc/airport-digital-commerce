import type { ElementType, HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type TypographyVariant =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'body-lg'
  | 'body-md'
  | 'body-sm'
  | 'body-xs'
  | 'eyebrow'

const VARIANT_CLASSES: Record<TypographyVariant, string> = {
  display: 'fs-display font-bold tracking-tight',
  h1: 'fs-h1 font-bold tracking-tight',
  h2: 'fs-h2 font-semibold',
  h3: 'fs-h3 font-medium',
  h4: 'fs-h4 font-semibold',
  h5: 'fs-h5 font-semibold',
  h6: 'fs-h6 font-semibold',
  'body-lg': 'fs-body-lg font-normal',
  'body-md': 'fs-body-md font-normal',
  'body-sm': 'fs-body-sm font-normal',
  'body-xs': 'fs-body-xs font-normal',
  eyebrow: 'fs-body-xs font-semibold uppercase tracking-widest',
}

const DEFAULT_TAG: Record<TypographyVariant, ElementType> = {
  display: 'h1',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  'body-lg': 'p',
  'body-md': 'p',
  'body-sm': 'p',
  'body-xs': 'p',
  eyebrow: 'p',
}

export type TypographyProps = HTMLAttributes<HTMLElement> & {
  variant?: TypographyVariant
  as?: ElementType
  children: ReactNode
}

export function Typography({
  variant = 'body-md',
  as,
  className,
  children,
  ...rest
}: TypographyProps) {
  const Tag = as ?? DEFAULT_TAG[variant]
  return (
    <Tag className={cn(VARIANT_CLASSES[variant], className)} {...rest}>
      {children}
    </Tag>
  )
}
