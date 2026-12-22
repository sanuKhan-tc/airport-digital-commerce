import { Injectable } from '@angular/core';
import {
  CatalogFetchError,
  CatalogNotFoundError,
  CatalogPermissionError,
  MOCK_CATALOG_BRANDS,
  MOCK_CATALOG_CATEGORIES,
  MOCK_CATALOG_PRODUCTS,
  parseCatalogProduct,
  parseCatalogProductPage,
  parseCatalogTerms,
  queryMockCatalogPage,
  resolveCatalogApiBase,
  type CatalogPageQuery,
  type CatalogPageResponse,
  type CatalogProduct,
  type CatalogTerm
} from './catalog.adapter';

interface RestBoundary {
  readonly baseUrl: string;
  readonly nonce: string;
}

/**
 * Read-only staff catalog service wired to Codex WP-002 endpoints:
 *   GET /wp-json/airport-commerce/v1/staff/catalog/products
 *   GET /wp-json/airport-commerce/v1/staff/catalog/products/{product_id}
 *   GET /wp-json/airport-commerce/v1/staff/catalog/categories
 *   GET /wp-json/airport-commerce/v1/staff/catalog/brands
 *
 * Derives the catalog base URL directly from WordPress-injected `data-session-url`
 * so the admin never silently stays in mock mode inside WordPress.
 */
@Injectable({ providedIn: 'root' })
export class StaffCatalogService {
  private getRestBoundary(): RestBoundary | null {
    const root = document.querySelector('airport-admin');
    const sessionUrl = root?.getAttribute('data-session-url');
    const explicitCatalogUrl = root?.getAttribute('data-catalog-url');
    const nonce = root?.getAttribute('data-rest-nonce');
    const baseUrl = resolveCatalogApiBase(sessionUrl, explicitCatalogUrl);

    if (!baseUrl || !nonce) {
      return null;
    }
    return { baseUrl, nonce };
  }

  private async fetchProtectedJson(url: string, nonce: string): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(url, {
        credentials: 'same-origin',
        headers: { 'X-WP-Nonce': nonce },
        cache: 'no-store'
      });
    } catch {
      throw new CatalogFetchError('Network error while contacting the protected catalog endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new CatalogPermissionError(
        'Staff catalog read access was denied by WordPress. Verify your staff access and applicable product permissions.'
      );
    }

    if (response.status === 404) {
      throw new CatalogNotFoundError('Requested catalog resource was not found on this airport site.');
    }

    if (!response.ok) {
      throw new CatalogFetchError(`Catalog endpoint returned HTTP ${response.status}.`);
    }

    return response.json();
  }

  async loadProductsPage(query: CatalogPageQuery): Promise<CatalogPageResponse> {
    const boundary = this.getRestBoundary();
    if (!boundary) {
      return {
        ...queryMockCatalogPage(query),
        source: 'mock'
      };
    }

    const params = new URLSearchParams({
      page: String(Math.max(1, Math.floor(query.page))),
      per_page: String(Math.min(100, Math.max(1, Math.floor(query.perPage))))
    });
    if (query.search.trim().length > 0) {
      params.set('search', query.search.trim().slice(0, 100));
    }
    if (query.categoryId > 0) {
      params.set('category_id', String(query.categoryId));
    }

    const payload = await this.fetchProtectedJson(
      `${boundary.baseUrl}/products?${params.toString()}`,
      boundary.nonce
    );
    return {
      ...parseCatalogProductPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadProductById(productId: number): Promise<CatalogProduct> {
    const boundary = this.getRestBoundary();
    if (!boundary) {
      const found = MOCK_CATALOG_PRODUCTS.find((item) => item.id === productId);
      if (!found) {
        throw new CatalogNotFoundError(`Mock catalog product #${productId} does not exist.`);
      }
      return found;
    }

    const payload = await this.fetchProtectedJson(
      `${boundary.baseUrl}/products/${productId}`,
      boundary.nonce
    );
    return parseCatalogProduct(payload);
  }

  async loadCategories(): Promise<readonly CatalogTerm[]> {
    const boundary = this.getRestBoundary();
    if (!boundary) {
      return MOCK_CATALOG_CATEGORIES;
    }
    const payload = await this.fetchProtectedJson(`${boundary.baseUrl}/categories`, boundary.nonce);
    return parseCatalogTerms(payload);
  }

  async loadBrands(): Promise<readonly CatalogTerm[]> {
    const boundary = this.getRestBoundary();
    if (!boundary) {
      return MOCK_CATALOG_BRANDS;
    }
    const payload = await this.fetchProtectedJson(`${boundary.baseUrl}/brands`, boundary.nonce);
    return parseCatalogTerms(payload);
  }
}
