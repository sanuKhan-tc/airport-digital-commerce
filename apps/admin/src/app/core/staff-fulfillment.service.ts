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
import {
  StaffHttpError,
  clampPage,
  clampPerPage,
  clampPositiveIntId,
  clampQueryText,
  fetchProtectedJson,
  readWordPressMountConfig
} from './staff-http.client';

/**
 * Read-only Category Fulfillment service with a pending live mode.
 * Fails closed inside any WordPress-hosted session until an approved
 * `data-fulfillment-url` endpoint is injected by the backend.
 */
@Injectable({ providedIn: 'root' })
export class StaffFulfillmentService {
  private resolveBoundary() {
    const config = readWordPressMountConfig();
    if (config.isWordPressHost && (!config.fulfillmentUrl || !config.restNonce)) {
      return {
        mode: 'fail-closed' as const,
        reason:
          'Category fulfillment endpoint is not configured on this WordPress-hosted session. Failing closed until operations and backend contracts are approved.'
      };
    }
    return resolveFulfillmentBoundary({
      sessionUrl: config.sessionUrl,
      restNonce: config.restNonce,
      fulfillmentUrl: config.fulfillmentUrl
    });
  }

  private async requestJson(url: string, nonce: string): Promise<unknown> {
    try {
      return await fetchProtectedJson(url, nonce);
    } catch (error: unknown) {
      if (error instanceof StaffHttpError) {
        if (error.kind === 'unauthorized') {
          throw new FulfillmentPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new FulfillmentPermissionError(
            'Category fulfillment read access was denied by WordPress. Permissions remain enforced on the backend.'
          );
        }
        if (error.kind === 'not-found') {
          throw new FulfillmentNotFoundError('Requested fulfillment work item was not found on this airport site.');
        }
        throw new FulfillmentFetchError(error.message);
      }
      throw new FulfillmentFetchError('Unable to contact the category fulfillment endpoint.');
    }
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
      page: String(clampPage(query.page)),
      per_page: String(clampPerPage(query.perPage))
    });
    const search = clampQueryText(query.search, 100);
    if (search.length > 0) {
      params.set('search', search);
    }
    if (query.categoryQueue && query.categoryQueue !== 'all') {
      params.set('category_queue', clampQueryText(query.categoryQueue, 60));
    }
    if (query.wooOrderStatus && query.wooOrderStatus !== 'all') {
      params.set('woo_order_status', clampQueryText(query.wooOrderStatus, 60));
    }
    if (query.proposedFulfillmentState && query.proposedFulfillmentState !== 'all') {
      params.set('fulfillment_state', clampQueryText(query.proposedFulfillmentState, 60));
    }

    const payload = await this.requestJson(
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

    let safeId: number;
    try {
      safeId = clampPositiveIntId(itemId, 'Fulfillment item');
    } catch (error: unknown) {
      throw new FulfillmentFetchError(error instanceof Error ? error.message : 'Invalid fulfillment item ID.');
    }

    const payload = await this.requestJson(`${resolution.baseUrl}/${safeId}`, resolution.nonce);
    return parseFulfillmentWorkItem(payload);
  }
}
