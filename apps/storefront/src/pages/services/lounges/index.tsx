import { useEffect, useRef, useState } from 'react'
import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { CloseIcon, SearchIcon } from '@/components/icons'
import { LoungeCard } from '@/components/storefront/LoungeCard'
import styles from '@/components/storefront/LoungeDiscovery.module.scss'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_LOUNGE_TIMEOUT_MS,
  getLoungeDiscoveryAdapter,
  type LoungeAdapterErrorDetail,
  type LoungeAdapterMode,
  type LoungeAmenityId,
  type LoungeConcourseId,
  type LoungeDirectoryPage,
  type LoungeZoneId,
} from '@/lib/adapters/lounge-adapter'
import { cn } from '@/lib/cn'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import type { Locale } from '../../../../../../packages/contracts/src/airport'

type ActiveLoungeQuery = {
  q: string
  zone: LoungeZoneId | 'all'
  concourse: LoungeConcourseId | 'all'
  amenity: LoungeAmenityId | 'all'
}

type LoungeDiscoveryPageProps = {
  locale: Locale
  adapterMode: LoungeAdapterMode
  isMockData: boolean
  activeQuery: ActiveLoungeQuery
  directory: LoungeDirectoryPage | null
  adapterError: LoungeAdapterErrorDetail | null
}

const VALID_ZONES: readonly LoungeZoneId[] = ['departures', 'arrivals', 'transit']
const VALID_CONCOURSES: readonly LoungeConcourseId[] = [
  'concourse-a',
  'concourse-b',
  'concourse-c',
  'concourse-d',
  'landside-arrivals',
]
const VALID_AMENITIES: readonly LoungeAmenityId[] = [
  'wifi',
  'dining',
  'showers',
  'quiet-zones',
  'family-area',
  'business-center',
  'prayer-room',
  'spa',
  'accessible',
]

function parseString(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw : ''
}

function parseZone(value: string | string[] | undefined): LoungeZoneId | 'all' {
  const raw = parseString(value)
  return VALID_ZONES.includes(raw as LoungeZoneId) ? (raw as LoungeZoneId) : 'all'
}

function parseConcourse(value: string | string[] | undefined): LoungeConcourseId | 'all' {
  const raw = parseString(value)
  return VALID_CONCOURSES.includes(raw as LoungeConcourseId)
    ? (raw as LoungeConcourseId)
    : 'all'
}

function parseAmenity(value: string | string[] | undefined): LoungeAmenityId | 'all' {
  const raw = parseString(value)
  return VALID_AMENITIES.includes(raw as LoungeAmenityId) ? (raw as LoungeAmenityId) : 'all'
}

function getErrorCopy(error: LoungeAdapterErrorDetail, isArabic: boolean) {
  if (error.code === 'TIMEOUT') {
    return {
      title: isArabic ? 'انتهت مهلة تحميل الصالات' : 'Lounge directory request timed out',
      description: isArabic
        ? 'استغرقت خدمة استكشاف الصالات وقتاً أطول من المعتاد. يرجى المحاولة مرة أخرى.'
        : 'The lounge discovery service took too long to respond. Please try again.',
    }
  }
  if (error.code === 'CONTRACT_NOT_VERIFIED') {
    return {
      title: isArabic ? 'تكامل الصالات المباشر قيد التفعيل' : 'Live lounge integration pending',
      description: isArabic
        ? 'بانتظار اعتماد عقود بيانات الصالات ومخطط الواجهة الخلفية للبيئة المستهدفة.'
        : 'Live lounge reads require verified CMS/GraphQL schemas and approved Phase 4 service contracts.',
    }
  }
  return {
    title: isArabic ? 'تعذر تحميل دليل الصالات' : 'Lounge directory temporarily unavailable',
    description: isArabic
      ? 'خدمة استكشاف الصالات غير متوفرة حالياً. يرجى المحاولة لاحقاً.'
      : 'The lounge discovery service is temporarily unavailable. Please try again shortly.',
  }
}

