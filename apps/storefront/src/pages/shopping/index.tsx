import { useMemo, useState } from 'react'
import type { GetStaticProps } from 'next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, SearchIcon } from '@/components/icons'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import { ProductCard } from '@/components/storefront/ProductCard'
import {
  getCatalogCategories,
  getCatalogProducts,
  queryCatalog,
  type CatalogCategoryId,
  type CatalogCategoryMeta,
  type CatalogProduct,
  type CatalogSortOption,
} from '@/lib/adapters/catalog-adapter'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type ShoppingPageProps = {
  locale: Locale
  isMockData: boolean
  initialProducts: CatalogProduct[]
  categories: CatalogCategoryMeta[]
}

const PAGE_SIZE = 6

function parseCategory(value: string | string[] | undefined): CatalogCategoryId | 'all' {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === 'fragrance' || raw === 'alcohol') return raw
  return 'all'
}

function parseSort(value: string | string[] | undefined): CatalogSortOption {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === 'price-asc' || raw === 'price-desc' || raw === 'name-asc') return raw
  return 'featured'
}

function parseString(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw : ''
}

function parsePage(value: string | string[] | undefined): number {
  const raw = Number(parseString(value))
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1
}

export const getStaticProps: GetStaticProps<ShoppingPageProps> = async ({ locale }) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  return {
    props: {
      locale: activeLocale,
      isMockData: true,
      initialProducts: getCatalogProducts(activeLocale),
      categories: getCatalogCategories(activeLocale),
    },
    revalidate: 300,
  }
}

