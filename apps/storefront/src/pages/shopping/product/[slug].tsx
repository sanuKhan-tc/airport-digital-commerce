import { useState } from 'react'
import type { GetStaticPaths, GetStaticProps } from 'next'
import Head from 'next/head'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, DirhamIcon } from '@/components/icons'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Button, LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import { ProductCard } from '@/components/storefront/ProductCard'
import { buildProductCartLineId } from '@/lib/adapters/mixed-cart-adapter'
import { usePreviewCart } from '@/lib/context/PreviewCartContext'
import { getStockLabel } from '@/lib/adapters/catalog-adapter'
import {
  DEFAULT_CATALOG_TIMEOUT_MS,
  getPublicCatalogAdapter,
  type AuthoritativeCatalogProduct,
  type CatalogAdapterErrorDetail,
} from '@/lib/adapters/public-catalog'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../../packages/contracts/src/airport'

type ProductDetailPageProps = {
  locale: Locale
  isMockData: boolean
  product: AuthoritativeCatalogProduct | null
  relatedProducts: AuthoritativeCatalogProduct[]
  adapterError: CatalogAdapterErrorDetail | null
}

export const getStaticPaths: GetStaticPaths = async ({ locales = ['en', 'ar'] }) => {
  const adapter = getPublicCatalogAdapter()
  const slugResult = await adapter.listProductSlugs()
  const slugs = slugResult.ok ? slugResult.data : []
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
  const adapter = getPublicCatalogAdapter()
  const timeoutMs = Number(process.env.CATALOG_TIMEOUT_MS) || DEFAULT_CATALOG_TIMEOUT_MS

  const result = await adapter.getProductBySlug(activeLocale, slug, { timeoutMs })
  if (!result.ok) {
    return {
      props: {
        locale: activeLocale,
        isMockData: result.isMockData,
        product: null,
        relatedProducts: [],
        adapterError: result.error,
      },
      revalidate: 60,
    }
  }

  if (!result.data) {
    return {
      notFound: true,
      revalidate: 60,
    }
  }

  const relatedResult = await adapter.getRelatedProducts(activeLocale, result.data, 3, {
    timeoutMs,
  })

  return {
    props: {
      locale: activeLocale,
      isMockData: result.isMockData,
      product: result.data,
      relatedProducts: relatedResult.ok ? relatedResult.data : [],
      adapterError: null,
    },
    revalidate: 300,
  }
}

function discountPercent(current: number, regular: number) {
  return Math.round(((regular - current) / regular) * 100)
}

