import { useEffect, useRef, useState } from 'react'
import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import {
  ArrowRightIcon,
  BusIcon,
  ClockIcon,
  CloseIcon,
  DirhamIcon,
  MapPinIcon,
  SearchIcon,
} from '@/components/icons'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_SHUTTLE_TIMEOUT_MS,
  getShuttleDiscoveryAdapter,
  type ShuttleAdapterErrorDetail,
  type ShuttleDirection,
  type ShuttleDiscoveryPageResult,
  type ShuttleRegion,
  type ShuttleRoute,
} from '@/lib/adapters/shuttle-adapter'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../../packages/contracts/src/airport'

type ActiveShuttleQuery = {
  region: ShuttleRegion | 'all'
  direction: ShuttleDirection | 'all'
  q: string
}

type ShuttleDiscoveryProps = {
  locale: Locale
  isMockData: boolean
  activeQuery: ActiveShuttleQuery
  result: ShuttleDiscoveryPageResult | null
  adapterError: ShuttleAdapterErrorDetail | null
}

function parseRegion(value: string | string[] | undefined): ShuttleRegion | 'all' {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === 'dubai' || raw === 'abu_dhabi' || raw === 'yas_island' || raw === 'al_ain') {
    return raw
  }
  return 'all'
}

function parseDirection(value: string | string[] | undefined): ShuttleDirection | 'all' {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw === 'from_airport' || raw === 'to_airport' || raw === 'bidirectional') {
    return raw
  }
  return 'all'
}

function parseString(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw : ''
}

function getErrorCopy(error: ShuttleAdapterErrorDetail, isArabic: boolean) {
  if (error.code === 'TIMEOUT') {
    return {
      title: isArabic ? 'انتهت مهلة تحميل مسارات الحافلات' : 'Shuttle discovery request timed out',
      description: isArabic
        ? 'استغرقت خدمة الحافلات وقتاً أطول من المعتاد. يرجى المحاولة مرة أخرى.'
        : 'The shuttle service took too long to respond. Please try again.',
    }
  }
  if (error.code === 'CONTRACT_PENDING') {
    return {
      title: isArabic ? 'البيانات المباشرة للحافلات قيد التفعيل' : 'Live shuttle integration pending',
      description: isArabic
        ? 'بانتظار اعتماد عقود واجهة الحافلات الخلفية.'
        : 'Live Airport Shuttle schedules and fares require approved backend contracts.',
    }
  }
  return {
    title: isArabic ? 'تعذر تحميل مسارات الحافلات' : 'Shuttle discovery temporarily unavailable',
    description: isArabic
      ? 'خدمة مسارات الحافلات غير متوفرة حالياً. يرجى المحاولة لاحقاً.'
      : 'Shuttle routes are temporarily unavailable. Please try again shortly.',
  }
}

