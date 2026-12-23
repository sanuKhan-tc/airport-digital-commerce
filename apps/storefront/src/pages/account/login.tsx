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
  MockCustomerAccountAdapter,
  type AccountAdapterErrorDetail,
  type AuthPreviewResponse,
} from '@/lib/adapters/account-adapter'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type LoginPreviewPageProps = {
  locale: Locale
}

export const getServerSideProps: GetServerSideProps<LoginPreviewPageProps> = async ({
  locale,
  res,
}) => {
  res.setHeader('Cache-Control', 'private, no-store')
  return {
    props: {
      locale: locale === 'ar' ? 'ar' : 'en',
    },
  }
}

export default function AccountLoginPreviewPage({ locale }: LoginPreviewPageProps) {
  const isArabic = locale === 'ar'
  const [previewResponse, setPreviewResponse] = useState<AuthPreviewResponse | null>(null)
  const [previewError, setPreviewError] = useState<AccountAdapterErrorDetail | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  async function handlePreviewSubmit(event: FormEvent) {
    event.preventDefault()
    setIsLoading(true)
    setPreviewError(null)
    const adapter = new MockCustomerAccountAdapter({ simulatedDelayMs: 50 })
    const result = await adapter.previewAuthAction(locale, 'login')
    setIsLoading(false)
    if (!result.ok) {
      setPreviewError(result.error)
      return
    }
    setPreviewResponse(result.data)
  }

  return (
    <AccountShell
      locale={locale}
      activeSection="login"
      breadcrumbLabel={isArabic ? 'معاينة تسجيل الدخول' : 'Sign In Preview'}
      pageTitle={
        isArabic
          ? 'معاينة تسجيل الدخول — مطار زايد الدولي (AUH)'
          : 'Sign In Preview — Zayed International Airport (AUH)'
      }
      heading={isArabic ? 'معاينة تسجيل الدخول للعملاء' : 'Customer Sign In Preview'}
      subtitle={
        isArabic
          ? 'معاينة تخطيطية لتجربة تسجيل الدخول بدون مصادقة حقيقية أو إدخال كلمات مرور.'
          : 'Synthetic sign-in preview layout with no real authentication, password collection, or session storage.'
      }
    >
      <div className={styles.card} data-testid="account-login-preview">
        <Badge tone="brand">
          {isArabic ? 'معاينة بدون مصادقة حقيقية' : 'No Real Authentication'}
        </Badge>
        <Typography variant="h4" as="h2" className="mt-2 text-ink-900">
          {isArabic ? 'تسجيل الدخول إلى حساب مطار زايد' : 'Sign in to Zayed Airport Account'}
        </Typography>

        <form onSubmit={handlePreviewSubmit} className="mt-5 max-w-lg space-y-4">
          <div>
            <label
              htmlFor="login-preview-id"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
            >
              {isArabic ? 'معرّف المعاينة (معطّل)' : 'Account Identifier (Disabled Preview)'}
            </label>
            <input
              id="login-preview-id"
              type="text"
              disabled
              value="preview-passenger@example.invalid"
              aria-describedby="login-preview-note"
              className="catalog-input cursor-not-allowed opacity-70"
            />
          </div>

          <div id="login-preview-note" className={styles.noticeBox}>
            <p className="font-semibold text-brand-800">
              {isArabic
                ? 'إدخال كلمة المرور معطّل عمداً في FE-010'
                : 'Password entry is intentionally disabled in FE-010'}
            </p>
            <p className="mt-1">
              {isArabic
                ? 'سيتم تفعيل المصادقة فقط بعد اعتماد مزود الهوية وجلسات الخادم في المرحلة 5، وبشكل منفصل عن مصادقة Faust.'
                : 'Live authentication will only be enabled after the Phase 5 identity provider and server session model are approved, strictly separate from Faust editor auth.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isLoading} data-testid="login-preview-submit">
              {isLoading
                ? isArabic
                  ? 'جارٍ المعاينة…'
                  : 'Running preview…'
                : isArabic
                  ? 'معاينة رسالة تسجيل الدخول'
                  : 'Preview sign-in response'}
            </Button>
            <Link
              href="/account/recover"
              className="text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
            >
              {isArabic ? 'معاينة استعادة كلمة المرور' : 'Password recovery preview'}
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
    </AccountShell>
  )
}
