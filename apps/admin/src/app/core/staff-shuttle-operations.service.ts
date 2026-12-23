import { Injectable } from '@angular/core';
import {
  SyntheticShuttleOperationsAdapter,
  type ShuttleOperationsAdapter,
  type ShuttlePageResult,
  type ShuttleRoute,
  type ShuttleRouteQuery,
  type ShuttleSchedule,
  type ShuttleScheduleQuery,
  type ShuttleVehicle,
  type ShuttleVehicleQuery
} from './shuttle-operations.adapter';

/**
 * Read-only Angular facade for ADM-005 Shuttle Operations Foundation.
 *
 * Uses `SyntheticShuttleOperationsAdapter` until backend shuttle operations
 * and booking capacity contracts are approved. Never invents or invokes
 * unapproved backend endpoints and exposes zero mutation methods.
 */
@Injectable({ providedIn: 'root' })
export class StaffShuttleOperationsService {
  private readonly adapter: ShuttleOperationsAdapter = new SyntheticShuttleOperationsAdapter();

  readonly source = this.adapter.source;

  loadRoutesPage(query: ShuttleRouteQuery): Promise<ShuttlePageResult<ShuttleRoute>> {
    return this.adapter.listRoutes(query);
  }

  loadRouteByCode(routeCode: string): Promise<ShuttleRoute> {
    return this.adapter.getRouteByCode(routeCode);
  }

  loadSchedulesPage(query: ShuttleScheduleQuery): Promise<ShuttlePageResult<ShuttleSchedule>> {
    return this.adapter.listSchedules(query);
  }

  loadScheduleById(scheduleId: string): Promise<ShuttleSchedule> {
    return this.adapter.getScheduleById(scheduleId);
  }

  loadVehiclesPage(query: ShuttleVehicleQuery): Promise<ShuttlePageResult<ShuttleVehicle>> {
    return this.adapter.listVehicles(query);
  }

  loadVehicleById(fleetId: string): Promise<ShuttleVehicle> {
    return this.adapter.getVehicleById(fleetId);
  }
}
