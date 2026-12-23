import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, ClockTowerIcon, RouteIcon } from '@/components/icons'
import type { LoungeDetail } from '@/lib/adapters/lounge-adapter'
import { cn } from '@/lib/cn'
import styles from './LoungeDiscovery.module.scss'

type LoungeCardProps = {
  lounge: LoungeDetail
  isArabic?: boolean
}

const MAX_VISIBLE_AMENITIES = 4

export function LoungeCard({ lounge, isArabic = false }: LoungeCardProps) {
  const isUnavailable = lounge.status === 'temporarily_unavailable'
  const visibleAmenities = lounge.amenities.slice(0, MAX_VISIBLE_AMENITIES)
  const remainingCount = Math.max(0, lounge.amenities.length - MAX_VISIBLE_AMENITIES)

  return (
    <article
      data-testid="lounge-card"
      data-lounge-slug={lounge.slug}
      data-lounge-status={lounge.status}
      className={cn(styles.card, isUnavailable && styles.cardUnavailable)}
    >
      <div className={styles.media}>
        <Link href={lounge.href} aria-label={lounge.name} className="block h-full w-full">
          <Image
            src={lounge.image}
            alt={lounge.name}
            width={640}
            height={400}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className={styles.mediaImage}
          />
        </Link>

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
            width={110}
            height={28}
            className={styles.logoImage}
          />
        </div>
      </div>

      <div className={styles.body}>
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
          {lounge.operator}
        </p>
        <h2 className="mt-1 fs-h5 font-semibold text-ink-900">
          <Link href={lounge.href} className="hover:text-brand-700">
            {lounge.name}
          </Link>
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-700">{lounge.shortDescription}</p>

        <div className={styles.metaList}>
          <div className={styles.metaRow}>
            <RouteIcon size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold text-ink-900">
                {lounge.location.terminal} · {lounge.location.concourseLabel}
              </strong>{' '}
              — {lounge.location.gateProximity}
            </span>
          </div>
          <div className={styles.metaRow}>
            <ClockTowerIcon size={17} className="mt-0.5 shrink-0" aria-hidden />
            <span>{lounge.hours.summary}</span>
          </div>
        </div>

        <ul
          className={styles.amenities}
          aria-label={isArabic ? 'المرافق المتوفرة' : 'Lounge amenities'}
        >
          {visibleAmenities.map((amenity) => (
            <li key={amenity.id} className={styles.amenityChip}>
              {amenity.label}
            </li>
          ))}
          {remainingCount > 0 ? (
            <li className={styles.amenityChip}>
              {isArabic ? `+${remainingCount} المزيد` : `+${remainingCount} more`}
            </li>
          ) : null}
        </ul>
      </div>

      <div className={styles.footer}>
        <Link href={lounge.href} className={styles.cta}>
          <span>{isArabic ? 'عرض تفاصيل الصالة' : 'View lounge details'}</span>
          <ArrowRightIcon size={14} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </Link>
      </div>
    </article>
  )
}
