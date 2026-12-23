import { useState } from 'react'
import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Image from 'next/image'
import { ArrowRightIcon, ClockTowerIcon, RouteIcon } from '@/components/icons'
import { LoungeCard } from '@/components/storefront/LoungeCard'
import styles from '@/components/storefront/LoungeDiscovery.module.scss'
import { LoungeSelectionPreview } from '@/components/storefront/LoungeSelectionPreview'
import { Breadcrumb } from '@/components/ui/Breadcrumb'
import { LinkButton } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'
import { StatePanel } from '@/components/ui/StatePanel'
import { Typography } from '@/components/ui/Typography'
import {
  DEFAULT_LOUNGE_TIMEOUT_MS,
  getLoungeDiscoveryAdapter,
  type LoungeAdapterErrorDetail,
  type LoungeDetail,
} from '@/lib/adapters/lounge-adapter'
import {
  formatIsoDateUtc,
  getDefaultPreviewDate,
  getMaxPreviewDate,
} from '@/lib/adapters/lounge-selection-adapter'
import { cn } from '@/lib/cn'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import type { Locale } from '../../../../../../packages/contracts/src/airport'

type LoungeDetailPageProps = {
  locale: Locale
  isMockData: boolean
  lounge: LoungeDetail | null
  relatedLounges: LoungeDetail[]
  adapterError: LoungeAdapterErrorDetail | null
  initialVisitDate: string
  minVisitDate: string
  maxVisitDate: string
}

export const getServerSideProps: GetServerSideProps<LoungeDetailPageProps> = async ({
  params,
  locale,
  res,
}) => {
  const activeLocale: Locale = locale === 'ar' ? 'ar' : 'en'
  const slug = typeof params?.slug === 'string' ? params.slug : ''
  const adapter = getLoungeDiscoveryAdapter()
  const timeoutMs = Number(process.env.LOUNGE_TIMEOUT_MS) || DEFAULT_LOUNGE_TIMEOUT_MS

  const now = new Date()
  const initialVisitDate = getDefaultPreviewDate(now)
  const minVisitDate = formatIsoDateUtc(now)
  const maxVisitDate = getMaxPreviewDate(now)

  const result = await adapter.getLoungeBySlug(activeLocale, slug, { timeoutMs })
  if (!result.ok) {
    res.setHeader('Cache-Control', 'private, no-store')
    return {
      props: {
        locale: activeLocale,
        isMockData: result.isMockData,
        lounge: null,
        relatedLounges: [],
        adapterError: result.error,
        initialVisitDate,
        minVisitDate,
        maxVisitDate,
      },
    }
  }

  if (!result.data) {
    return {
      notFound: true,
    }
  }

  if (result.isMockData) {
    res.setHeader('Cache-Control', 'private, no-store')
  }

  const relatedResult = await adapter.getRelatedLounges(activeLocale, result.data, 3, {
    timeoutMs,
  })

  return {
    props: {
      locale: activeLocale,
      isMockData: result.isMockData,
      lounge: result.data,
      relatedLounges: relatedResult.ok ? relatedResult.data : [],
      adapterError: null,
      initialVisitDate,
      minVisitDate,
      maxVisitDate,
    },
  }
}

