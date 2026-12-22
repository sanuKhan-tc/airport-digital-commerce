import { useState } from 'react'
import type { GetStaticProps } from 'next'
import Head from 'next/head'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRightIcon, ChevronRightIcon, RouteIcon } from '@/components/icons'
import { Container } from '@/components/ui/Container'
import { LinkButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SearchField } from '@/components/ui/SearchField'
import { Typography } from '@/components/ui/Typography'
import { StatePanel } from '@/components/ui/StatePanel'
import { ProductCard } from '@/components/storefront/ProductCard'
import { CategoryCard } from '@/components/storefront/CategoryCard'
import { CampaignBannerSlider, FeaturePromoBanner } from '@/components/storefront/PromoBanner'
import { ShuttleServiceCard } from '@/components/storefront/ShuttleServiceCard'
import { getHomeCategories, getHomeServices } from '@/data/homeServices'
import {
  getHomepageContent,
  type HomepageContent,
} from '@/lib/adapters/homepage-adapter'
import { DEFAULT_OG_IMAGE, SITE_URL } from '@/lib/seo'
import { cn } from '@/lib/cn'

type HomePageProps = {
  content: HomepageContent | null
}

export const getStaticProps: GetStaticProps<HomePageProps> = async ({ locale }) => {
  const activeLocale = locale === 'ar' ? 'ar' : 'en'
  const content = await getHomepageContent(activeLocale)
  return {
    props: { content },
    revalidate: 300,
  }
}

