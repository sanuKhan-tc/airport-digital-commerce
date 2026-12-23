import type { GetServerSideProps } from 'next'
import Link from 'next/link'
import styles from '@/components/storefront/AccountFoundation.module.scss'
import { AccountShell } from '@/components/storefront/AccountShell'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_ACCOUNT_TIMEOUT_MS,
  getCustomerAccountAdapter,
  type AccountAdapterErrorDetail,
  type LanguagePreferencesView,
} from '@/lib/adapters/account-adapter'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type AccountPreferencesPageProps = {
  locale: Locale
  preferences: LanguagePreferencesView | null
  adapterError: AccountAdapterErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<AccountPreferencesPageProps> = async ({
  locale,
  res,
}) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getCustomerAccountAdapter()
  const timeoutMs = Number(process.env.ACCOUNT_TIMEOUT_MS) || DEFAULT_ACCOUNT_TIMEOUT_MS

  const result = await adapter.getLanguagePreferences(activeLocale, { timeoutMs })
  if (!result.ok) {
    return {
      props: {
        locale: activeLocale,
        preferences: null,
        adapterError: result.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      preferences: result.data,
      adapterError: null,
    },
  }
}

export default function AccountPreferencesPage({
  locale,
  preferences,
  adapterError,
}: AccountPreferencesPageProps) {
  const isArabic = locale === 'ar'

  return (
    <AccountShell
      locale={locale}
      activeSection="preferences"
      isMockData={!adapterError}
      breadcrumbLabel={isArabic ? 'تفضيلات اللغة' : 'Language Preferences'}
      pageTitle={
        isArabic
          ? 'تفضيلات اللغة — مطار زايد الدولي (AUH)'
          : 'Language Preferences — Zayed International Airport (AUH)'
      }
      heading={isArabic ? 'تفضيلات اللغة والاتجاه' : 'Language & Direction Preferences'}
      subtitle={
        isArabic
          ? 'اختر لغة عرض المتجر بين الإنجليزية (LTR) والعربية (RTL) بدون استخدام تخزين المتصفح.'
          : 'Switch storefront language between English (LTR) and Arabic (RTL) without browser storage.'
      }
    >
      {adapterError || !preferences ? (
        <StatePanel
          variant="error"
          title={
            isArabic ? 'تعذر تحميل تفضيلات اللغة' : 'Language preferences unavailable'
          }
          description={adapterError?.message}
        />
      ) : (
        <div className={styles.card} data-testid="account-language-preferences">
          <Typography variant="h4" as="h2" className="text-ink-900">
            {isArabic ? 'لغة الواجهة النشطة' : 'Active Storefront Language'}
          </Typography>
          <p className="mt-1 text-sm text-ink-700">
            {isArabic
              ? `اللغة الحالية: ${preferences.activeLocale.toUpperCase()} (${preferences.activeDirection.toUpperCase()}) · العملة المدعومة: ${preferences.currency}`
              : `Current locale: ${preferences.activeLocale.toUpperCase()} (${preferences.activeDirection.toUpperCase()}) · Airport currency: ${preferences.currency}`}
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {preferences.options.map((opt) => {
              const isActive = opt.locale === preferences.activeLocale
              return (
                <div
                  key={opt.locale}
                  data-testid={`lang-option-${opt.locale}`}
                  className={cn(styles.langOption, isActive && styles.langOptionActive)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-base font-bold text-ink-900">{opt.nativeLabel}</strong>
                    <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                      {opt.direction.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-ink-500">{opt.label}</p>
                  <p className="text-sm text-ink-700">{opt.description}</p>
                  <div className="mt-auto pt-2">
                    {isActive ? (
                      <span
                        aria-current="true"
                        className="inline-flex items-center rounded-md bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white"
                      >
                        {isArabic ? 'اللغة النشطة حالياً' : 'Currently active'}
                      </span>
                    ) : (
                      <Link
                        href="/account/preferences"
                        locale={opt.locale}
                        data-testid={`switch-locale-${opt.locale}`}
                        className="inline-flex items-center rounded-md bg-action-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-action-600"
                      >
                        {opt.locale === 'ar'
                          ? 'التبديل إلى العربية (RTL)'
                          : 'Switch to English (LTR)'}
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className={cn(styles.noticeBox, 'mt-5')}>
            <p>{preferences.persistenceNotice}</p>
          </div>
        </div>
      )}
    </AccountShell>
  )
}
