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

type RecoverPreviewPageProps = {
  locale: Locale
  adapterMode: AccountAdapterMode
  isMockData: boolean
  adapterError: AccountAdapterErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<RecoverPreviewPageProps> = async ({
  locale,
  res,
}) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getCustomerAccountAdapter()
  const timeoutMs = Number(process.env.ACCOUNT_TIMEOUT_MS) || DEFAULT_ACCOUNT_TIMEOUT_MS

  if (adapter.mode === 'live') {
    const result = await adapter.previewAuthAction(activeLocale, 'recover', { timeoutMs })
    return {
      props: {
        locale: activeLocale,
        adapterMode: adapter.mode,
        isMockData: result.isMockData,
        adapterError: result.ok
          ? {
              code: 'IDENTITY_CONTRACT_NOT_VERIFIED',
              message:
                'Live password recovery requires approved Phase 5 identity provider and rate-limiting contracts.',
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

export default function AccountRecoverPreviewPage({
  locale,
  adapterMode,
  isMockData,
  adapterError,
}: RecoverPreviewPageProps) {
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
    const result = await adapter.previewAuthAction(locale, 'recover')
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
      activeSection="recover"
      isMockData={isMockData}
      breadcrumbLabel={isArabic ? 'معاينة استعادة كلمة المرور' : 'Password Recovery Preview'}
      pageTitle={
        isArabic
          ? 'معاينة استعادة كلمة المرور — مطار زايد الدولي (AUH)'
          : 'Password Recovery Preview — Zayed International Airport (AUH)'
      }
      heading={isArabic ? 'معاينة استعادة كلمة المرور' : 'Password Recovery Preview'}
      subtitle={
        isArabic
          ? 'معاينة آمنة لمسار استعادة الحساب دون إرسال رسائل فعلية أو كشف وجود الحسابات.'
          : 'Safe synthetic account recovery preview — sends no emails and never exposes account existence.'
      }
    >
      {isLiveBlocked ? (
        <div data-testid="account-live-fail-closed">
          <StatePanel
            variant="error"
            title={
              isArabic
                ? 'استعادة كلمة المرور الحية بانتظار اعتماد عقد الهوية'
                : 'Live password recovery pending Phase 5 identity approval'
            }
            description={
              previewError?.message ??
              (isArabic
                ? 'استعادة كلمة المرور الحية معطّلة حتى اعتماد مزود الهوية وحدود المعدل.'
                : 'Live password recovery is disabled until the Phase 5 identity provider contract is approved.')
            }
          />
        </div>
      ) : (
        <div className={styles.card} data-testid="account-recover-preview">
          <Badge tone="brand">
            {isArabic ? 'معاينة آمنة بدون إرسال' : 'Safe Non-Submitting Preview'}
          </Badge>
          <Typography variant="h4" as="h2" className="mt-2 text-ink-900">
            {isArabic ? 'طلب استعادة الوصول إلى الحساب' : 'Request Account Access Recovery'}
          </Typography>

          <form onSubmit={handlePreviewSubmit} className="mt-5 max-w-lg space-y-4">
            <div>
              <label
                htmlFor="recover-preview-id"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
              >
                {isArabic ? 'معرّف المعاينة (معطّل)' : 'Recovery Identifier (Disabled Preview)'}
              </label>
              <input
                id="recover-preview-id"
                type="text"
                disabled
                value="preview-passenger@example.invalid"
                className="catalog-input cursor-not-allowed opacity-70"
              />
            </div>

            <div className={styles.noticeBox}>
              <p className="font-semibold text-brand-800">
                {isArabic ? 'سلوك الاستعادة الآمن في الإنتاج' : 'Production Recovery Security'}
              </p>
              <p className="mt-1">
                {isArabic
                  ? 'تتطلب عمليات استعادة الحساب رموزاً لمرة واحدة وحدود معدل على الخادم وعدم الكشف عن وجود البريد الإلكتروني.'
                  : 'Production recovery requires server-side rate limits, short-lived single-use tokens, and non-enumerating responses.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={isLoading} data-testid="recover-preview-submit">
                {isLoading
                  ? isArabic
                    ? 'جارٍ المعاينة…'
                    : 'Running preview…'
                  : isArabic
                    ? 'معاينة رسالة الاستعادة'
                    : 'Preview recovery response'}
              </Button>
              <Link
                href="/account/login"
                className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
              >
                {isArabic ? 'العودة إلى معاينة تسجيل الدخول' : 'Back to sign-in preview'}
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
