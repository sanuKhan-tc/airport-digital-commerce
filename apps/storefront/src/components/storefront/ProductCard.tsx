import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, DirhamIcon } from '@/components/icons'
import type { HomepageProduct } from '@/lib/adapters/homepage-adapter'
import { cn } from '@/lib/cn'

type ProductCardProps = {
  product: HomepageProduct
  ctaLabel: string
  isArabic?: boolean
}

function discountPercent(price: number, previousPrice: number) {
  return Math.round(((previousPrice - price) / previousPrice) * 100)
}

export function ProductCard({ product, ctaLabel, isArabic = false }: ProductCardProps) {
  const off =
    product.previousPrice != null ? discountPercent(product.price, product.previousPrice) : null

  return (
    <article className="zayed-product-card">
      <div className="zayed-product-card__media">
        {product.badge ? <span className="zayed-product-card__badge">{product.badge}</span> : null}
        <Link href={product.href} className="zayed-product-card__art" aria-label={product.name}>
          <Image
            src={product.image}
            alt={product.name}
            width={320}
            height={320}
            sizes="(max-width: 768px) 45vw, 260px"
            quality={75}
            className="zayed-product-card__photo"
          />
        </Link>
      </div>

      <div
        className={cn(
          'zayed-product-card__band',
          product.tag && 'zayed-product-card__band--tagged',
        )}
      >
        {product.tag ? <span className="zayed-product-card__tag">{product.tag}</span> : null}
      </div>

      <div className="zayed-product-card__details">
        <p className="zayed-product-card__brand">{product.brand}</p>
        <h3 className="zayed-product-card__name fs-body-sm text-ink-900">{product.name}</h3>
        <div className="zayed-product-card__price">
          <strong className="inline-flex items-center gap-1 text-ink-900">
            <DirhamIcon size={12} className="shrink-0" aria-hidden />
            <span>{product.price.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}</span>
          </strong>
          {product.previousPrice != null ? (
            <span className="inline-flex items-center gap-2">
              <s className="inline-flex items-center gap-0.5 text-xs text-ink-500">
                <DirhamIcon size={10} aria-hidden />
                {product.previousPrice.toLocaleString(isArabic ? 'ar-AE' : 'en-AE')}
              </s>
              {off != null ? (
                <em className="not-italic rounded bg-brand-100 px-1.5 py-0.5 text-[11px] font-semibold text-brand-800">
                  {isArabic ? `خصم ${off}%` : `${off}% OFF`}
                </em>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>

      <div className="zayed-product-card__footer">
        <Link href={product.href} className="zayed-product-card__cta">
          <span>{ctaLabel}</span>
          <ArrowRightIcon size={14} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </Link>
      </div>
    </article>
  )
}
