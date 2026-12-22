import { Injectable } from '@angular/core';
import {
  CatalogFetchError,
  CatalogPermissionError,
  MOCK_CATALOG_PRODUCTS,
  parseCatalogResponse,
  type CatalogListResponse
} from './catalog.adapter';

/**
 * Read-only staff catalog service.
 * Consumes Codex WP-002 protected REST endpoints when `data-catalog-url` and
 * `data-rest-nonce` are injected into `<airport-admin>` by WordPress; otherwise
 * serves clearly labeled synthetic mock data for local preview and pre-contract QA.
 */
@Injectable({ providedIn: 'root' })
export class StaffCatalogService {
  async loadCatalog(): Promise<CatalogListResponse> {
    const root = document.querySelector('airport-admin');
    const catalogUrl = root?.getAttribute('data-catalog-url');
    const nonce = root?.getAttribute('data-rest-nonce');

    if (!catalogUrl || !nonce) {
      return {
        items: MOCK_CATALOG_PRODUCTS,
        source: 'mock',
        airportSiteId: '1'
      };
    }

    let response: Response;
    try {
      response = await fetch(catalogUrl, {
        credentials: 'same-origin',
        headers: { 'X-WP-Nonce': nonce },
        cache: 'no-store'
      });
    } catch {
      throw new CatalogFetchError('Network error while contacting the protected catalog endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new CatalogPermissionError(
        'Staff catalog read access was denied by WordPress. Verify your airport staff capability.'
      );
    }

    if (!response.ok) {
      throw new CatalogFetchError(`Catalog endpoint returned HTTP ${response.status}.`);
    }

    const body: unknown = await response.json();
    const items = parseCatalogResponse(body);
    const siteId =
      body && typeof body === 'object' && 'airportSiteId' in body && typeof body.airportSiteId === 'string'
        ? body.airportSiteId
        : '1';

    return {
      items,
      source: 'wordpress-rest',
      airportSiteId: siteId
    };
  }
}
