import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withFaust } from '@faustwp/core';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const siteUrl = (process.env.SITE_URL || 'https://www.zayedinternationalairport.ae').replace(/\/$/, '');

export default withFaust({
  env: {
    NEXT_PUBLIC_SITE_URL: siteUrl,
  },
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  i18n: {
    locales: ['en', 'ar'],
    defaultLocale: 'en',
    localeDetection: false,
  },
  sassOptions: {
    includePaths: [path.join(rootDir, 'src', 'styles')],
    silenceDeprecations: ['legacy-js-api'],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 90, 95],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560, 3840],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.wpenginepowered.com',
        pathname: '/wp-content/uploads/**',
      },
    ],
  },
});