export default function ShoppingCatalogPage({
  locale,
  isMockData,
  initialProducts,
}: ShoppingPageProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'
  const [viewState, setViewState] = useState<'ready' | 'loading' | 'error'>('ready')

  const category = parseCategory(router.query.category)
  const brand = parseString(router.query.brand)
  const searchQuery = parseString(router.query.q)
  const sort = parseSort(router.query.sort)
  const page = parsePage(router.query.page)

  const catalog = useMemo(
    () =>
      queryCatalog(locale, {
        category,
        brand,
        q: searchQuery,
        sort,
        page,
        pageSize: PAGE_SIZE,
      }),
    [locale, category, brand, searchQuery, sort, page],
  )

  function updateQuery(next: Record<string, string | undefined>) {
    const merged: Record<string, string> = {}
    const current: Record<string, string | undefined> = {
      category: category !== 'all' ? category : undefined,
      brand: brand || undefined,
      q: searchQuery || undefined,
      sort: sort !== 'featured' ? sort : undefined,
      page: page > 1 ? String(page) : undefined,
      ...next,
    }

    for (const [key, val] of Object.entries(current)) {
      if (val && val.trim() !== '') merged[key] = val
    }

    void router.replace({ pathname: '/shopping', query: merged }, undefined, {
      shallow: true,
      scroll: false,
    })
  }

  function resetFilters() {
    void router.replace({ pathname: '/shopping' }, undefined, { shallow: true, scroll: false })
  }

  const hasActiveFilters =
    category !== 'all' || Boolean(brand) || Boolean(searchQuery.trim()) || sort !== 'featured'

  const isIndexable = !isMockData && Boolean(SITE_URL)
  const pageTitle = isArabic
    ? 'التسوق في السوق الحرة — مطار زايد الدولي (AUH)'
    : 'Duty-Free Shopping — Zayed International Airport (AUH)'
  const pageDescription = isArabic
    ? 'تصفح كتالوج السوق الحرة في مطار زايد الدولي للعطور والمشروبات مع خيارات التصفية حسب الفئة والعلامة التجارية.'
    : 'Browse Zayed International Airport Duty-Free fragrances and spirits by category, brand, and price.'

  const startIndex = catalog.totalItems === 0 ? 0 : (catalog.page - 1) * catalog.pageSize + 1
  const endIndex = Math.min(catalog.totalItems, catalog.page * catalog.pageSize)

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="robots" content={isIndexable ? 'index, follow' : 'noindex, nofollow'} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      </Head>

      <section className="catalog-hero">
        <Container>
          <Breadcrumb
            tone="onDark"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'التسوق' : 'Shopping' },
            ]}
          />
          <Typography variant="h1" as="h1" className="mt-4 text-white">
            {isArabic ? 'التسوق في السوق الحرة' : 'Duty-Free Shopping'}
          </Typography>
          <p className="mt-2 max-w-2xl fs-body-md text-white/85">
            {isArabic
              ? 'تصفح مختارات العطور والمشروبات الكحولية في مبنى المسافرين A. التوفر والأسعار المعروضة بيانات محلية تجريبية لحين اعتماد عقود WP-002.'
              : 'Browse curated Fragrance and Alcohol selections at Terminal A. Prices and stock shown are local mock data until WP-002 backend contracts are approved.'}
          </p>
        </Container>
      </section>

      {isMockData ? (
        <div className="zayed-mock-banner" role="note">
          <Container className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {isArabic
                ? 'معاينة كتالوج تجريبية (بدون سلة أو دفع) — التكامل الحي مع ووردبريس ووكومرس قيد الاعتماد.'
                : 'Mock catalog preview (no cart or checkout) — live WordPress/WooCommerce contracts pending WP-002.'}
            </span>
            <span className="font-semibold text-brand-700">
              {isArabic ? 'بيانات محلية تجريبية' : 'Local Mock Data'}
            </span>
          </Container>
        </div>
      ) : null}

      <section className="bg-surface-band py-10 sm:py-12">
        <Container>
          {/* Category pills */}
          <div
            className="flex flex-wrap items-center gap-2.5"
            role="group"
            aria-label={isArabic ? 'تصفية حسب الفئة' : 'Filter by category'}
          >
            <button
              type="button"
              aria-pressed={category === 'all'}
              onClick={() => updateQuery({ category: undefined, brand: undefined, page: undefined })}
              className={cn('catalog-pill', category === 'all' && 'is-active')}
            >
              <span>{isArabic ? 'الكل' : 'All'}</span>
              <span className="text-xs opacity-80">({initialProducts.length})</span>
            </button>
            {catalog.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={category === cat.id}
                onClick={() => updateQuery({ category: cat.id, brand: undefined, page: undefined })}
                className={cn('catalog-pill', category === cat.id && 'is-active')}
              >
                <span>{cat.label}</span>
                <span className="text-xs opacity-80">({cat.count})</span>
              </button>
            ))}
          </div>

          {/* Search, Brand filter, Sort */}
          <div className="catalog-controls mt-5">
            <div>
              <label
                htmlFor="catalog-search"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
              >
                {isArabic ? 'بحث في الكتالوج' : 'Search catalog'}
              </label>
              <div className="relative">
                <SearchIcon
                  size={16}
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-ink-500"
                />
                <input
                  id="catalog-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => updateQuery({ q: event.target.value, page: undefined })}
                  placeholder={
                    isArabic
                      ? 'ابحث بالاسم أو العلامة التجارية أو الرمز...'
                      : 'Search by product name, brand, or SKU...'
                  }
                  className="catalog-input ps-9 pe-9"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => updateQuery({ q: undefined, page: undefined })}
                    aria-label={isArabic ? 'مسح البحث' : 'Clear search'}
                    className="absolute top-1/2 -translate-y-1/2 end-2.5 text-ink-500 hover:text-ink-900"
                  >
                    <CloseIcon size={16} />
                  </button>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="catalog-brand"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
              >
                {isArabic ? 'العلامة التجارية' : 'Brand'}
              </label>
              <select
                id="catalog-brand"
                value={brand}
                onChange={(event) =>
                  updateQuery({ brand: event.target.value || undefined, page: undefined })
                }
                className="catalog-select"
              >
                <option value="">{isArabic ? 'جميع العلامات التجارية' : 'All brands'}</option>
                {catalog.availableBrands.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name} ({b.count})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="catalog-sort"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
              >
                {isArabic ? 'ترتيب حسب' : 'Sort by'}
              </label>
              <select
                id="catalog-sort"
                value={sort}
                onChange={(event) =>
                  updateQuery({
                    sort: event.target.value === 'featured' ? undefined : event.target.value,
                    page: undefined,
                  })
                }
                className="catalog-select"
              >
                <option value="featured">{isArabic ? 'الأبرز' : 'Featured'}</option>
                <option value="price-asc">
                  {isArabic ? 'السعر: من الأقل للأعلى' : 'Price: Low to High'}
                </option>
                <option value="price-desc">
                  {isArabic ? 'السعر: من الأعلى للأقل' : 'Price: High to Low'}
                </option>
                <option value="name-asc">{isArabic ? 'الاسم: أ - ي' : 'Name: A to Z'}</option>
              </select>
            </div>
          </div>

          {/* Results summary + reset */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-700" role="status" aria-live="polite">
              {catalog.totalItems === 0
                ? isArabic
                  ? 'لا توجد منتجات مطابقة'
                  : '0 products found'
                : isArabic
                  ? `عرض ${startIndex}–${endIndex} من أصل ${catalog.totalItems} منتج`
                  : `Showing ${startIndex}–${endIndex} of ${catalog.totalItems} products`}
            </p>

            {hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                {isArabic ? 'إعادة تعيين الفلاتر' : 'Reset filters'}
              </Button>
            ) : null}
          </div>

          {/* Product Grid / States */}
          <div className="mt-6">
            {viewState === 'loading' ? (
              <StatePanel
                variant="loading"
                title={isArabic ? 'جارٍ تحميل الكتالوج…' : 'Loading catalog…'}
              />
            ) : viewState === 'error' ? (
              <StatePanel
                variant="error"
                title={isArabic ? 'تعذر تحميل المنتجات' : 'Unable to load products'}
                description={
                  isArabic
                    ? 'يرجى المحاولة مرة أخرى.'
                    : 'Please try again to reload the mock catalog preview.'
                }
                actionLabel={isArabic ? 'إعادة المحاولة' : 'Try again'}
                onAction={() => setViewState('ready')}
              />
            ) : catalog.items.length === 0 ? (
              <StatePanel
                variant="empty"
                title={isArabic ? 'لم يتم العثور على منتجات مطابقة' : 'No matching products'}
                description={
                  isArabic
                    ? 'جرّب تغيير الفئة أو العلامة التجارية أو كلمات البحث.'
                    : 'Try adjusting your category, brand, or search terms.'
                }
                actionLabel={isArabic ? 'عرض جميع المنتجات' : 'Show all products'}
                onAction={resetFilters}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {catalog.items.map((product) => (
                  <ProductCard
                    key={product.slug}
                    product={product}
                    ctaLabel={isArabic ? 'عرض التفاصيل' : 'View details'}
                    isArabic={isArabic}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Pagination */}
          {catalog.totalPages > 1 ? (
            <nav
              className="catalog-pagination"
              aria-label={isArabic ? 'التنقل بين الصفحات' : 'Pagination'}
            >
              <span className="text-sm text-ink-500">
                {isArabic
                  ? `صفحة ${catalog.page} من ${catalog.totalPages}`
                  : `Page ${catalog.page} of ${catalog.totalPages}`}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={catalog.page <= 1}
                  onClick={() =>
                    updateQuery({
                      page: catalog.page - 1 > 1 ? String(catalog.page - 1) : undefined,
                    })
                  }
                  className="catalog-pagination__btn"
                  aria-label={isArabic ? 'الصفحة السابقة' : 'Previous page'}
                >
                  <ChevronLeftIcon size={16} className={cn(isArabic && 'rotate-180')} aria-hidden />
                </button>

                {Array.from({ length: catalog.totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    aria-current={pageNum === catalog.page ? 'page' : undefined}
                    onClick={() => updateQuery({ page: pageNum > 1 ? String(pageNum) : undefined })}
                    className={cn(
                      'catalog-pagination__btn',
                      pageNum === catalog.page && 'is-current',
                    )}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={catalog.page >= catalog.totalPages}
                  onClick={() => updateQuery({ page: String(catalog.page + 1) })}
                  className="catalog-pagination__btn"
                  aria-label={isArabic ? 'الصفحة التالية' : 'Next page'}
                >
                  <ChevronRightIcon size={16} className={cn(isArabic && 'rotate-180')} aria-hidden />
                </button>
              </div>
            </nav>
          ) : null}
        </Container>
      </section>
    </>
  )
}