export const getServerSideProps: GetServerSideProps<LoungeDiscoveryPageProps> = async ({
  locale,
  query,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getLoungeDiscoveryAdapter()
  const timeoutMs = Number(process.env.LOUNGE_TIMEOUT_MS) || DEFAULT_LOUNGE_TIMEOUT_MS

  const activeQuery: ActiveLoungeQuery = {
    q: parseString(query.q),
    zone: parseZone(query.zone),
    concourse: parseConcourse(query.concourse),
    amenity: parseAmenity(query.amenity),
  }

  const result = await adapter.listLounges(
    activeLocale,
    {
      q: activeQuery.q || undefined,
      zone: activeQuery.zone,
      concourse: activeQuery.concourse,
      amenity: activeQuery.amenity,
    },
    { timeoutMs },
  )

  if (result.isMockData || !result.ok) {
    res.setHeader('Cache-Control', 'private, no-store')
  }

  if (!result.ok) {
    return {
      props: {
        locale: activeLocale,
        adapterMode: adapter.mode,
        isMockData: result.isMockData,
        activeQuery,
        directory: null,
        adapterError: result.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      adapterMode: adapter.mode,
      isMockData: result.isMockData,
      activeQuery,
      directory: result.data,
      adapterError: null,
    },
  }
}

export default function LoungeDiscoveryPage({
  locale,
  isMockData,
  activeQuery,
  directory,
  adapterError,
}: LoungeDiscoveryPageProps) {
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
      if (url.startsWith('/services/lounges') || url.startsWith('/ar/services/lounges')) {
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

  const { zone, concourse, amenity } = activeQuery

  function updateQuery(next: Record<string, string | undefined>) {
    const merged: Record<string, string> = {}
    const current: Record<string, string | undefined> = {
      q: activeQuery.q || undefined,
      zone: zone !== 'all' ? zone : undefined,
      concourse: concourse !== 'all' ? concourse : undefined,
      amenity: amenity !== 'all' ? amenity : undefined,
      ...next,
    }

    for (const [key, val] of Object.entries(current)) {
      if (val && val.trim() !== '') merged[key] = val
    }

    void router.replace({ pathname: '/services/lounges', query: merged }, undefined, {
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
    void router.replace({ pathname: '/services/lounges' }, undefined, { scroll: false })
  }

  function handleRetry() {
    void router.replace(router.asPath, undefined, { scroll: false })
  }

  const hasActiveFilters =
    zone !== 'all' ||
    concourse !== 'all' ||
    amenity !== 'all' ||
    Boolean(activeQuery.q.trim())

  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError
  const pageTitle = isArabic
    ? 'استكشاف صالات المطار — مطار زايد الدولي (AUH)'
    : 'Airport Lounge Discovery — Zayed International Airport (AUH)'
  const pageDescription = isArabic
    ? 'استكشف صالات مطار زايد الدولي في مبنى المسافرين A حسب الموقع وساعات العمل والمرافق المتوفرة.'
    : 'Explore Zayed International Airport lounges in Terminal A by location, opening hours, and amenities.'

  const zones = directory?.zones ?? []
  const concourses = directory?.concourses ?? []
  const amenities = directory?.amenities ?? []
  const items = directory?.items ?? []
  const totalItems = directory?.totalItems ?? 0
  const allZoneCount = zones.reduce((sum, item) => sum + item.count, 0)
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

      <section className={styles.hero}>
        <Container>
          <Breadcrumb
            tone="onDark"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'الصالات' : 'Lounges' },
            ]}
          />
          <Typography variant="h1" as="h1" className="mt-4 text-white">
            {isArabic ? 'صالات مطار زايد الدولي' : 'Airport Lounges'}
          </Typography>
          <p className="mt-2 max-w-2xl fs-body-md text-white/85">
            {isArabic
              ? 'استكشف صالات المغادرة والوصول والترانزيت في مبنى المسافرين A وتعرف على مواقعها وساعات عملها ومرافقها.'
              : 'Discover departures, arrivals, and transit lounges across Terminal A with location guidance, opening hours, and amenities.'}
          </p>
        </Container>
      </section>

      {isMockData ? (
        <div className="zayed-mock-banner" role="note">
          <Container className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {isArabic
                ? 'معاينة تجريبية لاستكشاف الصالات بدون حجز أو سعة مباشرة — التكامل الخلفي للمرحلة 4 قيد الاعتماد.'
                : 'Synthetic lounge discovery preview (no booking, checkout, or live availability) — Phase 4 backend contracts pending.'}
            </span>
            <span className="font-semibold text-brand-700">
              {isArabic ? 'بيانات تجريبية' : 'Synthetic Mock Data'}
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
              {/* Location zone pills */}
              <div
                className="flex flex-wrap items-center gap-2.5"
                role="group"
                aria-label={isArabic ? 'تصفية حسب منطقة السفر' : 'Filter by travel zone'}
              >
                <button
                  type="button"
                  aria-pressed={zone === 'all'}
                  onClick={() => updateQuery({ zone: undefined })}
                  className={cn('catalog-pill', zone === 'all' && 'is-active')}
                >
                  <span>{isArabic ? 'جميع المناطق' : 'All zones'}</span>
                  <span className="text-xs opacity-80">({allZoneCount})</span>
                </button>
                {zones.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={zone === item.id}
                    onClick={() => updateQuery({ zone: item.id })}
                    className={cn('catalog-pill', zone === item.id && 'is-active')}
                  >
                    <span>{item.label}</span>
                    <span className="text-xs opacity-80">({item.count})</span>
                  </button>
                ))}
              </div>

              {/* Search, Concourse, and Amenity filters */}
              <div className={cn(styles.controls, 'mt-5')}>
                <div>
                  <label
                    htmlFor="lounge-search"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                  >
                    {isArabic ? 'بحث في الصالات' : 'Search lounges'}
                  </label>
                  <div className="relative">
                    <SearchIcon
                      size={16}
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-ink-500"
                    />
                    <input
                      id="lounge-search"
                      type="search"
                      value={searchInput}
                      onChange={(event) => handleSearchChange(event.target.value)}
                      placeholder={
                        isArabic
                          ? 'ابحث بالاسم أو البوابة أو المرافق...'
                          : 'Search by lounge name, gate, or amenity...'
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
                    htmlFor="lounge-concourse"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                  >
                    {isArabic ? 'الموقع / المبنى' : 'Location / Concourse'}
                  </label>
                  <select
                    id="lounge-concourse"
                    value={concourse}
                    onChange={(event) =>
                      updateQuery({
                        concourse: event.target.value === 'all' ? undefined : event.target.value,
                      })
                    }
                    className="catalog-select"
                  >
                    <option value="all">{isArabic ? 'جميع المواقع' : 'All locations'}</option>
                    {concourses.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} ({item.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="lounge-amenity"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
                  >
                    {isArabic ? 'المرافق والخدمات' : 'Amenity'}
                  </label>
                  <select
                    id="lounge-amenity"
                    value={amenity}
                    onChange={(event) =>
                      updateQuery({
                        amenity: event.target.value === 'all' ? undefined : event.target.value,
                      })
                    }
                    className="catalog-select"
                  >
                    <option value="all">{isArabic ? 'جميع المرافق' : 'All amenities'}</option>
                    {amenities.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label} ({item.count})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Results summary + reset */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-700" role="status" aria-live="polite">
                  {totalItems === 0
                    ? isArabic
                      ? 'لا توجد صالات مطابقة'
                      : '0 lounges found'
                    : isArabic
                      ? `عرض ${totalItems} صالة`
                      : `Showing ${totalItems} ${totalItems === 1 ? 'lounge' : 'lounges'}`}
                </p>

                {hasActiveFilters ? (
                  <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                    {isArabic ? 'إعادة تعيين الفلاتر' : 'Reset filters'}
                  </Button>
                ) : null}
              </div>

              {/* Lounge Grid / States */}
              <div className="mt-6">
                {isLoading ? (
                  <StatePanel
                    variant="loading"
                    title={isArabic ? 'جارٍ تحميل الصالات…' : 'Loading lounges…'}
                  />
                ) : items.length === 0 ? (
                  <StatePanel
                    variant="empty"
                    title={isArabic ? 'لم يتم العثور على صالات مطابقة' : 'No matching lounges'}
                    description={
                      isArabic
                        ? 'جرّب تعديل منطقة السفر أو الموقع أو المرفق أو كلمات البحث.'
                        : 'Try adjusting your travel zone, location, amenity filter, or search terms.'
                    }
                    actionLabel={isArabic ? 'عرض جميع الصالات' : 'Show all lounges'}
                    onAction={resetFilters}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((lounge) => (
                      <LoungeCard key={lounge.slug} lounge={lounge} isArabic={isArabic} />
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
