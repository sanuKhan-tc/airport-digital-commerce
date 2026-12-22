import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { CloseIcon, CarIcon, CoffeeCupIcon, MapPinIcon, PlaneIcon } from '@/components/icons'
import { Accordion } from '@/components/ui/Accordion'
import { Logo } from '@/components/ui/Logo'
import { useNavigation } from '@/components/providers/NavigationProvider'
import { useFocusTrap } from '@/lib/useFocusTrap'
import type { ComponentType } from 'react'
import type { IconProps } from '@/components/icons'
import { cn } from '@/lib/cn'

const NAV_ICONS: Record<string, ComponentType<IconProps>> = {
  'Flight & Check-in': PlaneIcon,
  'Parking & Transport': CarIcon,
  'Shop, Dine & Experience': CoffeeCupIcon,
  'Plan & Prepare': MapPinIcon,
}

type MobileMenuProps = {
  isOpen: boolean
  onClose: () => void
}

const EXIT_MS = 420

export function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const { navigation } = useNavigation()
  const router = useRouter()
  const isArabic = router.locale === 'ar'
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const [openCategory, setOpenCategory] = useState<number | null>(null)
  const [mounted, setMounted] = useState(false)
  const [present, setPresent] = useState(false)
  const [visible, setVisible] = useState(false)
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (isOpen) {
      setPresent(true)
      setSettled(false)
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true))
      })
      return () => cancelAnimationFrame(frame)
    }

    setVisible(false)
    setSettled(false)
    const timer = window.setTimeout(() => setPresent(false), EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [isOpen])

  useFocusTrap(mounted && present, dialogRef, closeButtonRef)

  useEffect(() => {
    if (!present) return

    const html = document.documentElement
    const previousHtmlOverflow = html.style.overflow
    const previousBodyOverflow = document.body.style.overflow
    html.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      html.style.overflow = previousHtmlOverflow
      document.body.style.overflow = previousBodyOverflow
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [present, onClose])

  useEffect(() => {
    if (!isOpen) setOpenCategory(null)
  }, [isOpen])

  if (!mounted || !present) return null

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      className={cn('mobile-menu', visible && 'is-open')}
      role="dialog"
      aria-modal="true"
      aria-label={isArabic ? 'القائمة' : 'Menu'}
    >
      <button
        type="button"
        aria-label={isArabic ? 'إغلاق القائمة' : 'Close menu overlay'}
        onClick={onClose}
        className="mobile-menu__backdrop"
        tabIndex={-1}
      />

      <div
        className={cn('mobile-menu__shell', settled && 'is-settled')}
        onTransitionEnd={(event) => {
          if (event.target !== event.currentTarget) return
          if (event.propertyName !== 'transform') return
          if (visible) setSettled(true)
        }}
      >
        <div className="mobile-menu__panel">
          <div className="mobile-menu__chrome">
            <div className="mobile-menu__logo">
              <Link
                href="/"
                aria-label={isArabic ? 'العودة إلى الصفحة الرئيسية' : 'Go to homepage'}
                onClick={onClose}
              >
                <Logo variant="dark" />
              </Link>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label={isArabic ? 'إغلاق القائمة' : 'Close menu'}
              onClick={onClose}
              className="mobile-menu__close"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          <div className="mobile-menu__scroll">
            <div className="mb-4 flex items-center justify-between border-b border-line-200 pb-3">
              <span className="fs-body-xs font-medium text-ink-500">
                {isArabic ? 'اللغة' : 'Language'}
              </span>
              <Link
                href={router.asPath || '/'}
                locale={isArabic ? 'en' : 'ar'}
                onClick={onClose}
                className="rounded-full border border-brand-700 px-3 py-1 text-xs font-semibold text-brand-700"
              >
                {isArabic ? 'English' : 'العربية'}
              </Link>
            </div>

            <nav aria-label={isArabic ? 'التنقل الرئيسي' : 'Primary'} className="mobile-menu__nav">
              {navigation.map((category, index) => {
                const categoryOpen = openCategory === index
                const Icon = NAV_ICONS[category.label]
                return (
                  <div
                    key={category.label}
                    className={cn('mobile-menu__item', categoryOpen && 'is-expanded')}
                    style={{ '--i': index } as CSSProperties}
                  >
                    <Accordion
                      title={category.label}
                      icon={Icon ? <Icon size={22} aria-hidden /> : undefined}
                      variant="flush"
                      motion="soft"
                      open={categoryOpen}
                      onOpenChange={(next) => setOpenCategory(next ? index : null)}
                      className="mobile-menu__accordion"
                    >
                      <ul className="mobile-menu__links">
                        {category.items.map((item) => (
                          <li key={item.href + item.label}>
                            {item.available ? (
                              <Link
                                href={item.href}
                                onClick={onClose}
                                className="mobile-menu__link"
                              >
                                {item.label}
                              </Link>
                            ) : (
                              <span
                                aria-disabled="true"
                                className="mobile-menu__link cursor-not-allowed opacity-55"
                              >
                                {item.label}{' '}
                                <span className="text-xs font-normal text-ink-500">
                                  ({isArabic ? 'قريباً' : 'Soon'})
                                </span>
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </Accordion>
                  </div>
                )
              })}
            </nav>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
