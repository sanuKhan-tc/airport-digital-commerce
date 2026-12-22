import { useState } from 'react'
import type { GetStaticPaths, GetStaticProps } from 'next'
import Head from 'next/head'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, DirhamIcon } from '@/components/icons'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import { ProductCard } from '@/components/storefront/ProductCard'
import {
  getAllProductSlugs,
  getProductBySlug,
  getRelatedProducts,
  getStockLabel,
  type CatalogProduct,
} from '@/lib/adapters/catalog-adapter'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../../packages/contracts/src/airport'

type ProductDetailPageProps = {
  locale: Locale
  isMockData: boolean
  product: CatalogProduct | null
  relatedProducts: CatalogProduct[]
}

export const getStaticPaths: GetStaticPaths = async ({ locales = ['en', 'ar'] }) => {
  const slugs = getAllProductSlugs()
  const paths = locales.flatMap((locale) =>
    slugs.map((slug) => ({
      params: { slug },
      locale,
    })),
  )
  return {
    paths,
    fallback: 'blocking',
  }
}

export const getStaticProps: GetStaticProps<ProductDetailPageProps> = async ({ params, locale }) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const slug = typeof params?.slug === 'string' ? params.slug : ''
  const product = getProductBySlug(activeLocale, slug)
  if (!product) {
    return {
      notFound: true,
      revalidate: 60,
    }
  }
  const relatedProducts = getRelatedProducts(activeLocale, product, 3)

  return {
    props: {
      locale: activeLocale,
      isMockData: true,
      product,
      relatedProducts,
    },
    revalidate: 300,
  }
}

function discountPercent(price: number, previousPrice: number) {
  return Math.round(((previousPrice - price) / previousPrice) * 100)
}

