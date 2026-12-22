import Image from 'next/image'
import { useRouter } from 'next/router'

export function AppDownloadBadges() {
  const { locale } = useRouter()
  const isArabic = locale === 'ar'

  return (
    <div>
      <p className="fs-body-sm font-medium text-white">
        {isArabic ? 'حمّل تطبيق مطار زايد الدولي' : 'Download the AUH app'}
      </p>
      <div className="mt-3 flex items-center gap-3">
        <a
          href="https://play.google.com"
          target="_blank"
          rel="noreferrer"
          aria-label={isArabic ? 'متوفر على Google Play' : 'Get it on Google Play'}
          className="opacity-90 transition-opacity hover:opacity-100"
        >
          <Image
            src="/assets/badges/google-play-badge.png"
            alt={isArabic ? 'متوفر على Google Play' : 'Get it on Google Play'}
            width={135}
            height={40}
            className="h-10"
            style={{ width: 'auto' }}
          />
        </a>
        <a
          href="https://apps.apple.com"
          target="_blank"
          rel="noreferrer"
          aria-label={isArabic ? 'حمّل من App Store' : 'Download on the App Store'}
          className="opacity-90 transition-opacity hover:opacity-100"
        >
          <Image
            src="/assets/badges/app-store-badge.png"
            alt={isArabic ? 'حمّل من App Store' : 'Download on the App Store'}
            width={120}
            height={40}
            className="h-10"
            style={{ width: 'auto' }}
          />
        </a>
      </div>
    </div>
  )
}
