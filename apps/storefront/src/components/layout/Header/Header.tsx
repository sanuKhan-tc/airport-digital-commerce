import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { Logo } from '@/components/ui/Logo'
import { MainNav } from './MainNav'
import { HeaderActions } from './HeaderActions'
import { cn } from '@/lib/cn'

const MobileMenu = dynamic(
  () => import('./MobileMenu').then((mod) => ({ default: mod.MobileMenu })),
  { ssr: false },
)

const SCROLL_TOP_AT = 24
const DIRECTION_DELTA = 4

/**
 * Zayed V2 curved header: white elliptical logo plate behind dark brand wordmark,
 * dark teal bar on hero pages, transitioning to solid white on scroll or open menu.
 */
export function Header() {
  const router = useRouter()
  const pathname = router.pathname || '/'
  const isArabic = router.locale === 'ar'
  const [activeCategory, setActiveCategory] = useState<number | null>(null)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isPinned, setIsPinned] = useState(true)
  const lastY = useRef(0)

  const prefersDark = pathname === '/' || pathname === '/shopping'
  const menuOpen = activeCategory !== null || isMobileMenuOpen

  useEffect(() => {
    lastY.current = window.scrollY
    setIsScrolled(window.scrollY > SCROLL_TOP_AT)
    setIsPinned(true)
    setActiveCategory(null)
    setIsMobileMenuOpen(false)
  }, [router.asPath])

  useEffect(() => {
    function onScroll() {
      const y = window.scrollY
      const delta = y - lastY.current

      if (y <= SCROLL_TOP_AT) {
        setIsScrolled(false)
        setIsPinned(true)
        lastY.current = y
        return
      }

      setIsScrolled(true)
      if (Math.abs(delta) < DIRECTION_DELTA) return
      setIsPinned(delta < 0)
      lastY.current = y
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const solid = !prefersDark || isScrolled || menuOpen
  const hidden = !isPinned && !menuOpen

  return (
    <header
      className={cn(
        'site-header',
        solid ? 'site-header--solid' : 'site-header--dark',
        isScrolled && 'site-header--scrolled',
        hidden && 'site-header--hidden',
      )}
    >
      <div className="site-header__curve" aria-hidden>
        <svg width="436" height="100" viewBox="0 0 357 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M-79.999 -48.5C-46.4622 38.612 38.679 100.5 138.421 100.5C238.163 100.5 323.305 38.6121 356.842 -48.5L-79.999 -48.5Z"
            fill="white"
          />
        </svg>
      </div>

      <div className="site-header__inner">
        <Link
          href="/"
          aria-label={isArabic ? 'العودة إلى الصفحة الرئيسية' : 'Go to homepage'}
          className="site-header__logo"
        >
          <Logo variant="dark" />
        </Link>

        <MainNav activeIndex={activeCategory} onActiveIndexChange={setActiveCategory} />

        <HeaderActions onMenuClick={() => setIsMobileMenuOpen(true)} />
      </div>

      <MobileMenu isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />
    </header>
  )
}
