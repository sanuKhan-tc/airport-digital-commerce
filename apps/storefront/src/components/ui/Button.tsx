import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import Link from 'next/link'
import type { LinkProps } from 'next/link'
import { buttonClasses } from './button-styles'
import type { ButtonSize, ButtonVariant } from './button-styles'

type SharedProps = {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  fullWidth?: boolean
  children?: ReactNode
}

function ButtonContent({ icon, iconPosition = 'end', children }: SharedProps) {
  return (
    <>
      {icon && iconPosition === 'start' && <span className="shrink-0">{icon}</span>}
      {children && <span>{children}</span>}
      {icon && iconPosition === 'end' && <span className="shrink-0">{icon}</span>}
    </>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & SharedProps

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'end',
  fullWidth,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button className={buttonClasses(variant, size, fullWidth, className)} {...rest}>
      <ButtonContent icon={icon} iconPosition={iconPosition}>
        {children}
      </ButtonContent>
    </button>
  )
}

type LinkButtonProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> &
  LinkProps &
  SharedProps

/** Same visual styling as `Button`, but renders a Next.js `<Link>` for navigation CTAs. */
export function LinkButton({
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'end',
  fullWidth,
  className,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link className={buttonClasses(variant, size, fullWidth, className)} {...rest}>
      <ButtonContent icon={icon} iconPosition={iconPosition}>
        {children}
      </ButtonContent>
    </Link>
  )
}
