import Link from 'next/link'
import { ChevronRightIcon } from '@/components/icons'
import { JsonLd } from '@/components/seo/JsonLd'
import { cn } from '@/lib/cn'
import { SITE_URL } from '@/lib/seo'

export type BreadcrumbItem = {
  label: string
  href?: string
}

type BreadcrumbProps = {
  items: BreadcrumbItem[]
  tone?: 'onDark' | 'onLight'
  isArabic?: boolean
  className?: string
  siteUrl?: string
}

/** Visible breadcrumb trail + matching BreadcrumbList structured data when a site origin is configured. */
export function Breadcrumb({
  items,
  tone = 'onDark',
  isArabic = false,
  className,
  siteUrl = SITE_URL,
}: BreadcrumbProps) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      ...(item.href && siteUrl ? { item: `${siteUrl}${item.href}` } : {}),
    })),
  }

  return (
    <>
      <JsonLd data={jsonLd} />
      <nav aria-label={isArabic ? 'مسار التنقل' : 'Breadcrumb'} className={className}>
        <ol className="fs-breadcrumb flex flex-wrap items-center gap-1.5 font-medium">
          {items.map((item, index) => {
            const isLast = index === items.length - 1
            return (
              <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
                {index > 0 && (
                  <ChevronRightIcon
                    size={13}
                    aria-hidden
                    className={cn(
                      tone === 'onDark' ? 'text-white/70' : 'text-ink-300',
                      isArabic && 'rotate-180',
                    )}
                  />
                )}
                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    className={cn(
                      'transition-colors hover:underline',
                      tone === 'onDark'
                        ? 'text-white/75 hover:text-white'
                        : 'text-ink-500 hover:text-ink-900',
                    )}
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    className={tone === 'onDark' ? 'text-white' : 'text-ink-900'}
                  >
                    {item.label}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>
    </>
  )
}
