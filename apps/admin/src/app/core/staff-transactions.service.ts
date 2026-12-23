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

/**
 * Read-only Transactions Reporting service with a pending live mode.
 * Fails closed inside any WordPress-hosted session until reporting permissions
 * and payment provider contracts are approved and `data-transactions-url` is injected.
 */
@Injectable({ providedIn: 'root' })
export class StaffTransactionsService {
  private resolveBoundary() {
    const root = document.querySelector('airport-admin');
    return resolveTransactionsBoundary({
      sessionUrl: root?.getAttribute('data-session-url'),
      restNonce: root?.getAttribute('data-rest-nonce'),
      transactionsUrl: root?.getAttribute('data-transactions-url')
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
      throw new TransactionsFetchError('Network error while contacting the transactions reporting endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new TransactionsPermissionError(
        'Transactions reporting read access was denied by WordPress. Permissions remain enforced on the backend.'
      );
    }

    if (response.status === 404) {
      throw new TransactionsNotFoundError('Requested transaction record was not found on this airport site.');
    }

    if (response.status === 400) {
      throw new TransactionsFetchError('Transactions query or filter parameter was rejected by WordPress.');
    }

    if (!response.ok) {
      throw new TransactionsFetchError(`Transactions endpoint returned HTTP ${response.status}.`);
    }

    return response.json();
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
      page: String(Math.max(1, Math.floor(query.page))),
      per_page: String(Math.min(100, Math.max(1, Math.floor(query.perPage))))
    });
    if (query.search.trim().length > 0) {
      params.set('search', query.search.trim().slice(0, 100));
    }
    if (query.paymentStatus && query.paymentStatus !== 'all') {
      params.set('payment_status', query.paymentStatus);
    }
    if (query.orderStatus && query.orderStatus !== 'all') {
      params.set('order_status', query.orderStatus);
    }
    if (query.datePreset && query.datePreset !== 'all') {
      params.set('date_range', query.datePreset);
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

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}/${transactionId}`,
      resolution.nonce
    );
    return parseStaffTransaction(payload);
  }
}
