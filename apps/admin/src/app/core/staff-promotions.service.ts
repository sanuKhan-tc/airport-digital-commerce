import { Injectable } from '@angular/core';
import {
  MOCK_STAFF_PROMOTIONS,
  PromotionsFetchError,
  PromotionsNotFoundError,
  PromotionsPermissionError,
  PromotionsUnavailableError,
  parsePromotionsPage,
  parseStaffPromotion,
  queryMockPromotionsPage,
  resolvePromotionsBoundary,
  type PromotionsPageQuery,
  type PromotionsPageResponse,
  type StaffPromotion
} from './promotions.adapter';

/**
 * Read-only Promotions Management Preview service with a pending live mode.
 * Fails closed inside any WordPress-hosted session until backend contracts
 * and staff permissions are approved and `data-promotions-url` is injected.
 */
@Injectable({ providedIn: 'root' })
export class StaffPromotionsService {
  private resolveBoundary() {
    const root = document.querySelector('airport-admin');
    return resolvePromotionsBoundary({
      sessionUrl: root?.getAttribute('data-session-url'),
      restNonce: root?.getAttribute('data-rest-nonce'),
      promotionsUrl: root?.getAttribute('data-promotions-url')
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
      throw new PromotionsFetchError('Network error while contacting the promotions endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new PromotionsPermissionError(
        'Promotions read access was denied by WordPress. Permissions remain enforced on the backend.'
      );
    }

    if (response.status === 404) {
      throw new PromotionsNotFoundError('Requested promotion record was not found on this airport site.');
    }

    if (response.status === 400) {
      throw new PromotionsFetchError('Promotions query or filter parameter was rejected by WordPress.');
    }

    if (!response.ok) {
      throw new PromotionsFetchError(`Promotions endpoint returned HTTP ${response.status}.`);
    }

    return response.json();
  }

  async loadPromotionsPage(query: PromotionsPageQuery): Promise<PromotionsPageResponse> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new PromotionsUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      return {
        ...queryMockPromotionsPage(query),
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
    if (query.channelScope && query.channelScope !== 'all') {
      params.set('channel_scope', query.channelScope);
    }
    if (query.dateWindow && query.dateWindow !== 'all') {
      params.set('date_window', query.dateWindow);
    }
    if (query.dateFrom?.trim()) {
      params.set('date_from', query.dateFrom.trim());
    }
    if (query.dateTo?.trim()) {
      params.set('date_to', query.dateTo.trim());
    }

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}?${params.toString()}`,
      resolution.nonce
    );
    return {
      ...parsePromotionsPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadPromotionById(promotionId: number): Promise<StaffPromotion> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new PromotionsUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      const found = MOCK_STAFF_PROMOTIONS.find((item) => item.id === promotionId);
      if (!found) {
        throw new PromotionsNotFoundError(`Promotion #${promotionId} was not found.`);
      }
      return found;
    }

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}/${promotionId}`,
      resolution.nonce
    );
    return parseStaffPromotion(payload);
  }
}
