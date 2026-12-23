import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { ArrowRightIcon, BusIcon, ClockIcon, DirhamIcon, MapPinIcon } from '@/components/icons'
import { ShuttleSelectionPreview } from '@/components/storefront/ShuttleSelectionPreview'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_SHUTTLE_TIMEOUT_MS,
  getShuttleDiscoveryAdapter,
  type ShuttleAdapterErrorDetail,
  type ShuttleRoute,
} from '@/lib/adapters/shuttle-adapter'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'
import type { Locale } from '../../../../../../packages/contracts/src/airport'

type ShuttleRouteDetailProps = {
  locale: Locale
  isMockData: boolean
  route: ShuttleRoute | null
  otherRoutes: ShuttleRoute[]
  adapterError: ShuttleAdapterErrorDetail | null
}

export const getServerSideProps: GetServerSideProps<ShuttleRouteDetailProps> = async ({
  params,
  locale,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const slug = typeof params?.slug === 'string' ? params.slug : ''
  const adapter = getShuttleDiscoveryAdapter()
  const timeoutMs = Number(process.env.SHUTTLE_TIMEOUT_MS) || DEFAULT_SHUTTLE_TIMEOUT_MS

  const routeResult = await adapter.getRouteBySlug(activeLocale, slug, { timeoutMs })
  if (routeResult.isMockData || !routeResult.ok) {
    res.setHeader('Cache-Control', 'private, no-store')
  }

  if (!routeResult.ok) {
    return {
      props: {
        locale: activeLocale,
        isMockData: routeResult.isMockData,
        route: null,
        otherRoutes: [],
        adapterError: routeResult.error,
      },
    }
  }

  if (!routeResult.data) {
    return { notFound: true }
  }

  const listResult = await adapter.listRoutes(activeLocale, {}, { timeoutMs })
  const otherRoutes = listResult.ok
    ? listResult.data.items.filter((item) => item.slug !== routeResult.data!.slug).slice(0, 3)
    : []

  return {
    props: {
      locale: activeLocale,
      isMockData: routeResult.isMockData,
      route: routeResult.data,
      otherRoutes,
      adapterError: null,
    },
  }
}

export default function ShuttleRouteDetailPage({
  locale,
  isMockData,
  route,
  otherRoutes,
  adapterError,
}: ShuttleRouteDetailProps) {
  const isArabic = locale === 'ar'
  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError

  if (adapterError || !route) {
    const isTimeout = adapterError?.code === 'TIMEOUT'
    const title = isTimeout
      ? isArabic
        ? 'انتهت مهلة تحميل المسار'
        : 'Shuttle route request timed out'
      : isArabic
        ? 'المسار غير متوفر حالياً'
        : 'Shuttle route temporarily unavailable'
    const description = isTimeout
      ? isArabic
        ? 'استغرقت خدمة الحافلات وقتاً أطول من المعتاد. يرجى المحاولة لاحقاً.'
        : 'The shuttle service timed out while loading this route. Please try again.'
      : isArabic
        ? 'تعذر تحميل تفاصيل هذا المسار حالياً. يمكنك تصفح جميع المسارات.'
        : 'This shuttle route could not be loaded right now. Browse all shuttle corridors instead.'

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
                href="/services/shuttle"
                icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
              >
                {isArabic ? 'العودة إلى مسارات الحافلات' : 'Back to Airport Shuttle'}
              </LinkButton>
            </div>
          </Container>
        </section>
      </>
    )
  }

  const statusClass =
    route.status === 'scheduled_preview'
      ? 'shuttle-status-pill--scheduled'
      : route.status === 'limited_preview'
        ? 'shuttle-status-pill--limited'
        : 'shuttle-status-pill--unavailable'

  const pageTitle = isArabic
    ? `${route.name} | حافلة المطار إكسبريس — مطار زايد الدولي`
    : `${route.name} | Airport Express Shuttle — Zayed International Airport`

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={route.summary} />
        <meta name="robots" content={isIndexable ? 'index, follow' : 'noindex, nofollow'} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={route.summary} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      </Head>

      <section className="pdp-shell bg-surface">
        <Container>
          <Breadcrumb
            tone="onLight"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'حافلة المطار إكسبريس' : 'Airport Shuttle', href: '/services/shuttle' },
              { label: route.name },
            ]}
          />

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
              <BusIcon size={14} aria-hidden />
              {route.code}
            </span>
            <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-ink-700">
              {route.directionLabel}
            </span>
            <span role="status" className={cn('shuttle-status-pill', statusClass)}>
              {route.statusLabel}
            </span>
          </div>

          <Typography variant="h2" as="h1" className="mt-3 text-ink-900">
            {route.name}
          </Typography>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-700 sm:text-base">
            {route.summary}
          </p>

          <div className="shuttle-detail-grid">
            {/* Left column: Schedule preview & Stops */}
            <div className="space-y-6">
              <div>
                <Typography variant="h5" as="h2" className="text-ink-900">
                  {isArabic ? 'معاينة جدول الرحلات (تجريبي)' : 'Schedule Preview (Mock)'}
                </Typography>
                <p className="mt-1 text-xs text-ink-500">
                  {isArabic
                    ? 'الأوقات التالية استرشادية فقط ولا تعكس توفر المقاعد المباشر.'
                    : 'Sample departure times for discovery preview only — live seat availability is not connected.'}
                </p>

                {route.schedulePreview.length === 0 ? (
                  <div className="mt-3">
                    <StatePanel
                      variant="empty"
                      title={
                        isArabic
                          ? 'الجدول غير متوفر مؤقتاً لهذا المسار'
                          : 'Schedule preview temporarily unavailable'
                      }
                      description={
                        isArabic
                          ? 'هذا المسار معروض كغير متوفر مؤقتاً في بيانات المعاينة التجريبية.'
                          : 'This corridor is currently marked unavailable in the synthetic preview dataset.'
                      }
                    />
                  </div>
                ) : (
                  <div className="shuttle-table-wrap mt-3">
                    <table className="shuttle-table">
                      <thead>
                        <tr>
                          <th scope="col">{isArabic ? 'وقت المغادرة' : 'Departure'}</th>
                          <th scope="col">{isArabic ? 'موقف الصعود' : 'Boarding bay'}</th>
                          <th scope="col">{isArabic ? 'ملاحظات الخدمة' : 'Service note'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {route.schedulePreview.map((slot) => (
                          <tr key={slot.time}>
                            <td className="font-semibold text-ink-900">{slot.time}</td>
                            <td>{slot.boardingBay}</td>
                            <td className="text-ink-500">{slot.serviceNote}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <Typography variant="h5" as="h2" className="text-ink-900">
                  {isArabic ? 'المحطات ونقاط الصعود والنزول' : 'Stops & Boarding Points'}
                </Typography>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-line-200 bg-surface-muted p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                      {isArabic ? 'نقطة الصعود' : 'Pickup point'}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-ink-900">{route.pickupPoint}</dd>
                  </div>
                  <div className="rounded-lg border border-line-200 bg-surface-muted p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                      {isArabic ? 'نقطة النزول' : 'Drop-off point'}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-ink-900">{route.dropoffPoint}</dd>
                  </div>
                </dl>

                <ol className="mt-4 space-y-2 border-s-2 border-brand-200 ps-4 text-sm text-ink-700">
                  {route.stops.map((stop, index) => (
                    <li key={stop} className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                        {index + 1}
                      </span>
                      <span>{stop}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <ShuttleSelectionPreview locale={locale} route={route} isMockData={isMockData} />
            </div>

            {/* Right column: Indicative fare & Route summary */}
            <aside className="rounded-xl border border-line-200 bg-surface-muted p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                {isArabic ? 'الأجرة الاسترشادية (تجريبية)' : 'Indicative Mock Fare'}
              </p>
              <p className="mt-2 inline-flex items-baseline gap-1.5 text-3xl font-bold text-ink-900">
                <DirhamIcon size={20} aria-hidden />
                <span>{route.indicativeFareAed.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
                <span className="text-sm font-normal text-ink-500">
                  / {isArabic ? 'للمسافر' : 'passenger'}
                </span>
              </p>

              <dl className="mt-5 divide-y divide-line-200 text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-ink-500">
                    <ClockIcon size={14} aria-hidden />
                    {isArabic ? 'مدة الرحلة' : 'Duration'}
                  </dt>
                  <dd className="font-semibold text-ink-900">{route.durationLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-ink-500">{isArabic ? 'التكرار' : 'Frequency'}</dt>
                  <dd className="font-semibold text-ink-900">{route.frequencyLabel}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-ink-500">{isArabic ? 'ساعات التشغيل' : 'Operating hours'}</dt>
                  <dd className="font-semibold text-ink-900">{route.operatingHours}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-ink-500">
                    <MapPinIcon size={14} aria-hidden />
                    {isArabic ? 'المنطقة' : 'Region'}
                  </dt>
                  <dd className="font-semibold text-ink-900">{route.regionLabel}</dd>
                </div>
              </dl>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {isArabic ? 'المزايا على متن الحافلة' : 'Onboard amenities'}
                </p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {route.amenities.map((amenity) => (
                    <li
                      key={amenity}
                      className="rounded-full border border-line-200 bg-surface px-2.5 py-1 text-xs font-medium text-ink-700"
                    >
                      {amenity}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                role="note"
                className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-3.5 text-xs leading-relaxed text-brand-900"
              >
                {route.disclaimer}
              </div>

              <div className="mt-5 space-y-2.5">
                <a
                  href="#shuttle-selection-preview"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  {isArabic ? 'معاينة اختيار الرحلة' : 'Preview shuttle selection'}
                </a>
                <LinkButton
                  href="/services/shuttle"
                  variant="outline"
                  fullWidth
                  icon={<ArrowRightIcon size={15} className={cn(isArabic && 'rotate-180')} />}
                >
                  {isArabic ? 'عرض جميع مسارات الحافلات' : 'Explore all shuttle routes'}
                </LinkButton>
              </div>
            </aside>
          </div>
        </Container>
      </section>

      {otherRoutes.length > 0 ? (
        <section className="bg-surface-band py-10 sm:py-12">
          <Container>
            <Typography variant="h5" as="h2" className="text-ink-900">
              {isArabic ? 'مسارات حافلات أخرى' : 'Other Shuttle Corridors'}
            </Typography>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {otherRoutes.map((item) => (
                <Link
                  key={item.slug}
                  href={item.href}
                  className="flex flex-col justify-between rounded-xl border border-line-200 bg-surface p-4 transition-colors hover:border-brand-500"
                >
                  <div>
                    <span className="text-xs font-semibold text-brand-700">{item.code}</span>
                    <p className="mt-1 text-sm font-semibold text-ink-900">{item.name}</p>
                    <p className="mt-1 text-xs text-ink-500">
                      {item.durationLabel} · {item.frequencyLabel}
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                    {isArabic ? 'تفاصيل المسار' : 'Route details'}
                    <ArrowRightIcon size={12} className={cn(isArabic && 'rotate-180')} aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  )
}
