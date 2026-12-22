import Link from 'next/link'
import { ArrowRightIcon, BusIcon, ClockIcon, DirhamIcon } from '@/components/icons'
import type { HomepageShuttleService } from '@/lib/adapters/homepage-adapter'
import { cn } from '@/lib/cn'

type ShuttleServiceCardProps = {
  service: HomepageShuttleService
  fromLabel: string
  ctaLabel: string
  isArabic?: boolean
}

export function ShuttleServiceCard({
  service,
  fromLabel,
  ctaLabel,
  isArabic = false,
}: ShuttleServiceCardProps) {
  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-line-200 bg-surface p-5 shadow-xs transition-shadow hover:shadow-[0_10px_28px_rgba(16,28,27,0.08)]">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <BusIcon size={20} aria-hidden />
          </span>
          <span className="rounded-full bg-accent-400/25 px-2.5 py-1 text-xs font-semibold text-ink-900">
            {service.badge}
          </span>
        </div>

        <h3 className="mt-4 fs-h6 font-semibold text-ink-900">{service.route}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{service.description}</p>

        <dl className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-ink-700">
          <div className="inline-flex items-center gap-1">
            <ClockIcon size={14} className="text-brand-700" aria-hidden />
            <dt className="sr-only">{isArabic ? 'المدة' : 'Duration'}</dt>
            <dd>{service.duration}</dd>
          </div>
          <div>
            <dt className="sr-only">{isArabic ? 'التكرار' : 'Frequency'}</dt>
            <dd>{service.frequency}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-line-100 pt-4">
        <p className="inline-flex items-baseline gap-1 text-sm text-ink-500">
          <span>{fromLabel}</span>
          <strong className="inline-flex items-center gap-0.5 text-base font-bold text-ink-900">
            <DirhamIcon size={12} aria-hidden />
            {service.priceAed}
          </strong>
        </p>

        <Link
          href={service.href}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-900"
        >
          <span>{ctaLabel}</span>
          <ArrowRightIcon size={14} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </Link>
      </div>
    </article>
  )
}
