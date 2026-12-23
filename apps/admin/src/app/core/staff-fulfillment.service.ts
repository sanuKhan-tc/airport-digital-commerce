import { Injectable } from '@angular/core';
import {
  FulfillmentFetchError,
  FulfillmentNotFoundError,
  FulfillmentPermissionError,
  FulfillmentUnavailableError,
  MOCK_FULFILLMENT_QUEUES,
  parseFulfillmentPage,
  parseFulfillmentWorkItem,
  queryMockFulfillmentPage,
  resolveFulfillmentBoundary,
  type FulfillmentPageQuery,
  type FulfillmentPageResponse,
  type FulfillmentWorkItem
} from './fulfillment.adapter';

/**
 * Read-only Category Fulfillment service with a pending live mode.
 * Fails closed inside any WordPress-hosted session until an approved
 * `data-fulfillment-url` endpoint is injected by the backend.
 */
@Injectable({ providedIn: 'root' })
export class StaffFulfillmentService {
  private resolveBoundary() {
    const root = document.querySelector('airport-admin');
    return resolveFulfillmentBoundary({
      sessionUrl: root?.getAttribute('data-session-url'),
      restNonce: root?.getAttribute('data-rest-nonce'),
      fulfillmentUrl: root?.getAttribute('data-fulfillment-url')
    });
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
      throw new FulfillmentFetchError('Network error while contacting the category fulfillment endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new FulfillmentPermissionError(
        'Category fulfillment read access was denied by WordPress. Permissions remain enforced on the backend.'
      );
    }

    if (response.status === 404) {
      throw new FulfillmentNotFoundError('Requested fulfillment work item was not found on this airport site.');
    }

    if (response.status === 400) {
      throw new FulfillmentFetchError('Fulfillment query or filter parameter was rejected by WordPress.');
    }

    if (!response.ok) {
      throw new FulfillmentFetchError(`Fulfillment endpoint returned HTTP ${response.status}.`);
    }

    return response.json();
  }

  async loadFulfillmentPage(query: FulfillmentPageQuery): Promise<FulfillmentPageResponse> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new FulfillmentUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      return {
        ...queryMockFulfillmentPage(query),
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
    if (query.categoryQueue && query.categoryQueue !== 'all') {
      params.set('category_queue', query.categoryQueue);
    }
    if (query.wooOrderStatus && query.wooOrderStatus !== 'all') {
      params.set('woo_order_status', query.wooOrderStatus);
    }
    if (query.proposedFulfillmentState && query.proposedFulfillmentState !== 'all') {
      params.set('fulfillment_state', query.proposedFulfillmentState);
    }

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}?${params.toString()}`,
      resolution.nonce
    );
    return {
      ...parseFulfillmentPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadWorkItemById(itemId: number): Promise<FulfillmentWorkItem> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new FulfillmentUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      const found = MOCK_FULFILLMENT_QUEUES.find((item) => item.id === itemId);
      if (!found) {
        throw new FulfillmentNotFoundError(`Fulfillment work item #${itemId} was not found.`);
      }
      return found;
    }

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}/${itemId}`,
      resolution.nonce
    );
    return parseFulfillmentWorkItem(payload);
  }
}
