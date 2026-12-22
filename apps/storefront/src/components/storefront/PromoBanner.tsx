import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from '@/components/icons'
import type { HomepageCampaignSlide, HomepageFeaturePromo } from '@/lib/adapters/homepage-adapter'
import { cn } from '@/lib/cn'

type CampaignBannerSliderProps = {
  slides: HomepageCampaignSlide[]
  ariaLabel: string
  isArabic?: boolean
}

export function CampaignBannerSlider({
  slides,
  ariaLabel,
  isArabic = false,
}: CampaignBannerSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const slide = slides[activeIndex] ?? slides[0]

  if (!slide) return null

  const prev = () => setActiveIndex((current) => (current === 0 ? slides.length - 1 : current - 1))
  const next = () => setActiveIndex((current) => (current === slides.length - 1 ? 0 : current + 1))

  return (
    <section className="zayed-campaign" aria-label={ariaLabel} aria-roledescription="carousel">
      <div
        className="zayed-campaign__controls"
        role="group"
        aria-label={isArabic ? 'التحكم في العروض' : 'Promotion slides'}
      >
        <button
          type="button"
          onClick={prev}
          className="zayed-campaign__nav"
          aria-label={isArabic ? 'العرض السابق' : 'Previous promotion'}
        >
          <ChevronLeftIcon size={18} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </button>

        <div className="zayed-campaign__dots" role="tablist" aria-label={ariaLabel}>
          {slides.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={item.title}
              onClick={() => setActiveIndex(idx)}
              className={cn('zayed-campaign__dot', idx === activeIndex && 'is-active')}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={next}
          className="zayed-campaign__nav"
          aria-label={isArabic ? 'العرض التالي' : 'Next promotion'}
        >
          <ChevronRightIcon size={18} className={cn(isArabic && 'rotate-180')} aria-hidden />
        </button>
      </div>

      <div className={cn('zayed-campaign__stage', `zayed-campaign__stage--${slide.theme}`)}>
        <div className="zayed-campaign__copy">
          <h2 className="fs-h3 font-bold text-ink-900">{slide.title}</h2>
          <p className="mt-2 max-w-lg text-sm text-ink-700 sm:text-base">{slide.subtitle}</p>
          <Link href={slide.href} className="zayed-campaign__cta">
            <span>{slide.ctaLabel}</span>
            <ArrowRightIcon size={14} className={cn(isArabic && 'rotate-180')} aria-hidden />
          </Link>
        </div>

        <div className="zayed-campaign__art" aria-hidden>
          <Image
            src={slide.image}
            alt=""
            width={640}
            height={360}
            sizes="(max-width: 768px) 80vw, 440px"
            quality={75}
            priority
            className="zayed-campaign__img"
          />
        </div>
      </div>
    </section>
  )
}

type FeaturePromoBannerProps = {
  promo: HomepageFeaturePromo
  isArabic?: boolean
}

export function FeaturePromoBanner({ promo, isArabic = false }: FeaturePromoBannerProps) {
  return (
    <section className="zayed-feature-promo" aria-label={`${promo.title} ${promo.highlight}`}>
      <div className="zayed-feature-promo__media" aria-hidden>
        <Image
          src={promo.image}
          alt=""
          fill
          sizes="(max-width: 768px) 100vw, 1200px"
          quality={75}
          className="zayed-feature-promo__photo"
        />
      </div>
      <div className="zayed-feature-promo__scrim" aria-hidden />

      <div className="zayed-feature-promo__panel">
        <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
          {promo.eyebrow}
        </p>
        <p className="mt-2 fs-h4 font-normal text-white">
          {promo.title} <strong className="font-bold">{promo.highlight}</strong>
        </p>
        <Link href={promo.href} className="zayed-feature-promo__cta">
          <span className="zayed-feature-promo__cta-icon" aria-hidden>
            <ArrowRightIcon size={12} className={cn(isArabic && 'rotate-180')} />
          </span>
          <span>{promo.ctaLabel}</span>
        </Link>
      </div>
    </section>
  )
}
