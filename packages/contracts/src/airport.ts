export type Locale = 'en' | 'ar';

export interface AirportContext {
  readonly siteId: string;
  readonly code: string;
  readonly publicHost: string;
  readonly currency: string;
  readonly timeZone: string;
  readonly locales: readonly Locale[];
}

// Server-side only. Supply the host from a trusted ingress configuration.
export function resolveAirport(
  host: string,
  airports: readonly AirportContext[]
): AirportContext | undefined {
  const normalized = host.trim().toLowerCase();
  if (!normalized || /[\s/@?#\\]/.test(normalized)) return undefined;
  const matches = airports.filter((airport) => airport.publicHost.toLowerCase() === normalized);
  return matches.length === 1 ? matches[0] : undefined;
}

export function direction(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}
