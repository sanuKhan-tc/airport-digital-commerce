import Link from 'next/link'
import { useRouter } from 'next/router'
import { AccessibilityIcon, MenuIcon } from '@/components/icons'
import { SearchButton } from '@/components/layout/Search/SearchButton'

type HeaderActionsProps = {
  onMenuClick: () => void
}

/**
 * Utility cluster:
 * Locale toggle (العربية / English) | Search · Accessibility | Menu (<1280px)
 * Cart and account controls are intentionally deferred until backend contracts are approved.
 */
export function HeaderActions({ onMenuClick }: HeaderActionsProps) {
  const router = useRouter()
  const isArabic = router.locale === 'ar'
  const nextLocale = isArabic ? 'en' : 'ar'

  return (
    <div className="site-header__actions">
      <Link
        href={router.asPath || '/'}
        locale={nextLocale}
        className="site-header__lang"
        aria-label={isArabic ? 'Switch language to English' : 'التبديل إلى اللغة العربية'}
      >
        {isArabic ? 'English' : 'العربية'}
      </Link>

      <span className="site-header__actions-sep" aria-hidden />

      <div className="site-header__icon-group">
        <SearchButton />

        <a
          href="#main-content"
          className="site-header__icon-btn"
          aria-label={isArabic ? 'الانتقال إلى المحتوى الرئيسي' : 'Jump to main content'}
        >
          <AccessibilityIcon size={18} />
        </a>
      </div>

      <button
        type="button"
        className="site-header__icon-btn site-header__menu-btn"
        aria-label={isArabic ? 'فتح القائمة' : 'Open menu'}
        onClick={onMenuClick}
      >
        <MenuIcon size={18} />
      </button>
    </div>
  )
}
