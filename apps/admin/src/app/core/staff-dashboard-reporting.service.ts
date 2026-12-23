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
import {
  StaffHttpError,
  fetchProtectedJson,
  readWordPressMountConfig
} from './staff-http.client';

/**
 * Read-only Dashboard Reporting service with fail-closed live mode.
 * Fails closed inside any WordPress-hosted session when an approved
 * `data-reporting-url` endpoint is not injected by the backend.
 */
@Injectable({ providedIn: 'root' })
export class StaffDashboardReportingService {
  private resolveBoundary() {
    const config = readWordPressMountConfig();
    if (config.isWordPressHost && (!config.reportingUrl || !config.restNonce)) {
      return {
        mode: 'fail-closed' as const,
        reason:
          'Dashboard reporting endpoint is not configured on this WordPress-hosted session. Failing closed until operations KPI definitions and backend contracts are approved.'
      };
    }
    return resolveReportingBoundary({
      sessionUrl: config.sessionUrl,
      restNonce: config.restNonce,
      reportingUrl: config.reportingUrl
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

    const params = new URLSearchParams({ range: dateRange });
    try {
      const payload = await fetchProtectedJson(
        `${resolution.baseUrl}?${params.toString()}`,
        resolution.nonce
      );
      return {
        ...parseDashboardReportSnapshot(payload),
        source: 'wordpress-rest'
      };
    } catch (error: unknown) {
      if (error instanceof StaffHttpError) {
        if (error.kind === 'unauthorized') {
          throw new ReportingPermissionError(error.message);
        }
        if (error.kind === 'forbidden' || error.kind === 'misconfigured') {
          throw new ReportingPermissionError(
            'Dashboard reporting read access was denied by WordPress. Permissions remain enforced on the backend.'
          );
        }
        throw new ReportingFetchError(error.message);
      }
      throw new ReportingFetchError('Unable to contact the dashboard reporting endpoint.');
    }
  }
}
