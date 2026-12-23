import { useState, type FormEvent } from 'react'
import type { GetServerSideProps } from 'next'
import Link from 'next/link'
import styles from '@/components/storefront/AccountFoundation.module.scss'
import { AccountShell } from '@/components/storefront/AccountShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  createCustomerAccountAdapter,
  DEFAULT_ACCOUNT_TIMEOUT_MS,
  getCustomerAccountAdapter,
  type AccountAdapterErrorDetail,
  type AccountAdapterMode,
  type AuthPreviewResponse,
} from '@/lib/adapters/account-adapter'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type RegisterPreviewPageProps = {
  locale: Locale
  adapterMode: AccountAdapterMode
  isMockData: boolean
  adapterError: AccountAdapterErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<RegisterPreviewPageProps> = async ({
  locale,
  res,
}) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getCustomerAccountAdapter()
  const timeoutMs = Number(process.env.ACCOUNT_TIMEOUT_MS) || DEFAULT_ACCOUNT_TIMEOUT_MS

  if (adapter.mode === 'live') {
    const result = await adapter.previewAuthAction(activeLocale, 'register', { timeoutMs })
    return {
      props: {
        locale: activeLocale,
        adapterMode: adapter.mode,
        isMockData: result.isMockData,
        adapterError: result.ok
          ? {
              code: 'IDENTITY_CONTRACT_NOT_VERIFIED',
              message:
                'Live customer registration requires approved Phase 5 identity and privacy contracts.',
              retryable: false,
            }
          : result.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      adapterMode: adapter.mode,
      isMockData: true,
      adapterError: null,
    },
  }
}

export default function AccountRegisterPreviewPage({
  locale,
  adapterMode,
  isMockData,
  adapterError,
}: RegisterPreviewPageProps) {
  const isArabic = locale === 'ar'
  const [previewResponse, setPreviewResponse] = useState<AuthPreviewResponse | null>(null)
  const [previewError, setPreviewError] = useState<AccountAdapterErrorDetail | null>(adapterError)
  const [isLoading, setIsLoading] = useState(false)

  async function handlePreviewSubmit(event: FormEvent) {
    event.preventDefault()
    setIsLoading(true)
    setPreviewError(null)
    setPreviewResponse(null)
    const adapter = createCustomerAccountAdapter(
      adapterMode,
      adapterMode === 'mock' ? { simulatedDelayMs: 50 } : undefined,
    )
    const result = await adapter.previewAuthAction(locale, 'register')
    setIsLoading(false)
    if (!result.ok) {
      setPreviewError(result.error)
      return
    }
    setPreviewResponse(result.data)
  }

  const isLiveBlocked = adapterMode === 'live' || Boolean(adapterError)

  return (
    <AccountShell
      locale={locale}
      activeSection="register"
      isMockData={isMockData}
      breadcrumbLabel={isArabic ? 'معاينة إنشاء الحساب' : 'Register Preview'}
      pageTitle={
        isArabic
          ? 'معاينة إنشاء حساب عميل — مطار زايد الدولي (AUH)'
          : 'Registration Preview — Zayed International Airport (AUH)'
      }
      heading={isArabic ? 'معاينة إنشاء حساب جديد' : 'Customer Registration Preview'}
      subtitle={
        isArabic
          ? 'معاينة لمسار إنشاء الحساب بدون جمع كلمات مرور أو جوازات سفر أو بيانات مسافرين شخصية.'
          : 'Synthetic registration preview — no account creation, passwords, passport numbers, or traveler PII collected.'
      }
    >
      {isLiveBlocked ? (
        <div data-testid="account-live-fail-closed">
          <StatePanel
            variant="error"
            title={
              isArabic
                ? 'إنشاء حساب العملاء الحي بانتظار اعتماد عقد الهوية'
                : 'Live customer registration pending Phase 5 identity approval'
            }
            description={
              previewError?.message ??
              (isArabic
                ? 'إنشاء الحساب الحي معطّل حتى اعتماد مزود الهوية وسياسة الخصوصية.'
                : 'Live customer registration is disabled until the Phase 5 identity provider contract is approved.')
            }
          />
        </div>
      ) : (
        <div className={styles.card} data-testid="account-register-preview">
          <Badge tone="brand">
            {isArabic ? 'معاينة تجريبية فقط' : 'Synthetic Preview Only'}
          </Badge>
          <Typography variant="h4" as="h2" className="mt-2 text-ink-900">
            {isArabic ? 'إنشاء حساب عميل في مطار زايد' : 'Create a Zayed Airport Customer Account'}
          </Typography>

          <form onSubmit={handlePreviewSubmit} className="mt-5 max-w-lg space-y-4">
            <div>
              <label
                htmlFor="register-preview-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
              >
                {isArabic ? 'الاسم المعروض (معاينة معطلة)' : 'Display Name (Disabled Preview)'}
              </label>
              <input
                id="register-preview-name"
                type="text"
                disabled
                value={isArabic ? 'مسافر تجريبي' : 'Preview Passenger'}
                className="catalog-input cursor-not-allowed opacity-70"
              />
            </div>

            <div className={styles.noticeBox}>
              <p className="font-semibold text-brand-800">
                {isArabic
                  ? 'حماية الخصوصية وتقليل البيانات'
                  : 'Privacy & Data Minimization Boundary'}
              </p>
              <p className="mt-1">
                {isArabic
                  ? 'لا يجمع هذا النموذج كلمات مرور أو أرقام هواتف أو عناوين أو بيانات جوازات سفر. يتطلب التسجيل الحي اعتماد سياسات الهوية والاحتفاظ بالبيانات.'
                  : 'This preview does not collect passwords, phone numbers, addresses, or passport details. Live registration requires approved identity and retention policies.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={isLoading} data-testid="register-preview-submit">
                {isLoading
                  ? isArabic
                    ? 'جارٍ المعاينة…'
                    : 'Running preview…'
                  : isArabic
                    ? 'معاينة رسالة التسجيل'
                    : 'Preview registration response'}
              </Button>
              <Link
                href="/account/login"
                className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
              >
                {isArabic ? 'العودة إلى معاينة تسجيل الدخول' : 'Go to sign-in preview'}
              </Link>
            </div>
          </form>

          {previewError ? (
            <div className="mt-5">
              <StatePanel
                variant="error"
                title={isArabic ? 'تعذر تشغيل المعاينة' : 'Preview unavailable'}
                description={previewError.message}
              />
            </div>
          ) : null}

          {previewResponse ? (
            <div
              role="status"
              data-testid="auth-preview-feedback"
              className={`${styles.previewResponse} mt-5`}
            >
              <p className="font-semibold text-brand-800">{previewResponse.title}</p>
              <p className="mt-1 text-sm text-ink-700">{previewResponse.message}</p>
              <p className="mt-2 text-xs text-ink-500">{previewResponse.securityNote}</p>
            </div>
          ) : null}
        </div>
      )}
    </AccountShell>
  )
}
