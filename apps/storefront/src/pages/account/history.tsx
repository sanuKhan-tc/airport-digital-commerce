import { useEffect, useRef, useState } from 'react'
import type { GetServerSideProps } from 'next'
import { useRouter } from 'next/router'
import { CloseIcon, DirhamIcon, SearchIcon } from '@/components/icons'
import styles from '@/components/storefront/AccountFoundation.module.scss'
import { AccountShell } from '@/components/storefront/AccountShell'
import { Button } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_ACCOUNT_TIMEOUT_MS,
  getCustomerAccountAdapter,
  type AccountAdapterErrorDetail,
  type AccountHistoryKind,
  type AccountHistoryPage,
} from '@/lib/adapters/account-adapter'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../packages/contracts/src/airport'

type ActiveHistoryQuery = {
  kind: AccountHistoryKind | 'all'
  q: string
}

type AccountHistoryPageProps = {
  locale: Locale
  activeQuery: ActiveHistoryQuery
  history: AccountHistoryPage | null
  adapterError: AccountAdapterErrorDetail | null
}

const VALID_KINDS: readonly AccountHistoryKind[] = [
  'retail_order',
  'lounge_booking',
  'shuttle_booking',
]

function parseString(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw : ''
}

function parseKind(value: string | string[] | undefined): AccountHistoryKind | 'all' {
  const raw = parseString(value)
  return VALID_KINDS.includes(raw as AccountHistoryKind) ? (raw as AccountHistoryKind) : 'all'
}

export const getServerSideProps: GetServerSideProps<AccountHistoryPageProps> = async ({
  locale,
  query,
  res,
}) => {
  res.setHeader('Cache-Control', 'private, no-store')
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const adapter = getCustomerAccountAdapter()
  const timeoutMs = Number(process.env.ACCOUNT_TIMEOUT_MS) || DEFAULT_ACCOUNT_TIMEOUT_MS

  const activeQuery: ActiveHistoryQuery = {
    kind: parseKind(query.kind),
    q: parseString(query.q),
  }

  const result = await adapter.listOrderAndBookingHistory(
    activeLocale,
    {
      kind: activeQuery.kind,
      q: activeQuery.q || undefined,
    },
    { timeoutMs },
  )

  if (!result.ok) {
    return {
      props: {
        locale: activeLocale,
        activeQuery,
        history: null,
        adapterError: result.error,
      },
    }
  }

  return {
    props: {
      locale: activeLocale,
      activeQuery,
      history: result.data,
      adapterError: null,
    },
  }
}

