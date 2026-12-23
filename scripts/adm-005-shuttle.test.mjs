import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  PendingBackendShuttleAdapter,
  SYNTHETIC_SHUTTLE_ROUTES,
  SYNTHETIC_SHUTTLE_SCHEDULES,
  SYNTHETIC_SHUTTLE_VEHICLES,
  ShuttleFetchError,
  ShuttleNotFoundError,
  SyntheticShuttleOperationsAdapter,
  resolveShuttleViewState
} from '../apps/admin/src/app/core/shuttle-operations.adapter.ts';

test('ADM-005 synthetic adapter filters, sorts, paginates, and resolves details cleanly', async () => {
  const adapter = new SyntheticShuttleOperationsAdapter();
  assert.equal(adapter.source, 'synthetic');

  // Routes: pagination + search + corridor filter + sorting
  const routesPage1 = await adapter.listRoutes({
    page: 1,
    perPage: 5,
    search: '',
    status: 'all',
    corridorType: 'all',
    sort: { column: 'estimatedDurationMinutes', direction: 'asc' }
  });
  const routesPage2 = await adapter.listRoutes({
    page: 2,
    perPage: 5,
    search: '',
    status: 'all',
    corridorType: 'all',
    sort: { column: 'estimatedDurationMinutes', direction: 'asc' }
  });
  assert.equal(routesPage1.total, SYNTHETIC_SHUTTLE_ROUTES.length);
  assert.equal(routesPage1.totalPages, 2);
  assert.equal(routesPage1.items.length, 5);
  assert.equal(routesPage2.items.length, SYNTHETIC_SHUTTLE_ROUTES.length - 5);
  assert.ok(routesPage1.items[0].estimatedDurationMinutes <= routesPage1.items[4].estimatedDurationMinutes);

  const expressRoutes = await adapter.listRoutes({
    page: 1,
    perPage: 10,
    search: 'Yas',
    status: 'Operational',
    corridorType: 'Express'
  });
  assert.equal(expressRoutes.items.length, 1);
  assert.equal(expressRoutes.items[0].routeCode, 'RT-AUH-01');

  const routeDetail = await adapter.getRouteByCode('rt-auh-01');
  assert.equal(routeDetail.routeCode, 'RT-AUH-01');
  await assert.rejects(() => adapter.getRouteByCode('RT-UNKNOWN'), ShuttleNotFoundError);

  // Schedules: route + status + cadence filters + detail lookup
  const schedulesPage = await adapter.listSchedules({
    page: 1,
    perPage: 5,
    search: '',
    status: 'Delayed',
    routeCode: 'RT-AUH-01',
    serviceDayType: 'Peak'
  });
  assert.equal(schedulesPage.items.length, 1);
  assert.equal(schedulesPage.items[0].scheduleId, 'SH-204');
  assert.equal(schedulesPage.items[0].bookingCapacityState, 'contract-pending');

  const scheduleDetail = await adapter.getScheduleById('sh-204');
  assert.equal(scheduleDetail.scheduleId, 'SH-204');
  await assert.rejects(() => adapter.getScheduleById('SH-999'), ShuttleNotFoundError);

  // Vehicles: class + propulsion + status filters + detail lookup
  const vehiclesPage = await adapter.listVehicles({
    page: 1,
    perPage: 5,
    search: '',
    status: 'Available',
    vehicleClass: 'Executive Van',
    propulsion: 'Hybrid'
  });
  assert.equal(vehiclesPage.items.length, 1);
  assert.equal(vehiclesPage.items[0].fleetId, 'EX-VN-02');
  assert.equal(vehiclesPage.items[0].telemetryState, 'contract-pending');

  const vehicleDetail = await adapter.getVehicleById('ex-vn-02');
  assert.equal(vehicleDetail.fleetId, 'EX-VN-02');
  await assert.rejects(() => adapter.getVehicleById('EV-MISSING'), ShuttleNotFoundError);
});

