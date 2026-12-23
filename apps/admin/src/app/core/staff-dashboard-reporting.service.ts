import { Injectable } from '@angular/core';
import {
  ReportingFetchError,
  ReportingPermissionError,
  ReportingUnavailableError,
  getMockReportingSnapshot,
  parseDashboardReportSnapshot,
  resolveReportingBoundary,
  type DashboardReportResponse,
  type ReportingDateRange
} from './dashboard-reporting.adapter';

/**
 * Read-only Dashboard Reporting service with fail-closed live mode.
 * Fails closed inside any WordPress-hosted session when an approved
 * `data-reporting-url` endpoint is not injected by the backend.
 */
@Injectable({ providedIn: 'root' })
export class StaffDashboardReportingService {
  private resolveBoundary() {
    const root = document.querySelector('airport-admin');
    return resolveReportingBoundary({
      sessionUrl: root?.getAttribute('data-session-url'),
      restNonce: root?.getAttribute('data-rest-nonce'),
      reportingUrl: root?.getAttribute('data-reporting-url')
    });
  }

  async loadReport(dateRange: ReportingDateRange): Promise<DashboardReportResponse> {
    const resolution = this.resolveBoundary();

    if (resolution.mode === 'fail-closed') {
      throw new ReportingUnavailableError(resolution.reason);
    }

    if (resolution.mode === 'mock') {
      return {
        ...getMockReportingSnapshot(dateRange),
        source: 'mock'
      };
    }

    let response: Response;
    try {
      const params = new URLSearchParams({ range: dateRange });
      response = await fetch(`${resolution.baseUrl}?${params.toString()}`, {
        credentials: 'same-origin',
        headers: { 'X-WP-Nonce': resolution.nonce },
        cache: 'no-store'
      });
    } catch {
      throw new ReportingFetchError('Network error while contacting the dashboard reporting endpoint.');
    }

    if (response.status === 401 || response.status === 403) {
      throw new ReportingPermissionError(
        'Dashboard reporting read access was denied by WordPress. Permissions remain enforced on the backend.'
      );
    }

    if (!response.ok) {
      throw new ReportingFetchError(`Reporting endpoint returned HTTP ${response.status}.`);
    }

    const payload: unknown = await response.json();
    return {
      ...parseDashboardReportSnapshot(payload),
      source: 'wordpress-rest'
    };
  }
}
