import { useEffect } from 'react'
import type { AppProps } from 'next/app'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { FaustProvider } from '@faustwp/core'
import { direction } from '../../../../packages/contracts/src/airport'
import { SiteChrome } from '@/components/layout/SiteChrome'
import { JsonLd } from '@/components/seo/JsonLd'
import { PreviewCartProvider } from '@/lib/context/PreviewCartContext'
import { graphik, graphikArabic } from '@/lib/fonts'
import { siteJsonLd } from '@/lib/seo'
import { cn } from '@/lib/cn'
import '../../faust.config.mjs'
import '../../../../packages/design-tokens/tokens.css'
import '@/styles/tailwind.css'
import '@/styles/global.scss'
import '@/components/layout/Header/Header.scss'
import '@/components/layout/Header/MobileMenu.scss'
import '@/components/layout/Footer/Footer.scss'
import '@/components/layout/Footer/FooterNav.scss'
import '@/components/layout/Search/SiteSearchOverlay.scss'
import '@/components/ui/CloseButton.scss'
import '@/components/ui/SearchField.scss'
import '@/components/storefront/StorefrontHome.scss'
import '@/components/storefront/StorefrontCatalog.scss'
import '@/components/storefront/StorefrontShuttle.scss'

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter()
  const locale = router.locale === 'ar' ? 'ar' : 'en'

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = direction(locale)
  }, [locale])

  return (
    <FaustProvider pageProps={pageProps}>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <div className={cn(graphik.variable, graphikArabic.variable, 'flex min-h-screen flex-col')}>
        <JsonLd data={siteJsonLd(locale)} />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink-900 focus:shadow-lg"
        >
          {locale === 'ar' ? 'الانتقال إلى المحتوى الرئيسي' : 'Skip to main content'}
        </a>
        <PreviewCartProvider>
          <SiteChrome>
            <Component {...pageProps} key={`${locale}:${router.asPath.split('?')[0]}`} />
          </SiteChrome>
        </PreviewCartProvider>
      </div>
    </FaustProvider>
  )
}