export const getServerSideProps: GetServerSideProps<ShuttleDiscoveryProps> = async ({
  locale,
  query,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getShuttleDiscoveryAdapter()
  const timeoutMs = Number(process.env.SHUTTLE_TIMEOUT_MS) || DEFAULT_SHUTTLE_TIMEOUT_MS

  const activeQuery: ActiveShuttleQuery = {
    region: parseRegion(query.region),
    direction: parseDirection(query.direction),
    q: parseString(query.q),
  }

  const listResult = await adapter.listRoutes(
    activeLocale,
    {
      region: activeQuery.region,
      direction: activeQuery.direction,
      q: activeQuery.q || undefined,
    },
    { timeoutMs },
  )

  if (listResult.isMockData || !listResult.ok) {
    res.setHeader('Cache-Control', 'private, no-store')
  }

  if (!listResult.ok) {
    return {
      props: {
        locale: activeLocale,
        isMockData: listResult.isMockData,
        activeQuery,
        result: null,
        adapterError: listResult.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      isMockData: listResult.isMockData,
      activeQuery,
      result: listResult.data,
      adapterError: null,
    },
  }
}

function ShuttleRouteCard({ route, isArabic }: { route: ShuttleRoute; isArabic: boolean }) {
  const statusClass =
    route.status === 'scheduled_preview'
      ? 'shuttle-status-pill--scheduled'
      : route.status === 'limited_preview'
        ? 'shuttle-status-pill--limited'
        : 'shuttle-status-pill--unavailable'

  return (
    <article className="shuttle-card">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-700">
              <BusIcon size={20} aria-hidden />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              {route.code}
            </span>
          </div>
          <span className={cn('shuttle-status-pill', statusClass)}>{route.statusLabel}</span>
        </div>

        <h2 className="mt-4 fs-h6 font-semibold text-ink-900">
          <Link href={route.href} className="hover:text-brand-700">
            {route.name}
          </Link>
        </h2>

        <dl className="mt-3 space-y-1.5 text-xs text-ink-700">
          <div className="flex items-start gap-1.5">
            <MapPinIcon size={14} className="mt-0.5 shrink-0 text-brand-700" aria-hidden />
            <div>
              <dt className="sr-only">{isArabic ? 'نقطة الانطلاق والوجهة' : 'Origin and destination'}</dt>
              <dd>
                <strong>{isArabic ? 'من:' : 'From:'}</strong> {route.origin}
                <br />
                <strong>{isArabic ? 'إلى:' : 'To:'}</strong> {route.destination}
              </dd>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
            <div className="inline-flex items-center gap-1">
              <ClockIcon size={14} className="text-brand-700" aria-hidden />
              <dt className="sr-only">{isArabic ? 'المدة' : 'Duration'}</dt>
              <dd>{route.durationLabel}</dd>
            </div>
            <div>
              <dt className="sr-only">{isArabic ? 'التكرار' : 'Frequency'}</dt>
              <dd>{route.frequencyLabel}</dd>
            </div>
          </div>
        </dl>

        <p className="mt-3 text-sm leading-relaxed text-ink-500">{route.summary}</p>

        {/* Synthetic schedule preview slots (no live seat availability claims) */}
        {route.schedulePreview.length > 0 ? (
          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              {isArabic ? 'معاينة أوقات المغادرة (تجريبي)' : 'Schedule preview (mock)'}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {route.schedulePreview.slice(0, 3).map((slot) => (
                <span key={slot.time} className="shuttle-card__slot">
                  {slot.time}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs font-medium text-ink-500">
            {isArabic
              ? 'لا توجد أوقات مغادرة متاحة في المعاينة الحالية.'
              : 'No preview departures currently listed for this corridor.'}
          </p>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-line-100 pt-4">
        <div>
          <span className="block text-[11px] font-medium text-ink-500">
            {isArabic ? 'أجرة استرشادية (تجريبية)' : 'Indicative mock fare'}
          </span>
          <strong className="inline-flex items-center gap-1 text-base font-bold text-ink-900">
            <DirhamIcon size={12} aria-hidden />
            <span>{route.indicativeFareAed.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
          </strong>
        </div>

        <Link
          href={route.href}
          className="inline-flex items-center gap-1.5 rounded-full border border-brand-700 px-3.5 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-700 hover:text-white"
        >
          <span>{isArabic ? 'تفاصيل المسار' : 'Route details'}</span>
          <ArrowRightIcon size={13} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </Link>
      </div>
    </article>
  )
}

export default function ShuttleDiscoveryPage({
  locale,
  isMockData,
  activeQuery,
  result,
  adapterError,
}: ShuttleDiscoveryProps) {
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
      if (url.startsWith('/services/shuttle') || url.startsWith('/ar/services/shuttle')) {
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

  const { region, direction } = activeQuery

  function updateQuery(next: Record<string, string | undefined>) {
    const merged: Record<string, string> = {}
    const current: Record<string, string | undefined> = {
      region: region !== 'all' ? region : undefined,
      direction: direction !== 'all' ? direction : undefined,
      q: activeQuery.q || undefined,
      ...next,
    }
    for (const [key, val] of Object.entries(current)) {
      if (val && val.trim() !== '') merged[key] = val
    }
    void router.replace({ pathname: '/services/shuttle', query: merged }, undefined, {
      scroll: false,
    })
  }

  function handleSearchChange(value: string) {
    setSearchInput(value)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => {
      updateQuery({ q: value.trim() || undefined })
    }, 250)
  }

  function resetFilters() {
    setSearchInput('')
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    void router.replace({ pathname: '/services/shuttle' }, undefined, { scroll: false })
  }

  function handleRetry() {
    void router.replace(router.asPath, undefined, { scroll: false })
  }

  const hasActiveFilters =
    region !== 'all' || direction !== 'all' || Boolean(activeQuery.q.trim())

  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError
  const pageTitle = isArabic
    ? 'حافلة المطار إكسبريس — استكشاف المسارات | مطار زايد الدولي'
    : 'Airport Express Shuttle Discovery — Zayed International Airport (AUH)'
  const pageDescription = isArabic
    ? 'استكشف مسارات حافلات مطار زايد الدولي إلى دبي وأبوظبي وجزيرة ياس مع معاينة الجداول والأجرة الاسترشادية.'
    : 'Explore Zayed International Airport shuttle corridors connecting Terminal A with Dubai, Abu Dhabi City, and Yas Island.'

  const items = result?.items ?? []
  const regions = result?.regions ?? []
  const totalAvailable = result?.totalAvailableRoutes ?? 0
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

      <section className="shuttle-hero">
        <Container>
          <Breadcrumb
            tone="onDark"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'حافلة المطار إكسبريس' : 'Airport Shuttle' },
            ]}
          />
          <Typography variant="h1" as="h1" className="mt-4 text-white">
            {isArabic ? 'حافلة المطار إكسبريس' : 'Airport Express Shuttle'}
          </Typography>
          <p className="mt-2 max-w-2xl fs-body-md text-white/85">
            {isArabic
              ? 'استكشف مسارات الحافلات بين مبنى المسافرين A ودبي ومدينة أبوظبي وجزيرة ياس. الجداول والأجور المعروضة بيانات تجريبية استرشادية ولا تمثل توفر المقاعد المباشر.'
              : 'Explore direct shuttle routes connecting Terminal A with Dubai, Abu Dhabi City, and Yas Island. Schedules and fares shown are synthetic previews and do not represent live seat availability.'}
          </p>
        </Container>
      </section>

      {isMockData ? (
        <div className="zayed-mock-banner" role="note">
          <Container className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {isArabic
                ? 'معاينة استكشاف مسارات الحافلات ببيانات تجريبية (بدون حجز أو دفع أو توفر مقاعد مباشر) — بانتظار عقود المرحلة 4.'
                : 'Synthetic shuttle discovery preview (no reservations, payment, or live seat availability) — pending Phase 4 booking contracts.'}
            </span>
            <span className="font-semibold text-brand-700">
              {isArabic ? 'بيانات تجريبية استرشادية' : 'Synthetic Mock Data'}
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
              {/* Region filter pills */}
              <div
                className="flex flex-wrap items-center gap-2.5"
                role="group"
                aria-label={isArabic ? 'تصفية حسب الوجهة' : 'Filter by destination region'}
              >
                <button
                  type="button"
                  aria-pressed={region === 'all'}
                  onClick={() => updateQuery({ region: undefined })}
                  className={cn('catalog-pill', region === 'all' && 'is-active')}
                >
                  <span>{isArabic ? 'جميع المسارات' : 'All routes'}</span>
                  <span className="text-xs opacity-80">({totalAvailable})</span>
                </button>
                {regions.map((facet) => (
                  <button
                    key={facet.id}
                    type="button"
                    aria-pressed={region === facet.id}
                    onClick={() => updateQuery({ region: facet.id })}
                    className={cn('catalog-pill', region === facet.id && 'is-active')}
                  >
                    <span>{facet.label}</span>
                    <span className="text-xs opacity-80">({facet.count})</span>
                  </button>
                ))}
              </div>

              {/* Search + Direction filter */}
              <div className="shuttle-controls mt-5">
                <div>
                  <label
                    htmlFor="shuttle-search"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                  >
                    {isArabic ? 'بحث في مسارات الحافلات' : 'Search shuttle routes'}
                  </label>
                  <div className="relative">
                    <SearchIcon
                      size={16}
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-ink-500"
                    />
                    <input
                      id="shuttle-search"
                      type="search"
                      value={searchInput}
                      onChange={(event) => handleSearchChange(event.target.value)}
                      placeholder={
                        isArabic
                          ? 'ابحث بالوجهة أو المحطة أو رمز المسار...'
                          : 'Search by destination, stop, or route code...'
                      }
                      className="catalog-input ps-9 pe-9"
                    />
                    {searchInput ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('')
                          if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
                          updateQuery({ q: undefined })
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
                    htmlFor="shuttle-direction"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                  >
                    {isArabic ? 'اتجاه الرحلة' : 'Travel direction'}
                  </label>
                  <select
                    id="shuttle-direction"
                    value={direction}
                    onChange={(event) =>
                      updateQuery({
                        direction: event.target.value === 'all' ? undefined : event.target.value,
                      })
                    }
                    className="catalog-select"
                  >
                    <option value="all">{isArabic ? 'جميع الاتجاهات' : 'All directions'}</option>
                    <option value="from_airport">
                      {isArabic ? 'من مبنى المسافرين A' : 'From Terminal A'}
                    </option>
                    <option value="to_airport">
                      {isArabic ? 'إلى مبنى المسافرين A' : 'To Terminal A'}
                    </option>
                    <option value="bidirectional">
                      {isArabic ? 'كلا الاتجاهين' : 'Both Directions'}
                    </option>
                  </select>
                </div>
              </div>

              {/* Summary + reset */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-700" role="status" aria-live="polite">
                  {items.length === 0
                    ? isArabic
                      ? 'لا توجد مسارات مطابقة'
                      : '0 shuttle routes found'
                    : isArabic
                      ? `عرض ${items.length} من أصل ${totalAvailable} مسار`
                      : `Showing ${items.length} of ${totalAvailable} shuttle routes`}
                </p>

                {hasActiveFilters ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                    {isArabic ? 'إعادة تعيين الفلاتر' : 'Reset filters'}
                  </Button>
                ) : null}
              </div>

              {/* Cards / States */}
              <div className="mt-6">
                {isLoading ? (
                  <StatePanel
                    variant="loading"
                    title={isArabic ? 'جارٍ تحميل مسارات الحافلات…' : 'Loading shuttle routes…'}
                  />
                ) : items.length === 0 ? (
                  <StatePanel
                    variant="empty"
                    title={isArabic ? 'لم يتم العثور على مسارات مطابقة' : 'No matching shuttle routes'}
                    description={
                      isArabic
                        ? 'جرّب تغيير الوجهة أو اتجاه الرحلة أو كلمات البحث.'
                        : 'Try adjusting your destination region, travel direction, or search terms.'
                    }
                    actionLabel={isArabic ? 'عرض جميع المسارات' : 'Show all routes'}
                    onAction={resetFilters}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {items.map((route) => (
                      <ShuttleRouteCard key={route.slug} route={route} isArabic={isArabic} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </Container>
      </section>
    </>
  )
}
