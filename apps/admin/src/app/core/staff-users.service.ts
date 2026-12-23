import { Injectable } from '@angular/core';
import {
  MOCK_STAFF_DIRECTORY,
  StaffUsersFetchError,
  StaffUsersNotFoundError,
  StaffUsersPermissionError,
  StaffUsersUnavailableError,
  parseStaffUser,
  parseStaffUserPage,
  queryMockStaffUsersPage,
  resolveStaffUsersBoundary,
  type StaffUserPageQuery,
  type StaffUserPageResponse,
  type StaffUserRecord
} from './staff-users.adapter';

/**
 * Read-only staff directory service for ADM-004.
 * Fails closed inside a WordPress-hosted session when an approved
 * `data-staff-users-url` endpoint is not injected by the backend.
 */
@Injectable({ providedIn: 'root' })
export class StaffUsersService {
  private resolveBoundary() {
    const root = document.querySelector('airport-admin');
    return resolveStaffUsersBoundary({
      sessionUrl: root?.getAttribute('data-session-url'),
      restNonce: root?.getAttribute('data-rest-nonce'),
      staffUsersUrl: root?.getAttribute('data-staff-users-url')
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
      throw new StaffUsersFetchError('Network error while contacting the staff directory endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new StaffUsersPermissionError(
        'Staff directory read access was denied by WordPress. Permissions remain enforced on the backend.'
      );
    }

    if (response.status === 404) {
      throw new StaffUsersNotFoundError('Requested staff user record was not found on this airport site.');
    }

    if (response.status === 400) {
      throw new StaffUsersFetchError('The staff directory query parameter was rejected by WordPress.');
    }

    if (!response.ok) {
      throw new StaffUsersFetchError(`Staff directory endpoint returned HTTP ${response.status}.`);
    }

    return response.json();
  }

  async loadStaffUsersPage(query: StaffUserPageQuery): Promise<StaffUserPageResponse> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new StaffUsersUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      return {
        ...queryMockStaffUsersPage(query),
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
    if (query.department && query.department !== 'all') {
      params.set('department', query.department);
    }

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}?${params.toString()}`,
      resolution.nonce
    );
    return {
      ...parseStaffUserPage(payload),
      source: 'wordpress-rest'
    };
  }

  async loadStaffUserById(userId: number): Promise<StaffUserRecord> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new StaffUsersUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      const found = MOCK_STAFF_DIRECTORY.find((item) => item.id === userId);
      if (!found) {
        throw new StaffUsersNotFoundError(`Staff record #${userId} was not found.`);
      }
      return found;
    }

    const payload = await this.fetchProtectedJson(
      `${resolution.baseUrl}/${userId}`,
      resolution.nonce
    );
    return parseStaffUser(payload);
  }
}
