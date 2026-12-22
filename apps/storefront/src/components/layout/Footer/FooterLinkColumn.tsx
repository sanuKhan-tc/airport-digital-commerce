import Link from 'next/link'
import { ChevronDownIcon } from '@/components/icons'
import type { NavCategory } from '@/data/navigation'
import { cn } from '@/lib/cn'

type FooterLinkColumnProps = {
  category: NavCategory
  isOpen: boolean
  onToggle: () => void
  panelId: string
}

export function FooterLinkColumn({ category, isOpen, onToggle, panelId }: FooterLinkColumnProps) {
  return (
    <div className={cn('footer-nav__column', isOpen && 'is-open')}>
      <button
        type="button"
        id={`${panelId}-trigger`}
        className="footer-nav__trigger"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="footer-nav__title">{category.label}</span>
        <ChevronDownIcon className="footer-nav__chevron" aria-hidden />
      </button>

      {category.available ? (
        <Link href={category.href} className="footer-nav__heading fs-body-sm font-semibold">
          {category.label}
        </Link>
      ) : (
        <span className="footer-nav__heading fs-body-sm font-semibold opacity-80">
          {category.label}
        </span>
      )}

      <div
        id={panelId}
        className="footer-nav__panel"
        role="region"
        aria-labelledby={`${panelId}-trigger`}
      >
        <div className="footer-nav__panel-inner">
          <ul className="footer-nav__links !pl-4 md:!pl-0">
            {category.items.map((item) => (
              <li key={item.href + item.label}>
                {item.available ? (
                  <Link href={item.href} className="footer-nav__link font-normal fs-tag-sm py-1">
                    {item.label}
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className="footer-nav__link font-normal fs-tag-sm py-1 opacity-55 cursor-not-allowed"
                  >
                    {item.label}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
