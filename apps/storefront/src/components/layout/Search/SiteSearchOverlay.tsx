import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { ChevronRightIcon, CloseIcon, SearchIcon } from '@/components/icons'
import { primaryNavigation } from '@/data/navigation'
import { getCatalogProducts } from '@/lib/adapters/catalog-adapter'
import { getHomepageContentSync } from '@/lib/adapters/homepage-adapter'
import { useFocusTrap } from '@/lib/useFocusTrap'

export type SiteSearchOverlayProps = {
  open: boolean
  onClose: () => void
  initialQuery?: string
}

const AVAILABLE_QUICK_LINKS = primaryNavigation
  .flatMap((category) => category.items)
  .filter((item) => item.available)

/**
 * Accessible airport search dialog with keyboard focus containment and restoration.
 * Filters local mock products, shuttle routes, and implemented preview sections until
 * backend search APIs are approved.
 */
export function SiteSearchOverlay({ open, onClose, initialQuery = '' }: SiteSearchOverlayProps) {
  const inputId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { locale } = useRouter()
  const activeLocale = locale === 'ar' ? 'ar' : 'en'
  const isArabic = activeLocale === 'ar'
  const [query, setQuery] = useState(initialQuery)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useFocusTrap(mounted && open, dialogRef, inputRef)

  useEffect(() => {
    if (!open) return
    setQuery(initialQuery)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [open, initialQuery, onClose])

  const content = useMemo(() => getHomepageContentSync(activeLocale), [activeLocale])
  const catalogProducts = useMemo(() => getCatalogProducts(activeLocale), [activeLocale])
  const trimmed = query.trim().toLowerCase()

  const productHits = useMemo(() => {
    if (!trimmed) return catalogProducts.slice(0, 4)
    return catalogProducts.filter(
      (item) =>
        item.name.toLowerCase().includes(trimmed) ||
        item.brand.toLowerCase().includes(trimmed) ||
        item.sku.toLowerCase().includes(trimmed) ||
        item.category.toLowerCase().includes(trimmed),
    )
  }, [catalogProducts, trimmed])

  const shuttleHits = useMemo(() => {
    if (!trimmed) return content.shuttleServices
    return content.shuttleServices.filter(
      (item) =>
        item.route.toLowerCase().includes(trimmed) ||
        item.description.toLowerCase().includes(trimmed),
    )
  }, [content.shuttleServices, trimmed])

  const pageHits = useMemo(() => {
    if (!trimmed) return AVAILABLE_QUICK_LINKS
    return AVAILABLE_QUICK_LINKS.filter((item) => item.label.toLowerCase().includes(trimmed))
  }, [trimmed])

  if (!mounted || !open) return null

  const hasResults = productHits.length > 0 || shuttleHits.length > 0 || pageHits.length > 0

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="site-search is-open"
      role="dialog"
      aria-modal="true"
      aria-label={isArabic ? 'البحث في مطار زايد الدولي' : 'Search Zayed International Airport'}
    >
      <button
        type="button"
        className="site-search__backdrop"
        aria-label={isArabic ? 'إغلاق البحث' : 'Close search'}
        onClick={onClose}
        tabIndex={-1}
      />

      <div className="site-search__sheet">
        <div className="site-search__header">
          <label htmlFor={inputId} className="sr-only">
            {isArabic ? 'ابحث في الموقع' : 'Search airport products and services'}
          </label>
          <div className="site-search__input-wrap">
            <SearchIcon size={20} aria-hidden />
            <input
              id={inputId}
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={content.hero.searchPlaceholder}
              className="site-search__input"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="site-search__clear"
                aria-label={isArabic ? 'مسح البحث' : 'Clear search'}
              >
                <CloseIcon size={16} />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="site-search__close"
            aria-label={isArabic ? 'إغلاق' : 'Close'}
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="site-search__body">
          {!hasResults ? (
            <p className="py-8 text-center text-sm text-ink-500">
              {isArabic
                ? `لا توجد نتائج مطابقة لـ "${query}".`
                : `No mock products or services matched "${query}".`}
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {productHits.length > 0 ? (
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-500">
                    {isArabic ? 'منتجات السوق الحرة (بيانات تجريبية)' : 'Duty-Free Products (Mock)'}
                  </p>
                  <ul className="space-y-2">
                    {productHits.map((product) => (
                      <li key={product.id}>
                        <Link
                          href={product.href}
                          onClick={onClose}
                          className="flex items-center gap-3 rounded-lg border border-line-200 p-2.5 transition-colors hover:border-brand-500 hover:bg-brand-50"
                        >
                          <Image
                            src={product.image}
                            alt=""
                            width={48}
                            height={48}
                            className="h-12 w-12 rounded object-contain bg-surface-subtle p-1"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs text-ink-500">{product.brand}</p>
                            <p className="truncate text-sm font-semibold text-ink-900">{product.name}</p>
                            <p className="text-xs font-semibold text-brand-700">AED {product.price}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="space-y-6">
                {shuttleHits.length > 0 ? (
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-500">
                      {isArabic ? 'حافلات المطار إكسبريس (تجريبي)' : 'Airport Express Shuttles (Mock)'}
                    </p>
                    <ul className="space-y-2">
                      {shuttleHits.map((shuttle) => (
                        <li key={shuttle.id}>
                          <Link
                            href={shuttle.href}
                            onClick={onClose}
                            className="flex items-center justify-between gap-2 rounded-lg border border-line-200 p-3 text-sm transition-colors hover:border-brand-500 hover:bg-brand-50"
                          >
                            <div>
                              <p className="font-semibold text-ink-900">{shuttle.route}</p>
                              <p className="text-xs text-ink-500">
                                {shuttle.duration} · {shuttle.frequency}
                              </p>
                            </div>
                            <span className="shrink-0 text-xs font-semibold text-brand-700">
                              AED {shuttle.priceAed}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {pageHits.length > 0 ? (
                  <div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-500">
                      {isArabic ? 'أقسام الصفحة' : 'Preview Sections'}
                    </p>
                    <ul className="space-y-1.5">
                      {pageHits.map((hit) => (
                        <li key={hit.href + hit.label}>
                          <Link
                            href={hit.href}
                            onClick={onClose}
                            className="flex items-center justify-between rounded-md px-2.5 py-2 text-sm text-ink-700 transition-colors hover:bg-brand-50 hover:text-brand-700"
                          >
                            <span>{hit.label}</span>
                            <ChevronRightIcon size={14} aria-hidden />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
