import localFont from 'next/font/local'

/**
 * Self-hosted Graphik — critical Latin weights only (preloaded).
 * Light / italic are uncommon; browser falls back to nearest face.
 */
export const graphik = localFont({
  src: [
    { path: '../assets/fonts/graphik/GraphikRegular.otf', weight: '400', style: 'normal' },
    { path: '../assets/fonts/graphik/GraphikMedium.otf', weight: '500', style: 'normal' },
    { path: '../assets/fonts/graphik/GraphikSemibold.otf', weight: '600', style: 'normal' },
    { path: '../assets/fonts/graphik/GraphikBold.otf', weight: '700', style: 'normal' },
  ],
  variable: '--font-graphik',
  display: 'swap',
  preload: true,
})

/**
 * Arabic faces — needed for footer/locale copy but not above-the-fold English LCP.
 * `preload: false` keeps them off the critical request chain.
 */
export const graphikArabic = localFont({
  src: [
    { path: '../assets/fonts/graphik-arabic/GraphikArabic-Regular.otf', weight: '400', style: 'normal' },
    { path: '../assets/fonts/graphik-arabic/GraphikArabic-Medium.otf', weight: '500', style: 'normal' },
    { path: '../assets/fonts/graphik-arabic/GraphikArabic-SemiBold.otf', weight: '600', style: 'normal' },
    { path: '../assets/fonts/graphik-arabic/GraphikArabic-Bold.otf', weight: '700', style: 'normal' },
  ],
  variable: '--font-graphik-arabic',
  display: 'swap',
  preload: false,
})
