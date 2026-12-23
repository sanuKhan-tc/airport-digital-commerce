import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Container } from '@/components/ui/Container'
import { Typography } from '@/components/ui/Typography'
import { CheckoutPreview } from '@/components/storefront/CheckoutPreview'
import styles from '@/components/storefront/CheckoutPreview.module.scss'
import {
  DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS,
  getCheckoutPreviewAdapter,
  type CheckoutPreviewErrorDetail,
} from '@/lib/adapters/checkout-preview-adapter'
import type { MixedCartSnapshot } from '@/lib/adapters/mixed-cart-adapter'
import { DEFAULT_OG_IMAGE } from '@/lib/seo'
import type { Locale } from '../../../../packages/contracts/src/airport'

type CheckoutPreviewPageProps = {
  locale: Locale
  isMockData: boolean
  initialCart: MixedCartSnapshot | null
  initialError: CheckoutPreviewErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<CheckoutPreviewPageProps> = async ({
  locale,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getCheckoutPreviewAdapter()
  const timeoutMs =
    Number(process.env.CHECKOUT_PREVIEW_TIMEOUT_MS) || DEFAULT_CHECKOUT_PREVIEW_TIMEOUT_MS

  const result = await adapter.loadInitialReview(activeLocale, { timeoutMs })
  res.setHeader('Cache-Control', 'private, no-store')

  if (!result.ok) {
    return {
      props: {
        locale: activeLocale,
        isMockData: result.isMockData,
        initialCart: null,
        initialError: result.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      isMockData: result.isMockData,
      initialCart: result.data,
      initialError: null,
    },
  }
}

export default function CheckoutPreviewPage({
  locale,
  isMockData,
  initialCart,
  initialError,
}: CheckoutPreviewPageProps) {
  const isArabic = locale === 'ar'
  const pageTitle = isArabic
    ? 'معاينة إتمام الطلب | مطار زايد الدولي'
    : 'Checkout Preview | Zayed International Airport'
  const pageDescription = isArabic
    ? 'معاينة تجريبية لمراجعة الطلب وخطوات الاستلام وشاشة التأكيد بدون دفع أو حجوزات فعلية.'
    : 'Synthetic checkout preview with order review, expired hold recovery, validation, and mock confirmation — no real payments or bookings.'

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="robots" content="noindex, nofollow" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      </Head>

      <section className={styles.hero}>
        <Container>
          <Breadcrumb
            tone="onDark"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'معاينة السلة' : 'Mixed Cart', href: '/cart' },
              { label: isArabic ? 'معاينة إتمام الطلب' : 'Checkout Preview' },
            ]}
          />
          <Typography variant="h2" as="h1" className="mt-4 text-white">
            {isArabic ? 'معاينة إتمام الطلب (تجريبي)' : 'Checkout Preview (Mock)'}
          </Typography>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
            {isArabic
              ? 'مراجعة تجريبية في ذاكرة الصفحة لخطوات إتمام الطلب واستعادة الحجوزات المنتهية — بدون أي دفع أو بيانات شخصية أو حجوزات فعلية.'
              : 'In-memory synthetic preview of order review, expired-hold recovery, and mock confirmation — no real payments, credentials, passport data, or bookings.'}
          </p>
        </Container>
      </section>

      <section className="bg-surface-band py-8 sm:py-10">
        <Container>
          <CheckoutPreview
            locale={locale}
            initialCart={initialCart}
            initialError={initialError}
            isMockData={isMockData}
          />
        </Container>
      </section>
    </>
  )
}
