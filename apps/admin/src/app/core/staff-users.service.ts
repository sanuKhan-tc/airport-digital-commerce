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
 * Read-only staff directory service for ADM-004.
 * Fails closed inside any WordPress-hosted session when an approved
 * `data-staff-users-url` endpoint is not injected by the backend.
 */
@Injectable({ providedIn: 'root' })
export class StaffUsersService {
  private resolveBoundary() {
    const config = readWordPressMountConfig();
    if (config.isWordPressHost && (!config.staffUsersUrl || !config.restNonce)) {
      return {
        mode: 'fail-closed' as const,
        reason:
          'Staff directory endpoint is not configured on this WordPress-hosted session. Failing closed until the role matrix and backend API are approved.'
      };
    }
    return resolveStaffUsersBoundary({
      sessionUrl: config.sessionUrl,
      restNonce: config.restNonce,
      staffUsersUrl: config.staffUsersUrl
    });
  }

  private async requestJson(url: string, nonce: string): Promise<unknown> {
    try {
      return await fetchProtectedJson(url, nonce);
    } catch (error: unknown) {
      if (error instanceof StaffHttpError) {
        if (error.kind === 'unauthorized') {
          throw new StaffUsersPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new StaffUsersPermissionError(
            'Staff directory read access was denied by WordPress. Permissions remain enforced on the backend.'
          );
        }
        if (error.kind === 'not-found') {
          throw new StaffUsersNotFoundError('Requested staff user record was not found on this airport site.');
        }
        throw new StaffUsersFetchError(error.message);
      }
      throw new StaffUsersFetchError('Unable to contact the staff directory endpoint.');
    }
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
    if (query.department && query.department !== 'all') {
      params.set('department', clampQueryText(query.department, 60));
    }

    const payload = await this.requestJson(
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

    let safeId: number;
    try {
      safeId = clampPositiveIntId(userId, 'Staff user');
    } catch (error: unknown) {
      throw new StaffUsersFetchError(error instanceof Error ? error.message : 'Invalid staff user ID.');
    }

    const payload = await this.requestJson(`${resolution.baseUrl}/${safeId}`, resolution.nonce);
    return parseStaffUser(payload);
  }
}