test('ADM-005 pending backend adapter fails closed without inventing endpoints', async () => {
  const pending = new PendingBackendShuttleAdapter();
  assert.equal(pending.source, 'contract-pending');

  for (const call of [
    () => pending.listRoutes({ page: 1, perPage: 5, search: '', status: 'all', corridorType: 'all' }),
    () => pending.getRouteByCode('RT-AUH-01'),
    () => pending.listSchedules({ page: 1, perPage: 5, search: '', status: 'all', routeCode: 'all', serviceDayType: 'all' }),
    () => pending.getScheduleById('SH-201'),
    () => pending.listVehicles({ page: 1, perPage: 5, search: '', status: 'all', vehicleClass: 'all', propulsion: 'all' }),
    () => pending.getVehicleById('EV-SH-01')
  ]) {
    await assert.rejects(call, (err) => {
      assert.ok(err instanceof ShuttleFetchError);
      assert.equal(err.code, 'SHUTTLE_CONTRACT_PENDING');
      return true;
    });
  }
});

test('ADM-005 resolveShuttleViewState enforces loading, permission, error, empty, and ready precedence', () => {
  const base = {
    previewState: 'live',
    loading: false,
    errorMessage: '',
    forbiddenMessage: '',
    rows: SYNTHETIC_SHUTTLE_ROUTES.slice(0, 2),
    previewErrorMessage: 'Preview error',
    previewForbiddenMessage: 'Preview forbidden'
  };

  assert.equal(resolveShuttleViewState(base).mode, 'ready');
  assert.equal(resolveShuttleViewState({ ...base, previewState: 'loading' }).mode, 'loading');
  assert.equal(resolveShuttleViewState({ ...base, previewState: 'forbidden' }).mode, 'forbidden');
  assert.equal(resolveShuttleViewState({ ...base, previewState: 'error' }).mode, 'error');
  assert.equal(resolveShuttleViewState({ ...base, previewState: 'empty' }).mode, 'empty');
  assert.equal(resolveShuttleViewState({ ...base, rows: [] }).mode, 'empty');
  assert.equal(resolveShuttleViewState({ ...base, forbiddenMessage: '403 denied' }).mode, 'forbidden');
  assert.equal(resolveShuttleViewState({ ...base, errorMessage: 'Network failure' }).mode, 'error');
});

test('ADM-005 datasets and source exclude live booking claims, PII, storage, and invented endpoints', async () => {
  const serialized = JSON.stringify({
    SYNTHETIC_SHUTTLE_ROUTES,
    SYNTHETIC_SHUTTLE_SCHEDULES,
    SYNTHETIC_SHUTTLE_VEHICLES
  }).toLowerCase();

  assert.equal(serialized.includes('bookedseats'), false);
  assert.equal(serialized.includes('passport'), false);
  assert.equal(serialized.includes('@gmail'), false);
  assert.equal(serialized.includes('drivername'), false);

  const shuttleFiles = [
    '../apps/admin/src/app/core/shuttle-operations.adapter.ts',
    '../apps/admin/src/app/core/staff-shuttle-operations.service.ts',
    '../apps/admin/src/app/features/shuttle/shuttle-detail-drawer.component.ts',
    '../apps/admin/src/app/features/shuttle/shuttle-routes.page.ts',
    '../apps/admin/src/app/features/shuttle/shuttle-schedules.page.ts',
    '../apps/admin/src/app/features/shuttle/shuttle-vehicles.page.ts'
  ];
  for (const rel of shuttleFiles) {
    const content = await readFile(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    assert.equal(/\/wp-json\/.*shuttle/i.test(content), false, `Invented shuttle REST endpoint in ${rel}`);
    assert.equal(/\blocalStorage\b/.test(content), false, `Disallowed localStorage in ${rel}`);
    assert.equal(/\bsessionStorage\b/.test(content), false, `Disallowed sessionStorage in ${rel}`);
  }
});