export default function HomePage({ content }: HomePageProps) {
  const [previewState, setPreviewState] = useState<'ready' | 'loading' | 'error'>('ready')

  if (!content) {
    return (
      <Container className="py-24">
        <StatePanel
          variant="error"
          title="Storefront content unavailable"
          description="Homepage content could not be loaded from the adapter."
        />
      </Container>
    )
  }

  const isArabic = content.locale === 'ar'
  // Never index mock content or emit canonical URLs without an explicitly configured production origin.
  const isIndexable = !content.isMockData && Boolean(SITE_URL)
  const canonicalUrl = isIndexable ? (isArabic ? `${SITE_URL}/ar` : SITE_URL) : null
  const localizedServices = getHomeServices(content.locale)
  const localizedCategories = getHomeCategories(content.locale)

  return (
    <>
      <Head>
        <title>{content.seo.title}</title>
        <meta name="description" content={content.seo.description} />
        <meta name="keywords" content={content.seo.keywords.join(', ')} />
        <meta name="robots" content={isIndexable ? 'index, follow' : 'noindex, nofollow'} />
        {canonicalUrl ? (
          <>
            <link rel="canonical" href={canonicalUrl} />
            <link rel="alternate" hrefLang="en" href={SITE_URL} />
            <link rel="alternate" hrefLang="ar" href={`${SITE_URL}/ar`} />
            <link rel="alternate" hrefLang="x-default" href={SITE_URL} />
            <meta property="og:url" content={canonicalUrl} />
          </>
        ) : null}
        <meta property="og:type" content="website" />
        <meta property="og:title" content={content.seo.title} />
        <meta property="og:description" content={content.seo.description} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
        <meta name="twitter:card" content="summary_large_image" />
      </Head>

      {/* Hero band */}
      <section className="home-hero">
        <div className="home-hero__bg" aria-hidden />
        <Container className="home-hero__grid">
          <div>
            <Typography variant="eyebrow" className="home-hero__eyebrow">
              {content.hero.eyebrow}
            </Typography>
            <Typography variant="display" as="h1" className="home-hero__title">
              {content.hero.title}
            </Typography>
            <p className="home-hero__subtitle fs-body-md">{content.hero.subtitle}</p>
            <div className="home-hero__actions">
              <LinkButton
                href={content.hero.primaryCta.href}
                icon={<ArrowRightIcon size={16} className={cn(isArabic && 'rotate-180')} />}
              >
                {content.hero.primaryCta.label}
              </LinkButton>
              <LinkButton
                href={content.hero.secondaryCta.href}
                variant="outline"
                className="home-hero__outline"
                icon={<RouteIcon size={16} />}
                iconPosition="start"
              >
                {content.hero.secondaryCta.label}
              </LinkButton>
            </div>
          </div>

          <div className="home-hero__search-panel">
            <SearchField
              variant="framed"
              label={content.hero.searchLabel}
              placeholder={content.hero.searchPlaceholder}
              aria-label={content.hero.searchPlaceholder}
            />
          </div>
        </Container>
      </section>

      {/* Clear mock-data disclosure banner until WPGraphQL/WooGraphQL contracts are enabled */}
      {content.isMockData ? (
        <div className="zayed-mock-banner" role="note">
          <Container className="flex flex-wrap items-center justify-between gap-2">
            <span>{content.mockNotice}</span>
            <span className="font-semibold text-brand-700">
              {isArabic ? 'بيانات محلية تجريبية' : 'Local Mock Data'}
            </span>
          </Container>
        </div>
      ) : null}

      {/* Promotional campaign banner slider */}
      <section className="bg-surface py-10 sm:py-12">
        <Container>
          <CampaignBannerSlider
            slides={content.campaigns}
            ariaLabel={content.sections.campaignsTitle}
            isArabic={isArabic}
          />
        </Container>
      </section>

      {/* Shop by Category */}
      <section id="shop-categories" className="bg-surface-band py-12 sm:py-14 lg:py-16">
        <Container>
          <div className="max-w-2xl">
            <Typography variant="h3" as="h2" className="text-ink-900">
              {content.sections.categoriesTitle}
            </Typography>
            <p className="mt-2 text-sm text-ink-500 sm:text-base">
              {content.sections.categoriesSubtitle}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {content.categories.map((category) => (
              <CategoryCard key={category.id} category={category} isArabic={isArabic} />
            ))}
          </div>
        </Container>
      </section>

      {/* Featured Duty-Free Products (clearly labeled mock data) */}
      <section id="featured-products" className="bg-surface py-12 sm:py-14 lg:py-16">
        <Container>
          <div className="max-w-2xl">
            <Typography variant="h3" as="h2" className="text-ink-900">
              {content.sections.featuredProductsTitle}
            </Typography>
            <p className="mt-2 text-sm text-ink-500 sm:text-base">
              {content.sections.featuredProductsSubtitle}
            </p>
          </div>

          <div className="mt-8">
            {previewState === 'loading' ? (
              <StatePanel variant="loading" title={content.sections.loadingLabel} />
            ) : previewState === 'error' ? (
              <StatePanel
                variant="error"
                title={content.sections.errorTitle}
                description={content.sections.errorBody}
                actionLabel={content.sections.retryLabel}
                onAction={() => setPreviewState('ready')}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {content.featuredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    ctaLabel={content.sections.viewDetailsLabel}
                    isArabic={isArabic}
                  />
                ))}
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* Promotional feature banner */}
      <section className="bg-surface-band py-10 sm:py-12">
        <Container>
          <FeaturePromoBanner promo={content.featurePromo} isArabic={isArabic} />
        </Container>
      </section>

      {/* Airport Express Shuttle Services (clearly labeled mock data) */}
      <section id="shuttle-services" className="bg-surface py-12 sm:py-14 lg:py-16">
        <Container>
          <div className="max-w-2xl">
            <Typography variant="h3" as="h2" className="text-ink-900">
              {content.sections.shuttleTitle}
            </Typography>
            <p className="mt-2 text-sm text-ink-500 sm:text-base">
              {content.sections.shuttleSubtitle}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {content.shuttleServices.map((service) => (
              <ShuttleServiceCard
                key={service.id}
                service={service}
                fromLabel={content.sections.fromLabel}
                ctaLabel={content.sections.viewDetailsLabel}
                isArabic={isArabic}
              />
            ))}
          </div>
        </Container>
      </section>

      {/* Featured Duty-Free Brands */}
      <section id="featured-brands" className="bg-surface-band py-10 sm:py-12">
        <Container>
          <Typography variant="h5" as="h2" className="text-ink-900">
            {content.sections.brandsTitle}
          </Typography>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {content.brands.map((brand) => (
              <li
                key={brand.id}
                className="flex h-20 items-center justify-center rounded-lg border border-line-200 bg-surface px-4"
              >
                <Image
                  src={brand.logo}
                  alt={brand.name}
                  width={120}
                  height={40}
                  className="max-h-9 w-auto object-contain"
                />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Popular passenger services (localized EN/AR; planned items clearly marked unavailable) */}
      <section className="bg-surface py-12 sm:py-14 lg:py-16">
        <Container>
          <div className="max-w-2xl">
            <Typography variant="h3" as="h2" className="text-ink-900">
              {content.sections.servicesTitle}
            </Typography>
            <p className="mt-2 text-sm text-ink-500 sm:text-base">
              {content.sections.servicesSubtitle}
            </p>
          </div>

          <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {localizedServices.map(({ id, icon: Icon, title, description, href, available, statusLabel }) => (
              <li key={id}>
                {available && href ? (
                  <Card
                    as={Link}
                    href={href}
                    style={{ borderRadius: 8 }}
                    className="group flex h-full flex-col gap-4 p-5 transition-shadow hover:shadow-[0_10px_28px_rgba(16,28,27,0.1)]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-action-600">
                      <Icon size={22} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-ink-900 group-hover:text-brand-700">
                        {title}
                      </span>
                      <span className="mt-1 block text-sm leading-snug text-ink-500">
                        {description}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                      {isArabic ? 'استكشف' : 'Explore'}
                      <ChevronRightIcon
                        size={14}
                        aria-hidden
                        className={cn(
                          'transition-transform group-hover:translate-x-0.5',
                          isArabic && 'rotate-180',
                        )}
                      />
                    </span>
                  </Card>
                ) : (
                  <Card
                    aria-disabled="true"
                    style={{ borderRadius: 8 }}
                    className="flex h-full flex-col gap-4 p-5 opacity-80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-ink-500">
                        <Icon size={22} aria-hidden />
                      </span>
                      <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-ink-500">
                        {statusLabel ?? (isArabic ? 'قريباً' : 'Coming soon')}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-ink-700">{title}</span>
                      <span className="mt-1 block text-sm leading-snug text-ink-500">
                        {description}
                      </span>
                    </div>
                  </Card>
                )}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Explore by Journey Pillar (localized EN/AR; planned pillars clearly marked unavailable) */}
      <section className="bg-surface-band py-12 sm:py-14 lg:py-16">
        <Container>
          <div className="max-w-2xl">
            <Typography variant="h3" as="h2" className="text-ink-900">
              {content.sections.exploreTitle}
            </Typography>
            <p className="mt-2 text-sm text-ink-500 sm:text-base">
              {content.sections.exploreSubtitle}
            </p>
          </div>

          <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {localizedCategories.map(({ id, icon: Icon, title, description, href, available, statusLabel }) => (
              <li key={id}>
                {available && href ? (
                  <Link
                    href={href}
                    className="group flex h-full flex-col gap-3 rounded-lg border border-line-200 bg-surface p-5 transition-colors hover:border-brand-500 hover:bg-brand-50"
                  >
                    <span className="flex h-10 w-10 items-center justify-center text-brand-700">
                      <Icon size={24} aria-hidden />
                    </span>
                    <span className="text-base font-semibold text-ink-900 group-hover:text-brand-800">
                      {title}
                    </span>
                    <span className="text-sm leading-snug text-ink-500">{description}</span>
                  </Link>
                ) : (
                  <div
                    aria-disabled="true"
                    className="flex h-full flex-col gap-3 rounded-lg border border-line-200 bg-surface/80 p-5 opacity-80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center text-ink-500">
                        <Icon size={24} aria-hidden />
                      </span>
                      <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-ink-500">
                        {statusLabel ?? (isArabic ? 'قريباً' : 'Coming soon')}
                      </span>
                    </div>
                    <span className="text-base font-semibold text-ink-700">{title}</span>
                    <span className="text-sm leading-snug text-ink-500">{description}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  )
}
