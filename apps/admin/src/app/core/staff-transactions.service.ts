import { Injectable } from '@angular/core';
import {
  MOCK_STAFF_TRANSACTIONS,
  TransactionsFetchError,
  TransactionsNotFoundError,
  TransactionsPermissionError,
  TransactionsUnavailableError,
  parseStaffTransaction,
  parseTransactionsPage,
  queryMockTransactionsPage,
  resolveTransactionsBoundary,
  type StaffTransaction,
  type TransactionsPageQuery,
  type TransactionsPageResponse
} from './transactions.adapter';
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
 * Read-only Transactions Reporting service with a pending live mode.
 * Fails closed inside any WordPress-hosted session until reporting permissions
 * and payment provider contracts are approved and `data-transactions-url` is injected.
 */
@Injectable({ providedIn: 'root' })
export class StaffTransactionsService {
  private resolveBoundary() {
    const config = readWordPressMountConfig();
    if (config.isWordPressHost && (!config.transactionsUrl || !config.restNonce)) {
      return {
        mode: 'fail-closed' as const,
        reason:
          'Transactions reporting endpoint is not configured on this WordPress-hosted session. Failing closed until reporting permissions and payment provider contracts are approved.'
      };
    }
    return resolveTransactionsBoundary({
      sessionUrl: config.sessionUrl,
      restNonce: config.restNonce,
      transactionsUrl: config.transactionsUrl
    });
  }

  private async requestJson(url: string, nonce: string): Promise<unknown> {
    try {
      return await fetchProtectedJson(url, nonce);
    } catch (error: unknown) {
      if (error instanceof StaffHttpError) {
        if (error.kind === 'unauthorized') {
          throw new TransactionsPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new TransactionsPermissionError(
            'Transactions reporting read access was denied by WordPress. Permissions remain enforced on the backend.'
          );
        }
        if (error.kind === 'not-found') {
          throw new TransactionsNotFoundError('Requested transaction record was not found on this airport site.');
        }
        throw new TransactionsFetchError(error.message);
      }
      throw new TransactionsFetchError('Unable to contact the transactions reporting endpoint.');
    }
  }

  async loadTransactionsPage(query: TransactionsPageQuery): Promise<TransactionsPageResponse> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new TransactionsUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      return {
        ...queryMockTransactionsPage(query),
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
    if (query.paymentStatus && query.paymentStatus !== 'all') {
      params.set('payment_status', clampQueryText(query.paymentStatus, 60));
    }
    if (query.orderStatus && query.orderStatus !== 'all') {
      params.set('order_status', clampQueryText(query.orderStatus, 60));
    }
    if (query.datePreset && query.datePreset !== 'all') {
      params.set('date_range', query.datePreset);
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
      ...parseTransactionsPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadTransactionById(transactionId: number): Promise<StaffTransaction> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new TransactionsUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      const found = MOCK_STAFF_TRANSACTIONS.find((item) => item.id === transactionId);
      if (!found) {
        throw new TransactionsNotFoundError(`Transaction #${transactionId} was not found.`);
      }
      return found;
    }

    let safeId: number;
    try {
      safeId = clampPositiveIntId(transactionId, 'Transaction');
    } catch (error: unknown) {
      throw new TransactionsFetchError(error instanceof Error ? error.message : 'Invalid transaction ID.');
    }

    const payload = await this.requestJson(`${resolution.baseUrl}/${safeId}`, resolution.nonce);
    return parseStaffTransaction(payload);
  }
}
