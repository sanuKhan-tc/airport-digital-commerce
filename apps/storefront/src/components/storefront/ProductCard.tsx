import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, DirhamIcon } from '@/components/icons'
import type { HomepageProduct } from '@/lib/adapters/homepage-adapter'
import { getStockLabel, type StockStatus } from '@/lib/adapters/catalog-adapter'
import { cn } from '@/lib/cn'

type ProductCardData = Pick<
  HomepageProduct,
  'id' | 'brand' | 'name' | 'price' | 'previousPrice' | 'badge' | 'tag' | 'image' | 'href'
> & {
  stockStatus?: StockStatus
  stockQuantity?: number
  ageRestricted?: boolean
}

type ProductCardProps = {
  product: ProductCardData
  ctaLabel: string
  isArabic?: boolean
}

function discountPercent(price: number, previousPrice: number) {
  return Math.round(((previousPrice - price) / previousPrice) * 100)
}

export function ProductCard({ product, ctaLabel, isArabic = false }: ProductCardProps) {
  const off =
    product.previousPrice != null ? discountPercent(product.price, product.previousPrice) : null
  const locale = isArabic ? 'ar' : 'en'
  const stockStatus = product.stockStatus
  const stockLabel = stockStatus ? getStockLabel(stockStatus, locale, product.stockQuantity) : null

  return (
    <article className="zayed-product-card">
      <div className="zayed-product-card__media">
        {product.badge ? <span className="zayed-product-card__badge">{product.badge}</span> : null}
        {product.ageRestricted ? (
          <span className="zayed-product-card__age-badge" aria-label={isArabic ? 'للبالغين 21+ فقط' : '21+ only'}>
            21+
          </span>
        ) : null}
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
          'zayed-product-card__band justify-between gap-2',
          (product.tag || stockLabel) && 'zayed-product-card__band--tagged',
        )}
      >
        {product.tag ? <span className="zayed-product-card__tag">{product.tag}</span> : <span />}
        {stockLabel && stockStatus ? (
          <span
            className={cn(
              'zayed-stock-pill',
              stockStatus === 'in_stock' && 'zayed-stock-pill--in',
              stockStatus === 'low_stock' && 'zayed-stock-pill--low',
              stockStatus === 'out_of_stock' && 'zayed-stock-pill--out',
            )}
          >
            {stockLabel}
          </span>
        ) : null}
      </div>

      <div className="zayed-product-card__details">
        <p className="zayed-product-card__brand">{product.brand}</p>
        <h3 className="zayed-product-card__name fs-body-sm text-ink-900">
          <Link href={product.href} className="hover:text-brand-700">
            {product.name}
          </Link>
        </h3>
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
