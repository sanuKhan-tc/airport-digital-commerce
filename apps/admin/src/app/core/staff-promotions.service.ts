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
 * Read-only Promotions Management Preview service with a pending live mode.
 * Fails closed inside any WordPress-hosted session until backend contracts
 * and staff permissions are approved and `data-promotions-url` is injected.
 */
@Injectable({ providedIn: 'root' })
export class StaffPromotionsService {
  private resolveBoundary() {
    const config = readWordPressMountConfig();
    if (config.isWordPressHost && (!config.promotionsUrl || !config.restNonce)) {
      return {
        mode: 'fail-closed' as const,
        reason:
          'Promotions endpoint is not configured on this WordPress-hosted session. Failing closed until backend contracts and staff permissions are approved.'
      };
    }
    return resolvePromotionsBoundary({
      sessionUrl: config.sessionUrl,
      restNonce: config.restNonce,
      promotionsUrl: config.promotionsUrl
    });
  }

  private async requestJson(url: string, nonce: string): Promise<unknown> {
    try {
      return await fetchProtectedJson(url, nonce);
    } catch (error: unknown) {
      if (error instanceof StaffHttpError) {
        if (error.kind === 'unauthorized') {
          throw new PromotionsPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new PromotionsPermissionError(
            'Promotions read access was denied by WordPress. Permissions remain enforced on the backend.'
          );
        }
        if (error.kind === 'not-found') {
          throw new PromotionsNotFoundError('Requested promotion record was not found on this airport site.');
        }
        throw new PromotionsFetchError(error.message);
      }
      throw new PromotionsFetchError('Unable to contact the promotions endpoint.');
    }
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
      page: String(clampPage(query.page)),
      per_page: String(clampPerPage(query.perPage))
    });
    const search = clampQueryText(query.search, 100);
    if (search.length > 0) {
      params.set('search', search);
    }
    if (query.status && query.status !== 'all') {
      params.set('status', clampQueryText(query.status, 60));
    }
    if (query.channelScope && query.channelScope !== 'all') {
      params.set('channel_scope', clampQueryText(query.channelScope, 60));
    }
    if (query.dateWindow && query.dateWindow !== 'all') {
      params.set('date_window', query.dateWindow);
    }
    if (query.dateFrom?.trim()) {
      params.set('date_from', clampQueryText(query.dateFrom, 20));
    }
    if (query.dateTo?.trim()) {
      params.set('date_to', clampQueryText(query.dateTo, 20));
    }

    const payload = await this.requestJson(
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

    let safeId: number;
    try {
      safeId = clampPositiveIntId(promotionId, 'Promotion');
    } catch (error: unknown) {
      throw new PromotionsFetchError(error instanceof Error ? error.message : 'Invalid promotion ID.');
    }

    const payload = await this.requestJson(`${resolution.baseUrl}/${safeId}`, resolution.nonce);
    return parseStaffPromotion(payload);
  }
}
