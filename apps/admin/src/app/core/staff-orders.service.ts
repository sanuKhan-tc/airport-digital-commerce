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
import {
  StaffHttpError,
  clampPage,
  clampPerPage,
  clampPositiveIntId,
  clampQueryText,
  fetchProtectedJson,
  readWordPressMountConfig
} from './staff-http.client';

type OrdersBoundary =
  | { readonly mode: 'wordpress-rest'; readonly baseUrl: string; readonly nonce: string }
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

/**
 * Read-only staff orders service aligned to Codex WP-003 (`docs/contracts/orders-v1.yaml`):
 *   GET /wp-json/airport-commerce/v1/staff/orders
 *   GET /wp-json/airport-commerce/v1/staff/orders/{order_id}
 *
 * Fails closed inside any WordPress-hosted session when configuration or nonce
 * is incomplete; serves synthetic mocks ONLY outside WordPress.
 */
@Injectable({ providedIn: 'root' })
export class StaffOrdersService {
  private resolveBoundary(): OrdersBoundary {
    const config = readWordPressMountConfig();
    if (!config.isWordPressHost) {
      return { mode: 'mock' };
    }

    const baseUrl = resolveOrdersApiBase(config.sessionUrl, config.ordersUrl);
    if (!baseUrl || !config.restNonce) {
      return {
        mode: 'fail-closed',
        reason:
          'WordPress orders boundary configuration or security nonce is incomplete. Failing closed.'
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
          throw new OrderPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new OrderPermissionError(
            'Staff order read access was denied by WordPress. Verify manage_airport_staff and edit_shop_orders capabilities.'
          );
        }
        if (error.kind === 'not-found') {
          throw new OrderNotFoundError('Requested order was not found on this airport site.');
        }
        throw new OrderFetchError(error.message);
      }
      throw new OrderFetchError('Unable to contact the protected orders endpoint.');
    }
  }

  async loadOrdersPage(query: OrderPageQuery): Promise<OrderPageResponse> {
    const boundary = this.resolveBoundary();
    if (boundary.mode === 'fail-closed') {
      throw new OrderPermissionError(boundary.reason);
    }
    if (boundary.mode === 'mock') {
      return {
        ...queryMockOrderPage(query),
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
    const status = clampQueryText(query.status, 100);
    if (status && status !== 'all') {
      params.set('status', status);
    }
    const fulfillmentStatus = clampQueryText(query.fulfillmentStatus, 100);
    if (fulfillmentStatus && fulfillmentStatus !== 'all') {
      params.set('fulfillment_status', fulfillmentStatus);
    }

    const payload = await this.requestJson(
      `${boundary.baseUrl}?${params.toString()}`,
      boundary.nonce
    );
    return {
      ...parseOrderPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadOrderById(orderId: number): Promise<StaffOrder> {
    const boundary = this.resolveBoundary();
    if (boundary.mode === 'fail-closed') {
      throw new OrderPermissionError(boundary.reason);
    }
    if (boundary.mode === 'mock') {
      const found = MOCK_STAFF_ORDERS.find((item) => item.id === orderId);
      if (!found) {
        throw new OrderNotFoundError(`Order #${orderId} was not found on this airport site.`);
      }
      return found;
    }

    let safeId: number;
    try {
      safeId = clampPositiveIntId(orderId, 'Order');
    } catch (error: unknown) {
      throw new OrderFetchError(
        error instanceof Error ? error.message : 'Invalid order identifier.'
      );
    }

    const payload = await this.requestJson(`${boundary.baseUrl}/${safeId}`, boundary.nonce);
    return parseStaffOrder(payload);
  }
}
