import type { ReactNode } from 'react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { NavigationProvider } from '@/components/providers/NavigationProvider'
import { primaryNavigation } from '@/data/navigation'

/**
 * Shared storefront chrome for Pages Router routes.
 */
export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <NavigationProvider navigation={primaryNavigation}>
      <Header />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </NavigationProvider>
  )
}