export default function ProductDetailPage({
  locale,
  isMockData,
  product,
  relatedProducts,
  adapterError,
}: ProductDetailPageProps) {
  const isArabic = locale === 'ar'
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [cartFeedback, setCartFeedback] = useState<string | null>(null)
  const { addPreviewItem } = usePreviewCart()
  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError

  if (adapterError || !product) {
    const isTimeout = adapterError?.code === 'TIMEOUT'
    const isSchemaPending = adapterError?.code === 'SCHEMA_NOT_VERIFIED'
    const title = isTimeout
      ? isArabic
        ? 'انتهت مهلة تحميل المنتج'
        : 'Product request timed out'
      : isSchemaPending
        ? isArabic
          ? 'الكتالوج المباشر قيد التفعيل'
          : 'Live catalog integration pending'
        : isArabic
          ? 'المنتج غير متوفر حالياً'
          : 'Product temporarily unavailable'
    const description = isTimeout
      ? isArabic
        ? 'استغرقت خدمة الكتالوج وقتاً أطول من المعتاد. يرجى المحاولة لاحقاً.'
        : 'The catalog service timed out while loading this product. Please try again.'
      : isSchemaPending
        ? isArabic
          ? 'بانتظار اعتماد مخطط WPGraphQL/WooGraphQL للبيئة المستهدفة.'
          : 'Live product reads require verified WPGraphQL/WooGraphQL schema introspection.'
        : isArabic
          ? 'تعذر تحميل تفاصيل هذا المنتج حالياً. يمكنك تصفح الكتالوج.'
          : 'This product could not be loaded right now. Browse the Duty-Free catalog instead.'

    return (
      <>
        <Head>
          <title>{title}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
        <section className="pdp-shell bg-surface-band">
          <Container>
            <StatePanel variant="error" title={title} description={description} />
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
  const { current, regular, sale } = product.priceSnapshot
  const off = sale != null && regular > current ? discountPercent(current, regular) : null
  const stockLabel = getStockLabel(
    product.availability.status,
    locale,
    product.availability.quantity ?? undefined,
  )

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
                    aria-label={isArabic ? 'تصنيف 21+ تجريبي' : 'Provisional 21+ label'}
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
                    product.availability.status === 'in_stock' && 'zayed-stock-pill--in',
                    product.availability.status === 'low_stock' && 'zayed-stock-pill--low',
                    product.availability.status === 'out_of_stock' && 'zayed-stock-pill--out',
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

              {/* Server-authoritative price display */}
              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <strong className="inline-flex items-center gap-1.5 text-2xl font-bold text-ink-900">
                  <DirhamIcon size={18} aria-hidden />
                  <span>{current.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
                </strong>
                {sale != null && regular > current ? (
                  <>
                    <s className="inline-flex items-center gap-1 text-base text-ink-500">
                      <DirhamIcon size={13} aria-hidden />
                      {regular.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}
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

              {/* Collection / Stock / Connected preview cart action */}
              <div className="mt-6 rounded-xl border border-line-200 bg-surface-muted p-4 text-sm text-ink-700">
                <p className="font-semibold text-ink-900">{product.collectionNote}</p>
                {product.ageRestricted ? (
                  <p className="mt-1 text-xs text-ink-500">
                    {isArabic
                      ? 'إشعار تجريبي مؤقت: قيود العمر (21+) وحدود الإعفاء الجمركي للمشروبات الكحولية نص مؤقت لحين اعتماد الشؤون القانونية والعمليات.'
                      : 'Provisional mock notice: 21+ age-restriction and duty-free allowance wording is placeholder content pending Legal and Operations approval.'}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={product.availability.status === 'out_of_stock'}
                    data-testid="pdp-add-preview-cart"
                    onClick={() => {
                      const outcome = addPreviewItem(
                        {
                          id: buildProductCartLineId(product.slug),
                          kind: 'product',
                          kindLabel: isArabic ? 'منتج سوق حرة' : 'Duty-Free Retail',
                          airportCode: 'AUH',
                          title: product.name,
                          subtitle: `SKU: ${product.sku} · ${product.categoryLabel}`,
                          href: `/shopping/product/${product.slug}`,
                          unitPriceAed: current,
                          currency: 'AED',
                          quantity: 1,
                          minQuantity: 1,
                          maxQuantity: 10,
                          unitLabel: isArabic ? 'قطعة' : 'item',
                          status: 'preview_available',
                          statusLabel: isArabic ? 'متوفر في المعاينة' : 'Mock Available',
                          fulfillmentNote: product.collectionNote,
                        },
                        locale,
                      )
                      setCartFeedback(
                        outcome.ok
                          ? isArabic
                            ? 'تمت إضافة المنتج إلى معاينة السلة (في ذاكرة الصفحة فقط).'
                            : 'Added to preview cart (in page memory only).'
                          : outcome.message,
                      )
                    }}
                  >
                    {product.availability.status === 'out_of_stock'
                      ? isArabic
                        ? 'غير متوفر حالياً'
                        : 'Out of stock'
                      : isArabic
                        ? 'إضافة إلى معاينة السلة'
                        : 'Add to preview cart'}
                  </Button>
                  <LinkButton href="/cart" variant="outline" data-testid="pdp-view-preview-cart">
                    {isArabic ? 'عرض معاينة السلة' : 'View preview cart'}
                  </LinkButton>
                </div>
                {cartFeedback ? (
                  <p
                    role="status"
                    aria-live="polite"
                    data-testid="pdp-cart-feedback"
                    className="mt-2.5 text-xs font-semibold text-brand-800"
                  >
                    {cartFeedback}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-brand-700">
                  {isArabic
                    ? 'معاينة الكتالوج والسلة في ذاكرة الصفحة فقط — بدون دفع أو حجز فعلي.'
                    : 'In-memory preview only — no real order, hold, or payment is created.'}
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
                  product={{
                    ...related,
                    price: related.priceSnapshot.current,
                    previousPrice:
                      related.priceSnapshot.sale != null
                        ? related.priceSnapshot.regular
                        : undefined,
                    stockStatus: related.availability.status,
                    stockQuantity: related.availability.quantity ?? undefined,
                  }}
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
