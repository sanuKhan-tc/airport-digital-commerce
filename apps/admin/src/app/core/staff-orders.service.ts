import { Injectable } from '@angular/core';
import {
  MOCK_STAFF_ORDERS,
  OrderFetchError,
  OrderNotFoundError,
  OrderPermissionError,
  parseOrderPage,
  parseStaffOrder,
  queryMockOrderPage,
  resolveOrdersApiBase,
  type OrderPageQuery,
  type OrderPageResponse,
  type StaffOrder
} from './orders.adapter';

interface RestBoundary {
  readonly baseUrl: string;
  readonly nonce: string;
}

/**
 * Read-only staff orders service aligned to Codex WP-003 (`docs/contracts/orders-v1.yaml`):
 *   GET /wp-json/airport-commerce/v1/staff/orders
 *   GET /wp-json/airport-commerce/v1/staff/orders/{order_id}
 *
 * Derives the orders base URL directly from WordPress-injected `data-session-url`
 * and authenticates with the same-origin WordPress REST cookie + `X-WP-Nonce`.
 */
@Injectable({ providedIn: 'root' })
export class StaffOrdersService {
  private getRestBoundary(): RestBoundary | null {
    const root = document.querySelector('airport-admin');
    const sessionUrl = root?.getAttribute('data-session-url');
    const explicitOrdersUrl = root?.getAttribute('data-orders-url');
    const nonce = root?.getAttribute('data-rest-nonce');
    const baseUrl = resolveOrdersApiBase(sessionUrl, explicitOrdersUrl);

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
      throw new OrderFetchError('Network error while contacting the protected orders endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new OrderPermissionError(
        'Staff order read access was denied by WordPress. Verify manage_airport_staff and edit_shop_orders capabilities.'
      );
    }

    if (response.status === 404) {
      throw new OrderNotFoundError('Requested order was not found on this airport site.');
    }

    if (response.status === 400) {
      throw new OrderFetchError('The orders query or filter parameter was rejected by WordPress.');
    }

    if (!response.ok) {
      throw new OrderFetchError(`Orders endpoint returned HTTP ${response.status}.`);
    }

    return response.json();
  }

  async loadOrdersPage(query: OrderPageQuery): Promise<OrderPageResponse> {
    const boundary = this.getRestBoundary();
    if (!boundary) {
      return {
        ...queryMockOrderPage(query),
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
    if (query.status && query.status !== 'all') {
      params.set('status', query.status);
    }
    if (query.fulfillmentStatus && query.fulfillmentStatus !== 'all') {
      params.set('fulfillment_status', query.fulfillmentStatus);
    }

    const payload = await this.fetchProtectedJson(
      `${boundary.baseUrl}?${params.toString()}`,
      boundary.nonce
    );
    return {
      ...parseOrderPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadOrderById(orderId: number): Promise<StaffOrder> {
    const boundary = this.getRestBoundary();
    if (!boundary) {
      const found = MOCK_STAFF_ORDERS.find((item) => item.id === orderId);
      if (!found) {
        throw new OrderNotFoundError(`Order #${orderId} was not found on this airport site.`);
      }
      return found;
    }

    const payload = await this.fetchProtectedJson(
      `${boundary.baseUrl}/${orderId}`,
      boundary.nonce
    );
    return parseStaffOrder(payload);
  }
}
