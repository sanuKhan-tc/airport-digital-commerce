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
import {
  StaffHttpError,
  clampPage,
  clampPerPage,
  clampPositiveIntId,
  clampQueryText,
  fetchProtectedJson,
  readWordPressMountConfig
} from './staff-http.client';

type CatalogBoundary =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

/**
 * Read-only staff catalog service wired to Codex WP-002 (`docs/contracts/catalog-v1.yaml`):
 *   GET /wp-json/airport-commerce/v1/staff/catalog/products
 *   GET /wp-json/airport-commerce/v1/staff/catalog/products/{product_id}
 *   GET /wp-json/airport-commerce/v1/staff/catalog/categories
 *   GET /wp-json/airport-commerce/v1/staff/catalog/brands
 *
 * Fails closed inside any WordPress-hosted session when configuration or nonce
 * is incomplete; serves synthetic mocks ONLY outside WordPress.
 */
@Injectable({ providedIn: 'root' })
export class StaffCatalogService {
  private resolveBoundary(): CatalogBoundary {
    const config = readWordPressMountConfig();
    if (!config.isWordPressHost) {
      return { mode: 'mock' };
    }

    const baseUrl = resolveCatalogApiBase(config.sessionUrl, config.catalogUrl);
    if (!baseUrl || !config.restNonce) {
      return {
        mode: 'fail-closed',
        reason:
          'WordPress catalog boundary configuration or security nonce is incomplete. Failing closed.'
      };
    }

    return { mode: 'wordpress-rest', baseUrl, nonce: config.restNonce };
  }

  private async requestJson(url: string, nonce: string): Promise<unknown> {
    try {
      return await fetchProtectedJson(url, nonce);
    } catch (error: unknown) {
      if (error instanceof StaffHttpError) {
        if (error.kind === 'unauthorized') {
          throw new CatalogPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new CatalogPermissionError(
            'Staff catalog read access was denied by WordPress. Verify your staff access and applicable product permissions.'
          );
        }
        if (error.kind === 'not-found') {
          throw new CatalogNotFoundError('Requested catalog resource was not found on this airport site.');
        }
        throw new CatalogFetchError(error.message);
      }
      throw new CatalogFetchError('Unable to contact the protected catalog endpoint.');
    }
  }

  async loadProductsPage(query: CatalogPageQuery): Promise<CatalogPageResponse> {
    const boundary = this.resolveBoundary();
    if (boundary.mode === 'fail-closed') {
      throw new CatalogPermissionError(boundary.reason);
    }
    if (boundary.mode === 'mock') {
      return {
        ...queryMockCatalogPage(query),
        source: 'mock'
      };
    }

    const params = new URLSearchParams({
      page: String(clampPage(query.page)),
      per_page: String(clampPerPage(query.perPage))
    });
    const search = clampQueryText(query.search, 100);
    if (search.length > 0) {
      params.set('search', search);
    }
    if (Number.isInteger(query.categoryId) && query.categoryId >= 1 && query.categoryId <= 2_147_483_647) {
      params.set('category_id', String(query.categoryId));
    }

    const payload = await this.requestJson(
      `${boundary.baseUrl}/products?${params.toString()}`,
      boundary.nonce
    );
    return {
      ...parseCatalogProductPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadProductById(productId: number): Promise<CatalogProduct> {
    const boundary = this.resolveBoundary();
    if (boundary.mode === 'fail-closed') {
      throw new CatalogPermissionError(boundary.reason);
    }
    if (boundary.mode === 'mock') {
      const found = MOCK_CATALOG_PRODUCTS.find((item) => item.id === productId);
      if (!found) {
        throw new CatalogNotFoundError(`Mock catalog product #${productId} does not exist.`);
      }
      return found;
    }

    let safeId: number;
    try {
      safeId = clampPositiveIntId(productId, 'Product');
    } catch (error: unknown) {
      throw new CatalogFetchError(
        error instanceof Error ? error.message : 'Invalid product identifier.'
      );
    }

    const payload = await this.requestJson(
      `${boundary.baseUrl}/products/${safeId}`,
      boundary.nonce
    );
    return parseCatalogProduct(payload);
  }

  async loadCategories(): Promise<readonly CatalogTerm[]> {
    const boundary = this.resolveBoundary();
    if (boundary.mode === 'fail-closed') {
      throw new CatalogPermissionError(boundary.reason);
    }
    if (boundary.mode === 'mock') {
      return MOCK_CATALOG_CATEGORIES;
    }
    const payload = await this.requestJson(`${boundary.baseUrl}/categories`, boundary.nonce);
    return parseCatalogTerms(payload);
  }

  async loadBrands(): Promise<readonly CatalogTerm[]> {
    const boundary = this.resolveBoundary();
    if (boundary.mode === 'fail-closed') {
      throw new CatalogPermissionError(boundary.reason);
    }
    if (boundary.mode === 'mock') {
      return MOCK_CATALOG_BRANDS;
    }
    const payload = await this.requestJson(`${boundary.baseUrl}/brands`, boundary.nonce);
    return parseCatalogTerms(payload);
  }
}
