import { useEffect, useRef, useState } from 'react'
import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, SearchIcon } from '@/components/icons'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import { ProductCard } from '@/components/storefront/ProductCard'
import type {
  CatalogCategoryId,
  CatalogCategoryMeta,
  CatalogSortOption,
} from '@/lib/adapters/catalog-adapter'
import {
  DEFAULT_CATALOG_TIMEOUT_MS,
  getPublicCatalogAdapter,
  type AuthoritativeCatalogPage,
  type CatalogAdapterErrorDetail,
  type CatalogAdapterMode,
} from '@/lib/adapters/public-catalog'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type ActiveCatalogQuery = {
  category: CatalogCategoryId | 'all'
  brand: string
  q: string
  sort: CatalogSortOption
  page: number
}

type ShoppingPageProps = {
  locale: Locale
  adapterMode: CatalogAdapterMode
  isMockData: boolean
  activeQuery: ActiveCatalogQuery
  catalog: AuthoritativeCatalogPage | null
  categories: (CatalogCategoryMeta & { count: number })[]
  adapterError: CatalogAdapterErrorDetail | null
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

function getErrorCopy(error: CatalogAdapterErrorDetail, isArabic: boolean) {
  if (error.code === 'TIMEOUT') {
    return {
      title: isArabic ? 'انتهت مهلة تحميل الكتالوج' : 'Catalog request timed out',
      description: isArabic
        ? 'استغرقت خدمة الكتالوج وقتاً أطول من المعتاد. يرجى المحاولة مرة أخرى.'
        : 'The catalog service took too long to respond. Please try again.',
    }
  }
  if (error.code === 'SCHEMA_NOT_VERIFIED') {
    return {
      title: isArabic ? 'الكتالوج المباشر غير متاح حالياً' : 'Live catalog integration pending',
      description: isArabic
        ? 'بانتظار اعتماد مخطط WPGraphQL/WooGraphQL للبيئة المستهدفة.'
        : 'Live catalog reads require verified WPGraphQL/WooGraphQL schema introspection.',
    }
  }
  return {
    title: isArabic ? 'تعذر تحميل المنتجات' : 'Catalog temporarily unavailable',
    description: isArabic
      ? 'خدمة الكتالوج غير متوفرة حالياً. يرجى المحاولة لاحقاً.'
      : 'The catalog service is temporarily unavailable. Please try again shortly.',
  }
}

export const getServerSideProps: GetServerSideProps<ShoppingPageProps> = async ({
  locale,
  query,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getPublicCatalogAdapter()
  const timeoutMs = Number(process.env.CATALOG_TIMEOUT_MS) || DEFAULT_CATALOG_TIMEOUT_MS

  const activeQuery: ActiveCatalogQuery = {
    category: parseCategory(query.category),
    brand: parseString(query.brand),
    q: parseString(query.q),
    sort: parseSort(query.sort),
    page: parsePage(query.page),
  }

  // Delegate filtering, search, sorting, and pagination directly to the catalog adapter
  // so authoritative totals, page bounds, and available facet counts are preserved.
  const [productsResult, categoriesResult] = await Promise.all([
    adapter.listProducts(
      activeLocale,
      {
        category: activeQuery.category,
        brand: activeQuery.brand || undefined,
        q: activeQuery.q || undefined,
        sort: activeQuery.sort,
        page: activeQuery.page,
        pageSize: PAGE_SIZE,
      },
      { timeoutMs },
    ),
    adapter.listCategories(activeLocale, { timeoutMs }),
  ])

  if (productsResult.isMockData || !productsResult.ok) {
    res.setHeader('Cache-Control', 'private, no-store')
  }

  if (!productsResult.ok) {
    return {
      props: {
        locale: activeLocale,
        adapterMode: adapter.mode,
        isMockData: productsResult.isMockData,
        activeQuery,
        catalog: null,
        categories: categoriesResult.ok ? categoriesResult.data : [],
        adapterError: productsResult.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      adapterMode: adapter.mode,
      isMockData: productsResult.isMockData,
      activeQuery: {
        ...activeQuery,
        page: productsResult.data.page,
      },
      catalog: productsResult.data,
      categories: categoriesResult.ok ? categoriesResult.data : productsResult.data.categories,
      adapterError: null,
    },
  }
}

export default function ShoppingCatalogPage({
  locale,
  isMockData,
  activeQuery,
  catalog,
  categories,
  adapterError,
}: ShoppingPageProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'
  const [searchInput, setSearchInput] = useState(activeQuery.q)
  const [isLoading, setIsLoading] = useState(false)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setSearchInput(activeQuery.q)
  }, [activeQuery.q])

  useEffect(() => {
    const handleStart = (url: string) => {
      if (url.startsWith('/shopping') || url.startsWith('/ar/shopping')) {
        setIsLoading(true)
      }
    }
    const handleDone = () => setIsLoading(false)

    router.events.on('routeChangeStart', handleStart)
    router.events.on('routeChangeComplete', handleDone)
    router.events.on('routeChangeError', handleDone)
    return () => {
      router.events.off('routeChangeStart', handleStart)
      router.events.off('routeChangeComplete', handleDone)
      router.events.off('routeChangeError', handleDone)
    }
  }, [router.events])

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    }
  }, [])

  const { category, brand, sort, page } = activeQuery

  function updateQuery(next: Record<string, string | undefined>) {
    const merged: Record<string, string> = {}
    const current: Record<string, string | undefined> = {
      category: category !== 'all' ? category : undefined,
      brand: brand || undefined,
      q: activeQuery.q || undefined,
      sort: sort !== 'featured' ? sort : undefined,
      page: page > 1 ? String(page) : undefined,
      ...next,
    }

    for (const [key, val] of Object.entries(current)) {
      if (val && val.trim() !== '') merged[key] = val
    }

    void router.replace({ pathname: '/shopping', query: merged }, undefined, {
      scroll: false,
    })
  }

  function handleSearchChange(value: string) {
    setSearchInput(value)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => {
      updateQuery({ q: value.trim() || undefined, page: undefined })
    }, 250)
  }

  function resetFilters() {
    setSearchInput('')
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    void router.replace({ pathname: '/shopping' }, undefined, { scroll: false })
  }

  function handleRetry() {
    void router.replace(router.asPath, undefined, { scroll: false })
  }

  const hasActiveFilters =
    category !== 'all' || Boolean(brand) || Boolean(activeQuery.q.trim()) || sort !== 'featured'

  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError
  const pageTitle = isArabic
    ? 'التسوق في السوق الحرة — مطار زايد الدولي (AUH)'
    : 'Duty-Free Shopping — Zayed International Airport (AUH)'
  const pageDescription = isArabic
    ? 'تصفح كتالوج السوق الحرة في مطار زايد الدولي للعطور والمشروبات مع خيارات التصفية حسب الفئة والعلامة التجارية.'
    : 'Browse Zayed International Airport Duty-Free fragrances and spirits by category, brand, and price.'

  const allCategoryCount = categories.reduce((sum, cat) => sum + cat.count, 0)
  const totalItems = catalog?.totalItems ?? 0
  const currentPage = catalog?.page ?? 1
  const pageSize = catalog?.pageSize ?? PAGE_SIZE
  const totalPages = catalog?.totalPages ?? 1
  const items = catalog?.items ?? []
  const availableBrands = catalog?.availableBrands ?? []

  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endIndex = Math.min(totalItems, currentPage * pageSize)
  const errorCopy = adapterError ? getErrorCopy(adapterError, isArabic) : null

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
              ? 'تصفح مختارات العطور والمشروبات الكحولية في مبنى المسافرين A. التوفر والأسعار المعروضة بيانات محلية تجريبية لحين اعتماد مخطط WPGraphQL/WooGraphQL.'
              : 'Browse curated Fragrance and Alcohol selections at Terminal A. Prices and stock shown are authoritative mock snapshots until verified WPGraphQL/WooGraphQL integration is enabled.'}
          </p>
        </Container>
      </section>

      {isMockData ? (
        <div className="zayed-mock-banner" role="note">
          <Container className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {isArabic
                ? 'معاينة كتالوج تجريبية عبر واجهة المحول الموحدة (بدون سلة أو دفع) — التكامل الحي مع WPGraphQL/WooGraphQL قيد التحقق.'
                : 'Mock catalog preview via PublicCatalogAdapter (no cart or checkout) — live WPGraphQL/WooGraphQL schema verification pending.'}
            </span>
            <span className="font-semibold text-brand-700">
              {isArabic ? 'بيانات محلية تجريبية' : 'Local Mock Data'}
            </span>
          </Container>
        </div>
      ) : null}

      <section className="bg-surface-band py-10 sm:py-12">
        <Container>
          {adapterError && errorCopy ? (
            <StatePanel
              variant="error"
              title={errorCopy.title}
              description={errorCopy.description}
              actionLabel={
                adapterError.retryable ? (isArabic ? 'إعادة المحاولة' : 'Try again') : undefined
              }
              onAction={adapterError.retryable ? handleRetry : undefined}
            />
          ) : (
            <>
              {/* Category pills */}
              <div
                className="flex flex-wrap items-center gap-2.5"
                role="group"
                aria-label={isArabic ? 'تصفية حسب الفئة' : 'Filter by category'}
              >
                <button
                  type="button"
                  aria-pressed={category === 'all'}
                  onClick={() =>
                    updateQuery({ category: undefined, brand: undefined, page: undefined })
                  }
                  className={cn('catalog-pill', category === 'all' && 'is-active')}
                >
                  <span>{isArabic ? 'الكل' : 'All'}</span>
                  <span className="text-xs opacity-80">({allCategoryCount})</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={category === cat.id}
                    onClick={() =>
                      updateQuery({ category: cat.id, brand: undefined, page: undefined })
                    }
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
                      value={searchInput}
                      onChange={(event) => handleSearchChange(event.target.value)}
                      placeholder={
                        isArabic
                          ? 'ابحث بالاسم أو العلامة التجارية أو الرمز...'
                          : 'Search by product name, brand, or SKU...'
                      }
                      className="catalog-input ps-9 pe-9"
                    />
                    {searchInput ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('')
                          if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
                          updateQuery({ q: undefined, page: undefined })
                        }}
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
                    {availableBrands.map((b) => (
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
                  {totalItems === 0
                    ? isArabic
                      ? 'لا توجد منتجات مطابقة'
                      : '0 products found'
                    : isArabic
                      ? `عرض ${startIndex}–${endIndex} من أصل ${totalItems} منتج`
                      : `Showing ${startIndex}–${endIndex} of ${totalItems} products`}
                </p>

                {hasActiveFilters ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                    {isArabic ? 'إعادة تعيين الفلاتر' : 'Reset filters'}
                  </Button>
                ) : null}
              </div>

              {/* Product Grid / States */}
              <div className="mt-6">
                {isLoading ? (
                  <StatePanel
                    variant="loading"
                    title={isArabic ? 'جارٍ تحميل الكتالوج…' : 'Loading catalog…'}
                  />
                ) : items.length === 0 ? (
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
                    {items.map((product) => (
                      <ProductCard
                        key={product.slug}
                        product={{
                          ...product,
                          price: product.priceSnapshot.current,
                          previousPrice:
                            product.priceSnapshot.sale != null
                              ? product.priceSnapshot.regular
                              : undefined,
                          stockStatus: product.availability.status,
                          stockQuantity: product.availability.quantity ?? undefined,
                        }}
                        ctaLabel={isArabic ? 'عرض التفاصيل' : 'View details'}
                        isArabic={isArabic}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Pagination */}
              {totalPages > 1 ? (
                <nav
                  className="catalog-pagination"
                  aria-label={isArabic ? 'التنقل بين الصفحات' : 'Pagination'}
                >
                  <span className="text-sm text-ink-500">
                    {isArabic
                      ? `صفحة ${currentPage} من ${totalPages}`
                      : `Page ${currentPage} of ${totalPages}`}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() =>
                        updateQuery({
                          page: currentPage - 1 > 1 ? String(currentPage - 1) : undefined,
                        })
                      }
                      className="catalog-pagination__btn"
                      aria-label={isArabic ? 'الصفحة السابقة' : 'Previous page'}
                    >
                      <ChevronLeftIcon
                        size={16}
                        className={cn(isArabic && 'rotate-180')}
                        aria-hidden
                      />
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        aria-current={pageNum === currentPage ? 'page' : undefined}
                        onClick={() =>
                          updateQuery({ page: pageNum > 1 ? String(pageNum) : undefined })
                        }
                        className={cn(
                          'catalog-pagination__btn',
                          pageNum === currentPage && 'is-current',
                        )}
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => updateQuery({ page: String(currentPage + 1) })}
                      className="catalog-pagination__btn"
                      aria-label={isArabic ? 'الصفحة التالية' : 'Next page'}
                    >
                      <ChevronRightIcon
                        size={16}
                        className={cn(isArabic && 'rotate-180')}
                        aria-hidden
                      />
                    </button>
                  </div>
                </nav>
              ) : null}
            </>
          )}
        </Container>
      </section>
    </>
  )
}
