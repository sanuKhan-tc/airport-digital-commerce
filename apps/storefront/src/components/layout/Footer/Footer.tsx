'use client'

import { useState } from 'react'
import { Container } from '@/components/ui/Container'
import { useNavigation } from '@/components/providers/NavigationProvider'
import { FooterLinkColumn } from './FooterLinkColumn'
import { FooterBar, FooterBottom } from './FooterBottom'

export function Footer() {
  const { navigation } = useNavigation()
  const year = new Date().getFullYear()
  // Single-open accordion for the sitemap columns under 768px.
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <footer className="site-footer">
      <Container className="max-lg:max-w-[40rem]">
        <div className="footer-nav__grid">
          {navigation.map((category, index) => (
            <FooterLinkColumn
              key={category.href}
              category={category}
              panelId={`footer-nav-panel-${index}`}
              isOpen={openIndex === index}
              onToggle={() => setOpenIndex((current) => (current === index ? null : index))}
            />
          ))}
        </div>
        <FooterBottom year={year} />
      </Container>

      {/* Full viewport width — not constrained by Container */}
      <FooterBar />
    </footer>
  )
}
