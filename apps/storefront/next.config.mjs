import { withFaust } from '@faustwp/core';

export default withFaust({
  poweredByHeader: false,
  i18n: { locales: ['en', 'ar'], defaultLocale: 'en', localeDetection: false }
});
