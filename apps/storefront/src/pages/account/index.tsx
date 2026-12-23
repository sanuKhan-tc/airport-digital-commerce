import type { GetServerSideProps } from 'next'
import { ArrowRightIcon } from '@/components/icons'
import styles from '@/components/storefront/AccountFoundation.module.scss'
import { AccountShell } from '@/components/storefront/AccountShell'
import { Badge } from '@/components/ui/Badge'
import { LinkButton } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_ACCOUNT_TIMEOUT_MS,
  getCustomerAccountAdapter,
  type AccountAdapterErrorDetail,
  type AccountProfileOverview,
} from '@/lib/adapters/account-adapter'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type AccountProfilePageProps = {
  locale: Locale
  profile: AccountProfileOverview | null
  adapterError: AccountAdapterErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<AccountProfilePageProps> = async ({
  locale,
  res,
}) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getCustomerAccountAdapter()
  const timeoutMs = Number(process.env.ACCOUNT_TIMEOUT_MS) || DEFAULT_ACCOUNT_TIMEOUT_MS

  const result = await adapter.getProfileOverview(activeLocale, { timeoutMs })
  if (!result.ok) {
    return {
      props: {
        locale: activeLocale,
        profile: null,
        adapterError: result.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      profile: result.data,
      adapterError: null,
    },
  }
}

export default function AccountProfilePage({
  locale,
  profile,
  adapterError,
}: AccountProfilePageProps) {
  const isArabic = locale === 'ar'

  return (
    <AccountShell
      locale={locale}
      activeSection="profile"
      isMockData={!adapterError}
      pageTitle={
        isArabic
          ? 'ملف العميل — مطار زايد الدولي (AUH)'
          : 'Customer Account Overview — Zayed International Airport (AUH)'
      }
      heading={isArabic ? 'نظرة عامة على حساب العميل' : 'Customer Account Overview'}
      subtitle={
        isArabic
          ? 'معاينة أساس حساب العميل المخصص لمطار زايد الدولي بدون مصادقة حقيقية أو بيانات شخصية حساسة.'
          : 'Airport-scoped customer account foundation preview with no real authentication or traveler PII.'
      }
    >
      {adapterError || !profile ? (
        <StatePanel
          variant="error"
          title={
            adapterError?.code === 'IDENTITY_CONTRACT_NOT_VERIFIED'
              ? isArabic
                ? 'تكامل هوية العملاء بانتظار الاعتماد'
                : 'Live customer identity pending Phase 5 contract'
              : isArabic
                ? 'تعذر تحميل نظرة الحساب'
                : 'Account overview temporarily unavailable'
          }
          description={adapterError?.message}
        />
      ) : (
        <>
          <div className={styles.card} data-testid="account-profile-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge tone="brand">
                  {isArabic ? 'مرجع معاينة افتراضي' : 'Synthetic Preview Profile'}
                </Badge>
                <Typography variant="h3" as="h2" className="mt-2 text-ink-900">
                  {profile.displayLabel}
                </Typography>
                <p className="mt-1 text-xs font-medium text-ink-500">
                  {isArabic ? 'المرجع:' : 'Reference:'} {profile.accountRef}
                </p>
              </div>
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                {profile.airportName}
              </span>
            </div>

            <div className={styles.statGrid}>
              <div className={styles.statTile}>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {isArabic ? 'اللغة والعملة' : 'Locale & Currency'}
                </p>
                <p className="mt-1.5 text-lg font-bold text-ink-900">
                  {profile.preferredLocale.toUpperCase()} · {profile.preferredCurrency}
                </p>
              </div>
              <div className={styles.statTile}>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {isArabic ? 'طلبات معاينة' : 'Preview Orders'}
                </p>
                <p className="mt-1.5 text-lg font-bold text-ink-900">{profile.recentOrderCount}</p>
              </div>
              <div className={styles.statTile}>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {isArabic ? 'حجوزات معاينة' : 'Preview Bookings'}
                </p>
                <p className="mt-1.5 text-lg font-bold text-ink-900">
                  {profile.recentBookingCount}
                </p>
              </div>
            </div>

            <div className={cn(styles.noticeBox, 'mt-5 space-y-1.5')}>
              <p className="font-semibold text-brand-800">{profile.sessionNotice}</p>
              <p>{profile.privacyNotice}</p>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <LinkButton
                href="/account/history"
                icon={<ArrowRightIcon size={15} className={cn(isArabic && 'rotate-180')} />}
              >
                {isArabic ? 'عرض سجل الطلبات والحجوزات' : 'View Orders & Bookings'}
              </LinkButton>
              <LinkButton href="/account/preferences" variant="outline">
                {isArabic ? 'إدارة تفضيلات اللغة' : 'Manage Language Preferences'}
              </LinkButton>
            </div>
          </div>

          <div className={styles.card}>
            <Typography variant="h5" as="h3" className="text-ink-900">
              {isArabic ? 'قدرات المرحلة 5 المخططة' : 'Planned Phase 5 Account Capabilities'}
            </Typography>
            <ul className="mt-3 list-disc space-y-2 ps-5 text-sm text-ink-700">
              {profile.plannedCapabilities.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </AccountShell>
  )
}
