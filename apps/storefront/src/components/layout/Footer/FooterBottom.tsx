import Link from 'next/link'
import { Logo } from '@/components/ui/Logo'
import { FacebookIcon, InstagramIcon, XTwitterIcon, YoutubeIcon } from '@/components/icons'
import { footerLegalLinks, socialLinks } from '@/data/navigation'
import { footerUtilityLinks } from '@/data/footerUtility'
import { AppDownloadBadges } from './AppDownloadBadges'
import { PrayerWeatherWidget } from './PrayerWeatherWidget'

const socialIcons = [
  { icon: FacebookIcon, label: 'Facebook', href: socialLinks.facebook },
  { icon: InstagramIcon, label: 'Instagram', href: socialLinks.instagram },
  { icon: XTwitterIcon, label: 'X (Twitter)', href: socialLinks.x },
  { icon: YoutubeIcon, label: 'YouTube', href: socialLinks.youtube },
]

type FooterBottomProps = {
  year: number
}

/** Constrained lower footer: socials, utility, legal, apps, prayer/weather. */
export function FooterBottom({ year }: FooterBottomProps) {
  return (
    <div className="footer-bottom">
      <div className="footer-bottom__top">
        <div className="footer-bottom__socials" aria-label="Social media">
          {socialIcons.map(({ icon: Icon, label, href }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label}
              className="footer-bottom__social-link"
            >
              <Icon size={20} />
            </a>
          ))}
        </div>

        <nav className="footer-bottom__utility" aria-label="Utility">
          {footerUtilityLinks.map(({ icon: Icon, label, href }) => (
            <span
              key={href}
              aria-disabled="true"
              className="footer-bottom__utility-link font-semibold fs-body-xs opacity-60 cursor-not-allowed"
            >
              <Icon size={18} aria-hidden />
              <span>{label}</span>
            </span>
          ))}
        </nav>
      </div>

      <div className="footer-bottom__divider" />

      <div className="footer-bottom__main">
        <div className="footer-bottom__details">
          <nav className="footer-bottom__legal font-normal" aria-label="Legal">
            {footerLegalLinks.map((link) =>
              link.available ? (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ) : (
                <span key={link.href} aria-disabled="true" className="opacity-60 cursor-not-allowed">
                  {link.label}
                </span>
              ),
            )}
          </nav>

          <p className="footer-bottom__copyright">
            {year} © Zayed International Airport (AUH)
          </p>

          <AppDownloadBadges />
        </div>

        <PrayerWeatherWidget />
      </div>
    </div>
  )
}

export function FooterBar() {
  return (
    <div className="footer-bar">
      <div className="footer-bar__inner">
        <p className="footer-bar__arabic" lang="ar" dir="rtl">
          العربية
        </p>
      </div>

      <div className="footer-bar__curve" aria-hidden>
        <svg viewBox="0 0 273 73" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
          <path
            d="M-139 -62.5472C-107.376 16.4956 -27.0918 72.6509 66.9604 72.6509C161.012 72.6509 241.297 16.4956 272.921 -62.5472L-139 -62.5472Z"
            fill="currentColor"
          />
        </svg>
      </div>

      <div className="footer-bar__logo">
        <Logo variant="dark" className="footer-bar__plate-logo" />
      </div>
    </div>
  )
}
