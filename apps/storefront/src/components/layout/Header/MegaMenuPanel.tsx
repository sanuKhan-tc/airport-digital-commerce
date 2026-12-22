import Link from 'next/link'
import { ArrowRightIcon } from '@/components/icons'
import type { NavCategory } from '@/data/navigation'

type MegaMenuPanelProps = {
  category: NavCategory
  onNavigate: () => void
  onMouseEnter?: () => void
}

/** Full-width mega menu panel — links to live preview sections or marks planned routes unavailable. */
export function MegaMenuPanel({ category, onNavigate, onMouseEnter }: MegaMenuPanelProps) {
  return (
    <div
      className="mega-menu"
      role="region"
      aria-label={`${category.label} menu`}
      onMouseEnter={onMouseEnter}
    >
      <div className="mega-menu__inner">
        <div className="mega-menu__header">
          <p className="mega-menu__title">{category.label}</p>
          {category.available ? (
            <Link href={category.href} onClick={onNavigate} className="mega-menu__view-all">
              View section
              <ArrowRightIcon size={13} aria-hidden />
            </Link>
          ) : (
            <span className="text-xs font-medium text-ink-500" aria-disabled="true">
              Coming soon
            </span>
          )}
        </div>

        <ul className="mega-menu__grid">
          {category.items.map((item, index) => (
            <li
              key={item.href + item.label}
              className="mega-menu__item"
              style={{ ['--mega-i' as string]: index }}
            >
              {item.available ? (
                <Link href={item.href} onClick={onNavigate} className="mega-menu__link">
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="mega-menu__link cursor-not-allowed opacity-55"
                >
                  {item.label}{' '}
                  <span className="text-[11px] font-normal text-ink-500">(Soon)</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