export default function ProductDetailPage({
  locale,
  isMockData,
  product,
  relatedProducts,
}: ProductDetailPageProps) {
  const isArabic = locale === 'ar'
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const isIndexable = !isMockData && Boolean(SITE_URL)

  if (!product) {
    const unavailableTitle = isArabic
      ? 'المنتج غير متوفر — مطار زايد الدولي'
      : 'Product Unavailable — Zayed International Airport'
    return (
      <>
        <Head>
          <title>{unavailableTitle}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
        <section className="pdp-shell bg-surface-band">
          <Container>
            <StatePanel
              variant="empty"
              title={isArabic ? 'المنتج غير متوفر' : 'Product unavailable'}
              description={
                isArabic
                  ? 'لم نتمكن من العثور على هذا المنتج في الكتالوج الحالي. تصفح جميع منتجات السوق الحرة.'
                  : 'This product could not be found in the current catalog preview. Browse all Duty-Free products instead.'
              }
            />
            <div className="mt-6 flex justify-center">
              <LinkButton
                href="/shopping"
                icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
              >
                {isArabic ? 'العودة إلى التسوق' : 'Back to Shopping'}
              </LinkButton>
            </div>
          </Container>
        </section>
      </>
    )
  }

  const gallery = product.gallery.length > 0 ? product.gallery : [product.image]
  const activeImage = gallery[selectedImageIndex] ?? gallery[0]
  const off =
    product.previousPrice != null ? discountPercent(product.price, product.previousPrice) : null
  const stockLabel = getStockLabel(product.stockStatus, locale, product.stockQuantity)

  const pageTitle = isArabic
    ? `${product.name} | ${product.brand} — مطار زايد الدولي`
    : `${product.name} | ${product.brand} — Zayed International Airport`

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={product.description} />
        <meta name="robots" content={isIndexable ? 'index, follow' : 'noindex, nofollow'} />
        <meta property="og:type" content="product" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={product.description} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      </Head>

      <section className="pdp-shell bg-surface">
        <Container>
          <Breadcrumb
            tone="onLight"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'التسوق' : 'Shopping', href: '/shopping' },
              { label: product.categoryLabel, href: `/shopping?category=${product.category}` },
              { label: product.name },
            ]}
          />

          <div className="pdp-grid">
            {/* Interactive Image Gallery */}
            <div className="pdp-gallery">
              <div className="pdp-gallery__stage">
                {product.badge ? (
                  <span className="zayed-product-card__badge">{product.badge}</span>
                ) : null}
                {product.ageRestricted ? (
                  <span
                    className="zayed-product-card__age-badge"
                    aria-label={isArabic ? 'للبالغين 21+ فقط' : '21+ only'}
                  >
                    21+
                  </span>
                ) : null}
                <Image
                  src={activeImage}
                  alt={product.name}
                  width={520}
                  height={520}
                  priority
                  sizes="(max-width: 1024px) 90vw, 480px"
                  className="pdp-gallery__main"
                />
              </div>

              {gallery.length > 1 ? (
                <div
                  className="pdp-gallery__thumbs"
                  role="group"
                  aria-label={isArabic ? 'معرض صور المنتج' : 'Product image gallery'}
                >
                  {gallery.map((src, index) => (
                    <button
                      key={`${src}-${index}`}
                      type="button"
                      aria-pressed={index === selectedImageIndex}
                      aria-label={
                        isArabic
                          ? `عرض الصورة ${index + 1} لـ ${product.name}`
                          : `View image ${index + 1} of ${product.name}`
                      }
                      onClick={() => setSelectedImageIndex(index)}
                      className={cn(
                        'pdp-gallery__thumb',
                        index === selectedImageIndex && 'is-active',
                      )}
                    >
                      <Image
                        src={src}
                        alt=""
                        width={64}
                        height={64}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Product Details */}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/shopping?category=${product.category}`}
                  className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  {product.categoryLabel}
                </Link>
                <span className="text-xs font-medium text-ink-500">SKU: {product.sku}</span>
                <span
                  role="status"
                  className={cn(
                    'zayed-stock-pill',
                    product.stockStatus === 'in_stock' && 'zayed-stock-pill--in',
                    product.stockStatus === 'low_stock' && 'zayed-stock-pill--low',
                    product.stockStatus === 'out_of_stock' && 'zayed-stock-pill--out',
                  )}
                >
                  {stockLabel}
                </span>
              </div>

              <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-ink-500">
                {product.brand}
              </p>
              <Typography variant="h2" as="h1" className="mt-1 text-ink-900">
                {product.name}
              </Typography>

              {/* Price display */}
              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <strong className="inline-flex items-center gap-1.5 text-2xl font-bold text-ink-900">
                  <DirhamIcon size={18} aria-hidden />
                  <span>{product.price.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
                </strong>
                {product.previousPrice != null ? (
                  <>
                    <s className="inline-flex items-center gap-1 text-base text-ink-500">
                      <DirhamIcon size={13} aria-hidden />
                      {product.previousPrice.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}
                    </s>
                    {off != null ? (
                      <span className="rounded bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">
                        {isArabic ? `وفر ${off}%` : `Save ${off}%`}
                      </span>
                    ) : null}
                  </>
                ) : null}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-ink-700 sm:text-base">
                {product.description}
              </p>

              {/* Collection / Stock / Mock preview disclosure (no cart/checkout in FE-002) */}
              <div className="mt-6 rounded-xl border border-line-200 bg-surface-muted p-4 text-sm text-ink-700">
                <p className="font-semibold text-ink-900">{product.collectionNote}</p>
                {product.ageRestricted ? (
                  <p className="mt-1 text-xs text-ink-500">
                    {isArabic
                      ? 'إشعار تجريبي مؤقت: قيود العمر (21+) وحدود الإعفاء الجمركي للمشروبات الكحولية نص مؤقت لحين اعتماد الشؤون القانونية والعمليات.'
                      : 'Provisional mock notice: 21+ age-restriction and duty-free allowance wording is placeholder content pending Legal and Operations approval.'}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-brand-700">
                  {isArabic
                    ? 'معاينة الكتالوج فقط — سيتم تفعيل سلة التسوق والدفع في المرحلتين 4 و5 بعد اعتماد عقود الواجهة الخلفية.'
                    : 'Catalog preview only — Click & Collect cart and checkout will be enabled in Phases 4–5 after backend contract approval.'}
                </p>
              </div>

              {/* Highlights */}
              <div className="mt-6">
                <Typography variant="h6" as="h2" className="text-ink-900">
                  {isArabic ? 'أبرز المزايا' : 'Highlights'}
                </Typography>
                <ul className="mt-2.5 list-disc space-y-1.5 ps-5 text-sm text-ink-700">
                  {product.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Specifications */}
              <div className="mt-6 border-t border-line-200 pt-6">
                <Typography variant="h6" as="h2" className="text-ink-900">
                  {isArabic ? 'المواصفات' : 'Specifications'}
                </Typography>
                <dl className="mt-3 divide-y divide-line-100 text-sm">
                  {product.specs.map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-ink-500">{spec.label}</dt>
                      <dd className="font-semibold text-ink-900">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-8">
                <LinkButton
                  href={`/shopping?category=${product.category}`}
                  variant="outline"
                  icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
                >
                  {isArabic
                    ? `تصفح المزيد في ${product.categoryLabel}`
                    : `Browse more in ${product.categoryLabel}`}
                </LinkButton>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {relatedProducts.length > 0 ? (
        <section className="bg-surface-band py-12">
          <Container>
            <Typography variant="h4" as="h2" className="text-ink-900">
              {isArabic ? 'منتجات مشابهة في السوق الحرة' : 'Related Duty-Free Products'}
            </Typography>
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((related) => (
                <ProductCard
                  key={related.slug}
                  product={related}
                  ctaLabel={isArabic ? 'عرض التفاصيل' : 'View details'}
                  isArabic={isArabic}
                />
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  )
}
