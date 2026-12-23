import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Container } from '@/components/ui/Container'
import { Typography } from '@/components/ui/Typography'
import { MixedCartPreview } from '@/components/storefront/MixedCartPreview'
import styles from '@/components/storefront/MixedCartPreview.module.scss'
import {
  DEFAULT_MIXED_CART_TIMEOUT_MS,
  getMixedCartPreviewAdapter,
  type MixedCartErrorDetail,
  type MixedCartSnapshot,
} from '@/lib/adapters/mixed-cart-adapter'
import { DEFAULT_OG_IMAGE } from '@/lib/seo'
import type { Locale } from '../../../../packages/contracts/src/airport'

type MixedCartPageProps = {
  locale: Locale
  isMockData: boolean
  initialCart: MixedCartSnapshot | null
  initialError: MixedCartErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<MixedCartPageProps> = async ({
  locale,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getMixedCartPreviewAdapter()
  const timeoutMs = Number(process.env.MIXED_CART_TIMEOUT_MS) || DEFAULT_MIXED_CART_TIMEOUT_MS

  const result = await adapter.loadPreviewCart(activeLocale, 'AUH', { timeoutMs })
  // Cart pages are always private/non-cacheable and mock preview stays noindex, nofollow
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

export default function MixedCartPage({
  locale,
  isMockData,
  initialCart,
  initialError,
}: MixedCartPageProps) {
  const isArabic = locale === 'ar'
  const pageTitle = isArabic
    ? 'معاينة السلة المختلطة | مطار زايد الدولي'
    : 'Mixed Cart Preview | Zayed International Airport'
  const pageDescription = isArabic
    ? 'معاينة تجريبية في ذاكرة الصفحة لسلة مطار واحدة تضم منتجات السوق الحرة وحافلة المطار والصالات بدون حجز أو دفع فعلي.'
    : 'In-memory synthetic preview of a single-airport mixed cart combining duty-free products, Airport Express shuttle, and lounge selections without real checkout or payments.'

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
              { label: isArabic ? 'معاينة السلة المختلطة' : 'Mixed Cart Preview' },
            ]}
          />
          <Typography variant="h2" as="h1" className="mt-4 text-white">
            {isArabic ? 'معاينة السلة المختلطة (تجريبي)' : 'Mixed Cart Preview (Mock)'}
          </Typography>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
            {isArabic
              ? 'سلة واحدة لكل مطار تجمع منتجات السوق الحرة وحافلة المطار والصالات في معاينة مؤقتة بذاكرة الصفحة فقط — بدون دفع أو حجوزات فعلية.'
              : 'One airport cart combining duty-free retail, Airport Express shuttle, and lounge items in a page-memory preview — no real checkout, holds, or payments.'}
          </p>
        </Container>
      </section>

      <section className="bg-surface-band py-8 sm:py-10">
        <Container>
          <MixedCartPreview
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
