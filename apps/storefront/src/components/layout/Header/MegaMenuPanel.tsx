import Link from 'next/link'
import { ArrowRightIcon } from '@/components/icons'
import type { NavCategory } from '@/data/navigation'

type MegaMenuPanelProps = {
  category: NavCategory
  onNavigate: () => void
  onMouseEnter?: () => void
}

/** Full-width mega menu panel — animated entrance + staggered link reveals. */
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
          <Link href={category.href} onClick={onNavigate} className="mega-menu__view-all">
            View all
            <ArrowRightIcon size={13} />
          </Link>
        </div>

        <ul className="mega-menu__grid">
          {category.items.map((item, index) => (
            <li
              key={item.href}
              className="mega-menu__item"
              style={{ ['--mega-i' as string]: index }}
            >
              <Link href={item.href} onClick={onNavigate} className="mega-menu__link">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
