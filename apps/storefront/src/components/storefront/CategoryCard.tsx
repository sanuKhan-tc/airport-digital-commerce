import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon } from '@/components/icons'
import type { HomepageCategoryCard } from '@/lib/adapters/homepage-adapter'
import { cn } from '@/lib/cn'

type CategoryCardProps = {
  category: HomepageCategoryCard
  isArabic?: boolean
}

function CategoryWave({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden>
      <path
        fill="currentColor"
        d="M0 158C55 172 95 176 145 158C200 135 245 108 300 100C340 95 375 102 400 112V220H0V158Z"
      />
    </svg>
  )
}

export function CategoryCard({ category, isArabic = false }: CategoryCardProps) {
  return (
    <Link
      href={category.href}
      className={cn('zayed-category-card', `zayed-category-card--${category.tone}`)}
    >
      <div className="zayed-category-card__copy">
        <h3 className="fs-h5 font-semibold text-ink-900">{category.title}</h3>
        <span className="zayed-category-card__action">
          <span>{category.action}</span>
          <ArrowRightIcon size={14} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </span>
      </div>

      <div className="zayed-category-card__visual" aria-hidden>
        <CategoryWave className="zayed-category-card__wave" />
        <div className="zayed-category-card__media">
          <Image
            src={category.image}
            alt=""
            fill
            sizes="(max-width: 768px) 45vw, (max-width: 1024px) 40vw, 320px"
            quality={75}
            className="zayed-category-card__photo"
          />
        </div>
      </div>
    </Link>
  )
}
