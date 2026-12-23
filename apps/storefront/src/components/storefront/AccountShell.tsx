import type { ReactNode } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Container } from '@/components/ui/Container'
import { Typography } from '@/components/ui/Typography'
import { cn } from '@/lib/cn'
import { DEFAULT_OG_IMAGE } from '@/lib/seo'
import type { Locale } from '../../../../../packages/contracts/src/airport'
import styles from './AccountFoundation.module.scss'

export type AccountSectionId =
  | 'profile'
  | 'history'
  | 'preferences'
  | 'login'
  | 'register'
  | 'recover'

type AccountShellProps = {
  locale: Locale
  activeSection: AccountSectionId
  pageTitle: string
  heading: string
  subtitle: string
  breadcrumbLabel?: string
  isMockData?: boolean
  children: ReactNode
}

export function AccountShell({
  locale,
  activeSection,
  pageTitle,
  heading,
  subtitle,
  breadcrumbLabel,
  isMockData = true,
  children,
}: AccountShellProps) {
  const isArabic = locale === 'ar'

  const accountLinks: { id: AccountSectionId; href: string; label: string }[] = [
    {
      id: 'profile',
      href: '/account',
      label: isArabic ? 'نظرة عامة على الملف الشخصي' : 'Profile Overview',
    },
    {
      id: 'history',
      href: '/account/history',
      label: isArabic ? 'سجل الطلبات والحجوزات' : 'Orders & Bookings',
    },
    {
      id: 'preferences',
      href: '/account/preferences',
      label: isArabic ? 'تفضيلات اللغة' : 'Language Preferences',
    },
  ]

  const authPreviewLinks: { id: AccountSectionId; href: string; label: string }[] = [
    {
      id: 'login',
      href: '/account/login',
      label: isArabic ? 'معاينة تسجيل الدخول' : 'Sign In Preview',
    },
    {
      id: 'register',
      href: '/account/register',
      label: isArabic ? 'معاينة إنشاء الحساب' : 'Register Preview',
    },
    {
      id: 'recover',
      href: '/account/recover',
      label: isArabic ? 'معاينة استعادة كلمة المرور' : 'Password Recovery Preview',
    },
  ]

  const breadcrumbs = breadcrumbLabel
    ? [
        { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
        { label: isArabic ? 'الحساب' : 'Account', href: '/account' },
        { label: breadcrumbLabel },
      ]
    : [
        { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
        { label: isArabic ? 'الحساب' : 'Account' },
      ]

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={subtitle} />
        <meta name="robots" content="noindex, nofollow" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={subtitle} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      </Head>

      <section className={styles.hero}>
        <Container>
          <Breadcrumb tone="onDark" isArabic={isArabic} items={breadcrumbs} />
          <Typography variant="h1" as="h1" className="mt-4 text-white">
            {heading}
          </Typography>
          <p className="mt-2 max-w-2xl fs-body-md text-white/85">{subtitle}</p>
        </Container>
      </section>

      {isMockData ? (
        <div className="zayed-mock-banner" role="note" data-testid="account-synthetic-banner">
          <Container className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {isArabic
                ? 'معاينة أساس حساب العملاء (FE-010) — بدون مصادقة حقيقية أو كلمات مرور أو بيانات مسافرين شخصية أو تخزين في المتصفح.'
                : 'Synthetic customer account foundation (FE-010) — no real authentication, passwords, traveler PII, or browser storage.'}
            </span>
            <span className="font-semibold text-brand-700">
              {isArabic ? 'معاينة تجريبية' : 'Synthetic Preview'}
            </span>
          </Container>
        </div>
      ) : null}

      <section className="bg-surface-band py-8 sm:py-12">
        <Container>
          <div className={styles.layout}>
            <nav
              aria-label={isArabic ? 'أقسام الحساب' : 'Account navigation'}
              className={styles.navPanel}
            >
              <p className={styles.navGroupLabel}>
                {isArabic ? 'مساحة العميل' : 'Customer Area'}
              </p>
              <ul className={styles.navList}>
                {accountLinks.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      aria-current={activeSection === item.id ? 'page' : undefined}
                      className={cn(
                        styles.navLink,
                        activeSection === item.id && styles.navLinkActive,
                      )}
                    >
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className={styles.navDivider} role="separator" />

              <p className={styles.navGroupLabel}>
                {isArabic ? 'معاينات الوصول' : 'Access Previews'}
              </p>
              <ul className={styles.navList}>
                {authPreviewLinks.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      aria-current={activeSection === item.id ? 'page' : undefined}
                      className={cn(
                        styles.navLink,
                        activeSection === item.id && styles.navLinkActive,
                      )}
                    >
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="min-w-0 space-y-5">{children}</div>
          </div>
        </Container>
      </section>
    </>
  )
}
