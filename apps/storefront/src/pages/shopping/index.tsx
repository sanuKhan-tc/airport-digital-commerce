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
import type {
  CatalogCategoryId,
  CatalogCategoryMeta,
  CatalogSortOption,
} from '@/lib/adapters/catalog-adapter'
import {
  DEFAULT_CATALOG_TIMEOUT_MS,
  getPublicCatalogAdapter,
  type AuthoritativeCatalogProduct,
  type CatalogAdapterErrorDetail,
  type CatalogAdapterMode,
} from '@/lib/adapters/public-catalog'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type ShoppingPageProps = {
  locale: Locale
  adapterMode: CatalogAdapterMode
  isMockData: boolean
  initialProducts: AuthoritativeCatalogProduct[]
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

export const getStaticProps: GetStaticProps<ShoppingPageProps> = async ({ locale }) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getPublicCatalogAdapter()
  const timeoutMs = Number(process.env.CATALOG_TIMEOUT_MS) || DEFAULT_CATALOG_TIMEOUT_MS

  const [productsResult, categoriesResult] = await Promise.all([
    adapter.listProducts(activeLocale, { page: 1, pageSize: 24 }, { timeoutMs }),
    adapter.listCategories(activeLocale, { timeoutMs }),
  ])

  if (!productsResult.ok) {
    return {
      props: {
        locale: activeLocale,
        adapterMode: adapter.mode,
        isMockData: productsResult.isMockData,
        initialProducts: [],
        categories: categoriesResult.ok ? categoriesResult.data : [],
        adapterError: productsResult.error,
      },
      revalidate: 60,
    }
  }

  return {
    props: {
      locale: activeLocale,
      adapterMode: adapter.mode,
      isMockData: productsResult.isMockData,
      initialProducts: productsResult.data.items,
      categories: categoriesResult.ok ? categoriesResult.data : productsResult.data.categories,
      adapterError: null,
    },
    revalidate: 300,
  }
}

export default function ShoppingCatalogPage({
  locale,
  isMockData,
  initialProducts,
  categories,
  adapterError,
}: ShoppingPageProps) {
  const router = useRouter()
  const isArabic = locale === 'ar'
  const [isRefreshing, setIsRefreshing] = useState(false)

  const category = parseCategory(router.query.category)
  const brand = parseString(router.query.brand)
  const searchQuery = parseString(router.query.q)
  const sort = parseSort(router.query.sort)
  const page = parsePage(router.query.page)

  const catalog = useMemo(() => {
    const activeBrand = brand.trim().toLowerCase()
    const term = searchQuery.trim().toLowerCase()
    const categoryFiltered =
      category === 'all'
        ? initialProducts
        : initialProducts.filter((item) => item.category === category)

    const brandMap = new Map<string, { slug: string; name: string; count: number }>()
    for (const item of categoryFiltered) {
      const existing = brandMap.get(item.brandSlug)
      if (existing) existing.count += 1
      else brandMap.set(item.brandSlug, { slug: item.brandSlug, name: item.brand, count: 1 })
    }

    let filtered = categoryFiltered
    if (activeBrand) {
      filtered = filtered.filter((item) => item.brandSlug === activeBrand)
    }
    if (term) {
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(term) ||
          item.brand.toLowerCase().includes(term) ||
          item.sku.toLowerCase().includes(term) ||
          item.categoryLabel.toLowerCase().includes(term),
      )
    }

    const sorted = [...filtered].sort((a, b) => {
      switch (sort) {
        case 'price-asc':
          return a.priceSnapshot.current - b.priceSnapshot.current
        case 'price-desc':
          return b.priceSnapshot.current - a.priceSnapshot.current
        case 'name-asc':
          return a.name.localeCompare(b.name, isArabic ? 'ar' : 'en')
        case 'featured':
        default:
          return Number(Boolean(b.featured)) - Number(Boolean(a.featured))
      }
    })

    const totalItems = sorted.length
    const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE))
    const safePage = Math.max(1, Math.min(totalPages, page))
    const start = (safePage - 1) * PAGE_SIZE

    return {
      items: sorted.slice(start, start + PAGE_SIZE),
      totalItems,
      page: safePage,
      pageSize: PAGE_SIZE,
      totalPages,
      availableBrands: Array.from(brandMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    }
  }, [initialProducts, category, brand, searchQuery, sort, page, isArabic])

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

  function handleRetry() {
    setIsRefreshing(true)
    void router.replace(router.asPath).finally(() => setIsRefreshing(false))
  }

  const hasActiveFilters =
    category !== 'all' || Boolean(brand) || Boolean(searchQuery.trim()) || sort !== 'featured'

  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError
  const pageTitle = isArabic
    ? 'التسوق في السوق الحرة — مطار زايد الدولي (AUH)'
    : 'Duty-Free Shopping — Zayed International Airport (AUH)'
  const pageDescription = isArabic
    ? 'تصفح كتالوج السوق الحرة في مطار زايد الدولي للعطور والمشروبات مع خيارات التصفية حسب الفئة والعلامة التجارية.'
    : 'Browse Zayed International Airport Duty-Free fragrances and spirits by category, brand, and price.'

  const startIndex = catalog.totalItems === 0 ? 0 : (catalog.page - 1) * catalog.pageSize + 1
  const endIndex = Math.min(catalog.totalItems, catalog.page * catalog.pageSize)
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
                  <span className="text-xs opacity-80">({initialProducts.length})</span>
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
                {isRefreshing ? (
                  <StatePanel
                    variant="loading"
                    title={isArabic ? 'جارٍ تحميل الكتالوج…' : 'Loading catalog…'}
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
                      <ChevronLeftIcon
                        size={16}
                        className={cn(isArabic && 'rotate-180')}
                        aria-hidden
                      />
                    </button>

                    {Array.from({ length: catalog.totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        aria-current={pageNum === catalog.page ? 'page' : undefined}
                        onClick={() =>
                          updateQuery({ page: pageNum > 1 ? String(pageNum) : undefined })
                        }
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
