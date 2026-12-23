import { Injectable } from '@angular/core';
import {
  PendingBackendShuttleAdapter,
  SyntheticShuttleOperationsAdapter,
  resolveShuttleBoundary,
  type ShuttleOperationsAdapter,
  type ShuttlePageResult,
  type ShuttleRoute,
  type ShuttleRouteQuery,
  type ShuttleSchedule,
  type ShuttleScheduleQuery,
  type ShuttleVehicle,
  type ShuttleVehicleQuery
} from './shuttle-operations.adapter';
import { readWordPressMountConfig } from './staff-http.client';

/**
 * Read-only Angular facade for ADM-005 Shuttle Operations Foundation.
 *
 * Fails closed via `PendingBackendShuttleAdapter` inside any WordPress-hosted
 * session until backend shuttle operations and booking capacity contracts are
 * approved. Uses `SyntheticShuttleOperationsAdapter` only in local preview
 * outside WordPress.
 */
@Injectable({ providedIn: 'root' })
export class StaffShuttleOperationsService {
  private readonly syntheticAdapter: ShuttleOperationsAdapter = new SyntheticShuttleOperationsAdapter();
  private readonly pendingAdapter: ShuttleOperationsAdapter = new PendingBackendShuttleAdapter();

  private resolveAdapter(): ShuttleOperationsAdapter {
    const config = readWordPressMountConfig();
    if (config.isWordPressHost) {
      return this.pendingAdapter;
    }
    const resolution = resolveShuttleBoundary({
      sessionUrl: config.sessionUrl,
      restNonce: config.restNonce,
      shuttleUrl: config.shuttleUrl
    });
    return resolution.mode === 'fail-closed' ? this.pendingAdapter : this.syntheticAdapter;
  }

  get source(): 'synthetic' | 'contract-pending' {
    return this.resolveAdapter().source;
  }

  loadRoutesPage(query: ShuttleRouteQuery): Promise<ShuttlePageResult<ShuttleRoute>> {
    return this.resolveAdapter().listRoutes(query);
  }

  loadRouteByCode(routeCode: string): Promise<ShuttleRoute> {
    return this.resolveAdapter().getRouteByCode(routeCode);
  }

  loadSchedulesPage(query: ShuttleScheduleQuery): Promise<ShuttlePageResult<ShuttleSchedule>> {
    return this.resolveAdapter().listSchedules(query);
  }

  loadScheduleById(scheduleId: string): Promise<ShuttleSchedule> {
    return this.resolveAdapter().getScheduleById(scheduleId);
  }

  loadVehiclesPage(query: ShuttleVehicleQuery): Promise<ShuttlePageResult<ShuttleVehicle>> {
    return this.resolveAdapter().listVehicles(query);
  }

  loadVehicleById(fleetId: string): Promise<ShuttleVehicle> {
    return this.resolveAdapter().getVehicleById(fleetId);
  }
}