export default function AccountHistoryPage({
  locale,
  activeQuery,
  history,
  adapterError,
}: AccountHistoryPageProps) {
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
      if (url.startsWith('/account/history') || url.startsWith('/ar/account/history')) {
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

  function updateQuery(next: Record<string, string | undefined>) {
    const merged: Record<string, string> = {}
    const current: Record<string, string | undefined> = {
      kind: activeQuery.kind !== 'all' ? activeQuery.kind : undefined,
      q: activeQuery.q || undefined,
      ...next,
    }
    for (const [k, v] of Object.entries(current)) {
      if (v && v.trim() !== '') merged[k] = v
    }
    void router.replace({ pathname: '/account/history', query: merged }, undefined, {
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
    void router.replace({ pathname: '/account/history' }, undefined, { scroll: false })
  }

  const counts = history?.countsByKind ?? {
    all: 0,
    retail_order: 0,
    lounge_booking: 0,
    shuttle_booking: 0,
  }
  const items = history?.items ?? []

  const filterPills: { id: AccountHistoryKind | 'all'; label: string; count: number }[] = [
    { id: 'all', label: isArabic ? 'الكل' : 'All', count: counts.all },
    {
      id: 'retail_order',
      label: isArabic ? 'طلبات السوق الحرة' : 'Duty-Free Orders',
      count: counts.retail_order,
    },
    {
      id: 'lounge_booking',
      label: isArabic ? 'حجوزات الصالات' : 'Lounge Bookings',
      count: counts.lounge_booking,
    },
    {
      id: 'shuttle_booking',
      label: isArabic ? 'حجوزات الحافلة' : 'Shuttle Bookings',
      count: counts.shuttle_booking,
    },
  ]

  return (
    <AccountShell
      locale={locale}
      activeSection="history"
      isMockData={!adapterError}
      breadcrumbLabel={isArabic ? 'سجل الطلبات والحجوزات' : 'Orders & Bookings'}
      pageTitle={
        isArabic
          ? 'سجل الطلبات والحجوزات — مطار زايد الدولي (AUH)'
          : 'Order & Booking History — Zayed International Airport (AUH)'
      }
      heading={isArabic ? 'سجل الطلبات والحجوزات' : 'Order & Booking History'}
      subtitle={
        isArabic
          ? 'معاينة موحدة لطلبات السوق الحرة وحجوزات الصالات والحافلات ضمن مطار زايد الدولي.'
          : 'Unified synthetic preview of Duty-Free orders, Lounge bookings, and Shuttle bookings at AUH.'
      }
    >
      {adapterError ? (
        <StatePanel
          variant="error"
          title={
            adapterError.code === 'IDENTITY_CONTRACT_NOT_VERIFIED'
              ? isArabic
                ? 'سجل الطلبات الحي بانتظار عقد الهوية'
                : 'Live order history pending Phase 5 contract'
              : isArabic
                ? 'تعذر تحميل سجل الطلبات'
                : 'Order & booking history unavailable'
          }
          description={adapterError.message}
        />
      ) : (
        <div className={styles.card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={isArabic ? 'تصفية حسب النوع' : 'Filter by record type'}
            >
              {filterPills.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={activeQuery.kind === pill.id}
                  onClick={() => updateQuery({ kind: pill.id === 'all' ? undefined : pill.id })}
                  className={cn('catalog-pill', activeQuery.kind === pill.id && 'is-active')}
                >
                  <span>{pill.label}</span>
                  <span className="text-xs opacity-80">({pill.count})</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="account-history-search"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500"
            >
              {isArabic ? 'بحث برقم الطلب أو الخدمة' : 'Search by order reference or service'}
            </label>
            <div className="relative">
              <SearchIcon
                size={16}
                aria-hidden
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 text-ink-500"
              />
              <input
                id="account-history-search"
                type="search"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={
                  isArabic
                    ? 'مثال: AUH-MOCK أو صالة اللؤلؤة...'
                    : 'e.g. AUH-MOCK or Pearl Lounge...'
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

          <div className="mt-5 space-y-3">
            {isLoading ? (
              <StatePanel
                variant="loading"
                title={isArabic ? 'جارٍ تحميل السجل…' : 'Loading history…'}
              />
            ) : items.length === 0 ? (
              <StatePanel
                variant="empty"
                title={isArabic ? 'لا توجد سجلات مطابقة' : 'No matching orders or bookings'}
                description={
                  isArabic
                    ? 'جرّب تغيير الفلتر أو مسح نص البحث.'
                    : 'Try changing the category filter or clearing your search query.'
                }
                actionLabel={isArabic ? 'عرض جميع السجلات' : 'Show all records'}
                onAction={resetFilters}
              />
            ) : (
              items.map((item) => (
                <article
                  key={item.id}
                  data-testid="account-history-item"
                  data-history-kind={item.kind}
                  className={styles.historyCard}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                        {item.kindLabel} · {item.orderNumber} · {item.dateLabel}
                      </p>
                      <Typography variant="h6" as="h2" className="mt-1 text-ink-900">
                        {item.title}
                      </Typography>
                      <p className="mt-1 text-sm text-ink-700">{item.summary}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span
                        className={cn(
                          styles.statusPill,
                          item.status === 'preview_confirmed' && styles.statusConfirmed,
                          item.status === 'preview_completed' && styles.statusCompleted,
                          item.status === 'preview_cancelled' && styles.statusCancelled,
                        )}
                      >
                        {item.statusLabel}
                      </span>
                      <strong className="inline-flex items-center gap-1 text-base font-bold text-ink-900">
                        <DirhamIcon size={13} aria-hidden />
                        <span>
                          {item.indicativeTotalAed.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}
                        </span>
                      </strong>
                    </div>
                  </div>
                  <p className="mt-2.5 border-t border-line-100 pt-2 text-xs text-ink-500">
                    {item.policyNotice}
                  </p>
                </article>
              ))
            )}
          </div>

          {(activeQuery.kind !== 'all' || Boolean(activeQuery.q.trim())) && items.length > 0 ? (
            <div className="mt-4">
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                {isArabic ? 'إعادة تعيين الفلاتر' : 'Reset filters'}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </AccountShell>
  )
}