export default function LoungeDetailPage({
  locale,
  isMockData,
  lounge,
  relatedLounges,
  adapterError,
  initialVisitDate,
  minVisitDate,
  maxVisitDate,
}: LoungeDetailPageProps) {
  const isArabic = locale === 'ar'
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const isIndexable = !isMockData && Boolean(SITE_URL) && !adapterError

  if (adapterError || !lounge) {
    const isTimeout = adapterError?.code === 'TIMEOUT'
    const isContractPending = adapterError?.code === 'CONTRACT_NOT_VERIFIED'
    const title = isTimeout
      ? isArabic
        ? 'انتهت مهلة تحميل تفاصيل الصالة'
        : 'Lounge request timed out'
      : isContractPending
        ? isArabic
          ? 'تكامل الصالات المباشر قيد التفعيل'
          : 'Live lounge integration pending'
        : isArabic
          ? 'تفاصيل الصالة غير متوفرة حالياً'
          : 'Lounge temporarily unavailable'
    const description = isTimeout
      ? isArabic
        ? 'استغرقت خدمة استكشاف الصالات وقتاً أطول من المعتاد. يرجى المحاولة لاحقاً.'
        : 'The lounge service timed out while loading this lounge. Please try again.'
      : isContractPending
        ? isArabic
          ? 'بانتظار اعتماد عقود بيانات الصالات ومخطط الواجهة الخلفية للبيئة المستهدفة.'
          : 'Live lounge reads require verified CMS/GraphQL schemas and approved Phase 4 service contracts.'
        : isArabic
          ? 'تعذر تحميل تفاصيل هذه الصالة حالياً. يمكنك العودة إلى دليل الصالات.'
          : 'This lounge could not be loaded right now. Return to the lounge directory instead.'

    return (
      <>
        <Head>
          <title>{title}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
        <section className={cn(styles.detailShell, 'bg-surface-band')}>
          <Container>
            <StatePanel variant="error" title={title} description={description} />
            <div className="mt-6 flex justify-center">
              <LinkButton
                href="/services/lounges"
                icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
              >
                {isArabic ? 'العودة إلى دليل الصالات' : 'Back to Lounges'}
              </LinkButton>
            </div>
          </Container>
        </section>
      </>
    )
  }

  const gallery = lounge.gallery.length > 0 ? lounge.gallery : [lounge.image]
  const activeImage = gallery[selectedImageIndex] ?? gallery[0]
  const isUnavailable = lounge.status === 'temporarily_unavailable'
  const pageTitle = isArabic
    ? `${lounge.name} | صالات المطار — مطار زايد الدولي`
    : `${lounge.name} | Airport Lounges — Zayed International Airport`

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={lounge.shortDescription} />
        <meta name="robots" content={isIndexable ? 'index, follow' : 'noindex, nofollow'} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={lounge.shortDescription} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
      </Head>

      <section className={cn(styles.detailShell, 'bg-surface')}>
        <Container>
          <Breadcrumb
            tone="onLight"
            isArabic={isArabic}
            items={[
              { label: isArabic ? 'الرئيسية' : 'Home', href: '/' },
              { label: isArabic ? 'الصالات' : 'Lounges', href: '/services/lounges' },
              { label: lounge.name },
            ]}
          />

          {isUnavailable && lounge.unavailabilityNote ? (
            <div role="status" className={cn(styles.unavailableBanner, 'mt-5 text-sm')}>
              <p className="font-semibold">
                {isArabic ? 'الصالة غير متاحة مؤقتاً' : 'Lounge temporarily unavailable'}
              </p>
              <p className="mt-1">{lounge.unavailabilityNote}</p>
            </div>
          ) : null}

          <div className={styles.detailGrid}>
            {/* Image Gallery */}
            <div>
              <div className={styles.galleryStage}>
                <Image
                  src={activeImage}
                  alt={lounge.name}
                  width={960}
                  height={600}
                  priority
                  sizes="(max-width: 1024px) 95vw, 540px"
                  className={styles.galleryMain}
                />
                <span className={styles.zoneBadge}>{lounge.location.zoneLabel}</span>
                <span
                  className={cn(
                    styles.statusBadge,
                    isUnavailable ? styles.statusUnavailable : styles.statusPreview,
                  )}
                >
                  {lounge.statusLabel}
                </span>
                <div className={styles.logoChip}>
                  <Image
                    src={lounge.operatorLogo}
                    alt={lounge.operator}
                    width={120}
                    height={30}
                    className={styles.logoImage}
                  />
                </div>
              </div>

              {gallery.length > 1 ? (
                <div
                  className={styles.galleryThumbs}
                  role="group"
                  aria-label={isArabic ? 'معرض صور الصالة' : 'Lounge image gallery'}
                >
                  {gallery.map((src, index) => (
                    <button
                      key={`${src}-${index}`}
                      type="button"
                      aria-pressed={index === selectedImageIndex}
                      aria-label={
                        isArabic
                          ? `عرض الصورة ${index + 1} لـ ${lounge.name}`
                          : `View image ${index + 1} of ${lounge.name}`
                      }
                      onClick={() => setSelectedImageIndex(index)}
                      className={cn(
                        styles.galleryThumb,
                        index === selectedImageIndex && styles.isActive,
                      )}
                    >
                      <Image
                        src={src}
                        alt=""
                        width={96}
                        height={64}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Lounge Information */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-ink-500">
                {lounge.operator}
              </p>
              <Typography variant="h2" as="h1" className="mt-1 text-ink-900">
                {lounge.name}
              </Typography>

              <p className="mt-4 text-sm leading-relaxed text-ink-700 sm:text-base">
                {lounge.description}
              </p>

              {/* Location & Opening Hours */}
              <div className={cn(styles.infoCard, 'mt-6 space-y-4')}>
                <div className="flex items-start gap-3">
                  <RouteIcon size={20} className="mt-0.5 shrink-0" aria-hidden />
                  <div className="text-sm">
                    <p className="font-semibold text-ink-900">
                      {lounge.location.terminal} · {lounge.location.concourseLabel} ·{' '}
                      {lounge.location.gateProximity}
                    </p>
                    <p className="mt-1 text-ink-700">{lounge.location.directionsNote}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 border-t border-line-200 pt-4">
                  <ClockTowerIcon size={19} className="mt-0.5 shrink-0" aria-hidden />
                  <div className="text-sm">
                    <p className="font-semibold text-ink-900">{lounge.hours.summary}</p>
                    <p className="mt-1 text-xs text-ink-500">{lounge.hours.scheduleNote}</p>
                    <p className="mt-1 text-xs text-ink-500">{lounge.maxStayNote}</p>
                  </div>
                </div>
              </div>

              {/* Amenities */}
              <div className="mt-6">
                <Typography variant="h6" as="h2" className="text-ink-900">
                  {isArabic ? 'المرافق والخدمات' : 'Amenities & Facilities'}
                </Typography>
                <ul className={styles.amenities}>
                  {lounge.amenities.map((amenity) => (
                    <li key={amenity.id} className={styles.amenityChip}>
                      {amenity.label}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Highlights */}
              <div className="mt-6">
                <Typography variant="h6" as="h2" className="text-ink-900">
                  {isArabic ? 'أبرز المزايا' : 'Highlights'}
                </Typography>
                <ul className="mt-2.5 list-disc space-y-1.5 ps-5 text-sm text-ink-700">
                  {lounge.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Access & Synthetic Preview Disclosure (no booking/cart/checkout) */}
              <div className="mt-6 rounded-xl border border-line-200 bg-brand-50 p-4 text-sm text-ink-700">
                <p className="font-semibold text-brand-800">{lounge.syntheticNotice}</p>
                <ul className="mt-2 list-disc space-y-1 ps-5 text-xs text-ink-700">
                  {lounge.accessOverview.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#lounge-selection-preview"
                  data-testid="start-lounge-preview-cta"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-action-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-action-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-600"
                >
                  <span>{isArabic ? 'معاينة خيارات الزيارة' : 'Preview visit options'}</span>
                  <ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} aria-hidden />
                </a>
                <LinkButton
                  href="/services/lounges"
                  variant="outline"
                  icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
                >
                  {isArabic ? 'استكشاف جميع الصالات' : 'Explore all lounges'}
                </LinkButton>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <LoungeSelectionPreview
        lounge={lounge}
        locale={locale}
        isMockData={isMockData}
        initialVisitDate={initialVisitDate}
        minVisitDate={minVisitDate}
        maxVisitDate={maxVisitDate}
      />

      {relatedLounges.length > 0 ? (
        <section className="bg-surface-band py-12">
          <Container>
            <Typography variant="h4" as="h2" className="text-ink-900">
              {isArabic ? 'صالات أخرى في مطار زايد الدولي' : 'Other Lounges at Zayed International Airport'}
            </Typography>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {relatedLounges.map((related) => (
                <LoungeCard key={related.slug} lounge={related} isArabic={isArabic} />
              ))}
            </div>
          </Container>
        </section>
      ) : null}
    </>
  )
}
