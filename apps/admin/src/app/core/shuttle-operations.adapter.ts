/**
 * Typed read-only adapter interfaces and synthetic operational datasets for
 * ADM-005 Shuttle Operations Foundation.
 *
 * Constraints:
 * - Strictly read-only: no schedule edits, vehicle assignments, cancellations,
 *   or operational mutations.
 * - No live booking or capacity claims: nominal seat capacity reflects static
 *   vehicle configuration only; live seat availability and holds require an
 *   approved booking engine contract.
 * - No invented backend endpoints: live integration stays behind
 *   `PendingBackendShuttleAdapter` until backend contracts are approved.
 */

export type ShuttleSortDirection = 'asc' | 'desc' | null;

export interface ShuttleSortState {
  readonly column: string | null;
  readonly direction: ShuttleSortDirection;
}

export type ShuttleDataOrigin = 'synthetic';

export type ShuttleRouteStatus = 'Operational' | 'Scheduled' | 'Maintenance';
export type ShuttleCorridorType = 'Express' | 'City Link' | 'Cultural' | 'Business' | 'Event';

export type ShuttleDispatchStatus = 'On Time' | 'Boarding' | 'Delayed' | 'Completed';
export type ShuttleServiceDayType = 'Daily' | 'Peak' | 'Off-Peak';

export type ShuttleVehicleClass = 'Electric Shuttle' | 'Executive Van' | 'Accessible Coach';
export type ShuttleVehicleStatus = 'Available' | 'In Service' | 'Maintenance';
export type ShuttlePropulsionType = 'Battery Electric' | 'Hybrid' | 'Low-Emission Diesel';

export type ShuttlePreviewState = 'live' | 'loading' | 'empty' | 'error' | 'forbidden';

export interface ShuttleRoute {
  readonly routeCode: string;
  readonly routeName: string;
  readonly corridorType: ShuttleCorridorType;
  readonly originTerminal: string;
  readonly originBay: string;
  readonly destinationHub: string;
  readonly intermediateStops: readonly string[];
  readonly estimatedDurationMinutes: number;
  readonly distanceKm: number;
  readonly serviceWindow: string;
  readonly headwayMinutes: number;
  readonly accessibilityNotes: string;
  readonly status: ShuttleRouteStatus;
  readonly dataOrigin: ShuttleDataOrigin;
}

export interface ShuttleSchedule {
  readonly scheduleId: string;
  readonly routeCode: string;
  readonly routeName: string;
  readonly departureTimeLocal: string;
  readonly arrivalTimeEstimateLocal: string;
  readonly timezoneLabel: string;
  readonly terminalBay: string;
  readonly plannedVehicleRef: string;
  readonly plannedVehicleClass: ShuttleVehicleClass;
  readonly nominalSeatCapacity: number;
  readonly bookingCapacityState: 'contract-pending';
  readonly serviceDayType: ShuttleServiceDayType;
  readonly status: ShuttleDispatchStatus;
  readonly operationalNotes: string;
  readonly dataOrigin: ShuttleDataOrigin;
}

export interface ShuttleVehicle {
  readonly fleetId: string;
  readonly registrationCode: string;
  readonly vehicleClass: ShuttleVehicleClass;
  readonly propulsion: ShuttlePropulsionType;
  readonly nominalSeatCapacity: number;
  readonly wheelchairBays: number;
  readonly luggageCapacityUnits: number;
  readonly stagingZone: string;
  readonly lastInspectionDate: string;
  readonly nextInspectionDue: string;
  readonly status: ShuttleVehicleStatus;
  readonly telemetryState: 'contract-pending';
  readonly maintenanceNotes: string;
  readonly dataOrigin: ShuttleDataOrigin;
}

export interface ShuttleRouteQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly status: string;
  readonly corridorType: string;
  readonly sort?: ShuttleSortState;
}

export interface ShuttleScheduleQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly status: string;
  readonly routeCode: string;
  readonly serviceDayType: string;
  readonly sort?: ShuttleSortState;
}

export interface ShuttleVehicleQuery {
  readonly page: number;
  readonly perPage: number;
  readonly search: string;
  readonly status: string;
  readonly vehicleClass: string;
  readonly propulsion: string;
  readonly sort?: ShuttleSortState;
}

export interface ShuttlePageResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
  readonly totalPages: number;
  readonly source: 'synthetic';
}

export interface ShuttleOperationsAdapter {
  readonly source: 'synthetic' | 'contract-pending';
  listRoutes(query: ShuttleRouteQuery): Promise<ShuttlePageResult<ShuttleRoute>>;
  getRouteByCode(routeCode: string): Promise<ShuttleRoute>;
  listSchedules(query: ShuttleScheduleQuery): Promise<ShuttlePageResult<ShuttleSchedule>>;
  getScheduleById(scheduleId: string): Promise<ShuttleSchedule>;
  listVehicles(query: ShuttleVehicleQuery): Promise<ShuttlePageResult<ShuttleVehicle>>;
  getVehicleById(fleetId: string): Promise<ShuttleVehicle>;
}

export class ShuttlePermissionError extends Error {
  constructor(
    message = 'WordPress manage_airport_staff and an approved shuttle operations read capability are required to inspect shuttle records on this airport site.'
  ) {
    super(message);
    this.name = 'ShuttlePermissionError';
  }
}

export class ShuttleNotFoundError extends Error {
  constructor(message = 'The requested shuttle operational record was not found on this airport site.') {
    super(message);
    this.name = 'ShuttleNotFoundError';
  }
}

export class ShuttleFetchError extends Error {
  readonly code: 'SHUTTLE_FETCH_ERROR' | 'SHUTTLE_CONTRACT_PENDING';

  constructor(
    message = 'Unable to load shuttle operational records.',
    code: 'SHUTTLE_FETCH_ERROR' | 'SHUTTLE_CONTRACT_PENDING' = 'SHUTTLE_FETCH_ERROR'
  ) {
    super(message);
    this.name = 'ShuttleFetchError';
    this.code = code;
  }
}

export interface ShuttleViewStateInput<T> {
  readonly previewState: ShuttlePreviewState;
  readonly loading: boolean;
  readonly errorMessage: string;
  readonly forbiddenMessage: string;
  readonly rows: readonly T[];
  readonly previewErrorMessage: string;
  readonly previewForbiddenMessage: string;
}

export interface ResolvedShuttleViewState<T> {
  readonly mode: 'loading' | 'forbidden' | 'error' | 'empty' | 'ready';
  readonly loading: boolean;
  readonly forbiddenMessage: string;
  readonly errorMessage: string;
  readonly rows: readonly T[];
}

export function resolveShuttleViewState<T>(
  input: ShuttleViewStateInput<T>
): ResolvedShuttleViewState<T> {
  const loading = input.previewState === 'loading' || input.loading;
  const forbiddenMessage =
    input.previewState === 'forbidden'
      ? input.previewForbiddenMessage
      : input.forbiddenMessage;
  const errorMessage =
    input.previewState === 'error'
      ? input.previewErrorMessage
      : input.errorMessage;
  const rows = input.previewState === 'empty' ? [] : input.rows;

  if (loading) {
    return { mode: 'loading', loading: true, forbiddenMessage: '', errorMessage: '', rows: [] };
  }
  if (forbiddenMessage) {
    return { mode: 'forbidden', loading: false, forbiddenMessage, errorMessage: '', rows: [] };
  }
  if (errorMessage) {
    return { mode: 'error', loading: false, forbiddenMessage: '', errorMessage, rows: [] };
  }
  if (rows.length === 0) {
    return { mode: 'empty', loading: false, forbiddenMessage: '', errorMessage: '', rows: [] };
  }
  return { mode: 'ready', loading: false, forbiddenMessage: '', errorMessage: '', rows };
}

/**
 * Clearly labeled synthetic shuttle corridors for airport operations preview.
 * Excludes live pricing authority, live seat holds, and passenger data.
 */
export const SYNTHETIC_SHUTTLE_ROUTES: readonly ShuttleRoute[] = [
  {
    routeCode: 'RT-AUH-01',
    routeName: 'Terminal A ↔ Yas Island Express',
    corridorType: 'Express',
    originTerminal: 'Terminal A',
    originBay: 'Arrivals Bay A2',
    destinationHub: 'Yas Marina Hub',
    intermediateStops: ['Terminal A Curbside East', 'Yas West Plaza'],
    estimatedDurationMinutes: 18,
    distanceKm: 14,
    serviceWindow: '05:00 – 01:00 GST',
    headwayMinutes: 15,
    accessibilityNotes: 'Low-floor ramp boarding on all scheduled bays.',
    status: 'Operational',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-02',
    routeName: 'Terminal A ↔ Corniche Central',
    corridorType: 'City Link',
    originTerminal: 'Terminal A',
    originBay: 'Arrivals Bay A4',
    destinationHub: 'Corniche West Plaza',
    intermediateStops: ['Al Zahiyah Exchange', 'World Trade Center Stop'],
    estimatedDurationMinutes: 35,
    distanceKm: 34,
    serviceWindow: '04:30 – 02:00 GST',
    headwayMinutes: 20,
    accessibilityNotes: 'Step-free boarding; dedicated mobility assistance bay.',
    status: 'Operational',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-03',
    routeName: 'Terminal A ↔ Saadiyat Cultural District',
    corridorType: 'Cultural',
    originTerminal: 'Terminal A',
    originBay: 'Arrivals Bay A5',
    destinationHub: 'Saadiyat Pavilion',
    intermediateStops: ['Mamsha Promenade'],
    estimatedDurationMinutes: 28,
    distanceKm: 27,
    serviceWindow: '06:00 – 23:30 GST',
    headwayMinutes: 30,
    accessibilityNotes: 'Wheelchair-accessible coach priority on peak departures.',
    status: 'Operational',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-04',
    routeName: 'Terminal A ↔ Al Maryah Financial Center',
    corridorType: 'Business',
    originTerminal: 'Terminal A',
    originBay: 'Arrivals Bay A3',
    destinationHub: 'Al Maryah Promenade',
    intermediateStops: ['Galleria North Drop-off'],
    estimatedDurationMinutes: 30,
    distanceKm: 31,
    serviceWindow: '06:00 – 22:00 GST',
    headwayMinutes: 30,
    accessibilityNotes: 'Curbside level boarding with luggage assistance.',
    status: 'Scheduled',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-05',
    routeName: 'Terminal A ↔ Expo & Convention Link',
    corridorType: 'Event',
    originTerminal: 'Curbside West',
    originBay: 'Curbside West Bay 1',
    destinationHub: 'ADNEC North Gate',
    intermediateStops: ['Capital Gate Concourse'],
    estimatedDurationMinutes: 25,
    distanceKm: 24,
    serviceWindow: '07:00 – 21:00 GST',
    headwayMinutes: 30,
    accessibilityNotes: 'Bay surface maintenance scheduled; temporary detour signage.',
    status: 'Maintenance',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-06',
    routeName: 'Terminal A ↔ Masdar City Mobility Hub',
    corridorType: 'Express',
    originTerminal: 'Terminal A',
    originBay: 'Arrivals Bay A1',
    destinationHub: 'Masdar Central Plaza',
    intermediateStops: ['Masdar North Gate'],
    estimatedDurationMinutes: 14,
    distanceKm: 11,
    serviceWindow: '05:30 – 23:00 GST',
    headwayMinutes: 20,
    accessibilityNotes: 'Battery-electric low-floor shuttle corridor.',
    status: 'Operational',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-07',
    routeName: 'Terminal A ↔ Al Raha Waterfront',
    corridorType: 'City Link',
    originTerminal: 'Terminal A',
    originBay: 'Arrivals Bay A6',
    destinationHub: 'Al Raha Marina Promenade',
    intermediateStops: ['Al Bandar Pier'],
    estimatedDurationMinutes: 16,
    distanceKm: 13,
    serviceWindow: '06:00 – 00:00 GST',
    headwayMinutes: 25,
    accessibilityNotes: 'Step-free access at Terminal A and Al Bandar.',
    status: 'Operational',
    dataOrigin: 'synthetic'
  },
  {
    routeCode: 'RT-AUH-08',
    routeName: 'Terminal A ↔ Zayed Port Cruise Terminal',
    corridorType: 'Event',
    originTerminal: 'Curbside West',
    originBay: 'Curbside West Bay 2',
    destinationHub: 'Zayed Port Arrivals Hall',
    intermediateStops: ['Mina Waterfront'],
    estimatedDurationMinutes: 34,
    distanceKm: 36,
    serviceWindow: 'Seasonal Cruise Windows',
    headwayMinutes: 45,
    accessibilityNotes: 'High-luggage coach staging; operates on seasonal schedule.',
    status: 'Scheduled',
    dataOrigin: 'synthetic'
  }
];

/**
 * Clearly labeled synthetic departure schedules.
 * `nominalSeatCapacity` is static vehicle reference data — NOT live booking
 * availability or authoritative seat inventory.
 */
export const SYNTHETIC_SHUTTLE_SCHEDULES: readonly ShuttleSchedule[] = [
  {
    scheduleId: 'SH-201',
    routeCode: 'RT-AUH-01',
    routeName: 'Terminal A ↔ Yas Island Express',
    departureTimeLocal: '12:30 GST',
    arrivalTimeEstimateLocal: '12:48 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A2',
    plannedVehicleRef: 'EV-SH-04',
    plannedVehicleClass: 'Electric Shuttle',
    nominalSeatCapacity: 18,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Peak',
    status: 'Boarding',
    operationalNotes: 'Synthetic planning slot. Live passenger manifests and seat holds require booking contract.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-202',
    routeCode: 'RT-AUH-02',
    routeName: 'Terminal A ↔ Corniche Central',
    departureTimeLocal: '12:45 GST',
    arrivalTimeEstimateLocal: '13:20 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A4',
    plannedVehicleRef: 'EV-SH-07',
    plannedVehicleClass: 'Electric Shuttle',
    nominalSeatCapacity: 18,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Daily',
    status: 'On Time',
    operationalNotes: 'Standard city-link headway window.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-203',
    routeCode: 'RT-AUH-03',
    routeName: 'Terminal A ↔ Saadiyat Cultural District',
    departureTimeLocal: '13:00 GST',
    arrivalTimeEstimateLocal: '13:28 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A5',
    plannedVehicleRef: 'EX-VN-02',
    plannedVehicleClass: 'Executive Van',
    nominalSeatCapacity: 8,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Daily',
    status: 'On Time',
    operationalNotes: 'Planned executive van configuration for cultural corridor.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-204',
    routeCode: 'RT-AUH-01',
    routeName: 'Terminal A ↔ Yas Island Express',
    departureTimeLocal: '13:15 GST',
    arrivalTimeEstimateLocal: '13:33 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A2',
    plannedVehicleRef: 'EV-SH-09',
    plannedVehicleClass: 'Electric Shuttle',
    nominalSeatCapacity: 18,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Peak',
    status: 'Delayed',
    operationalNotes: 'Synthetic curbside congestion notice (+8 min estimated). Read-only view.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-205',
    routeCode: 'RT-AUH-04',
    routeName: 'Terminal A ↔ Al Maryah Financial Center',
    departureTimeLocal: '13:30 GST',
    arrivalTimeEstimateLocal: '14:00 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A3',
    plannedVehicleRef: 'AC-CH-01',
    plannedVehicleClass: 'Accessible Coach',
    nominalSeatCapacity: 24,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Daily',
    status: 'On Time',
    operationalNotes: 'Accessible coach with two dedicated wheelchair securing bays.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-206',
    routeCode: 'RT-AUH-02',
    routeName: 'Terminal A ↔ Corniche Central',
    departureTimeLocal: '11:45 GST',
    arrivalTimeEstimateLocal: '12:20 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A4',
    plannedVehicleRef: 'EV-SH-01',
    plannedVehicleClass: 'Electric Shuttle',
    nominalSeatCapacity: 18,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Daily',
    status: 'Completed',
    operationalNotes: 'Synthetic completed departure reference.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-207',
    routeCode: 'RT-AUH-06',
    routeName: 'Terminal A ↔ Masdar City Mobility Hub',
    departureTimeLocal: '13:45 GST',
    arrivalTimeEstimateLocal: '13:59 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A1',
    plannedVehicleRef: 'EV-SH-11',
    plannedVehicleClass: 'Electric Shuttle',
    nominalSeatCapacity: 18,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Daily',
    status: 'On Time',
    operationalNotes: 'Short-hop electric corridor.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-208',
    routeCode: 'RT-AUH-07',
    routeName: 'Terminal A ↔ Al Raha Waterfront',
    departureTimeLocal: '14:05 GST',
    arrivalTimeEstimateLocal: '14:21 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A6',
    plannedVehicleRef: 'EX-VN-05',
    plannedVehicleClass: 'Executive Van',
    nominalSeatCapacity: 8,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Off-Peak',
    status: 'On Time',
    operationalNotes: 'Off-peak waterfront transfer slot.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-209',
    routeCode: 'RT-AUH-03',
    routeName: 'Terminal A ↔ Saadiyat Cultural District',
    departureTimeLocal: '11:15 GST',
    arrivalTimeEstimateLocal: '11:43 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Bay A5',
    plannedVehicleRef: 'AC-CH-01',
    plannedVehicleClass: 'Accessible Coach',
    nominalSeatCapacity: 24,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Daily',
    status: 'Completed',
    operationalNotes: 'Morning cultural district departure completed on schedule.',
    dataOrigin: 'synthetic'
  },
  {
    scheduleId: 'SH-210',
    routeCode: 'RT-AUH-08',
    routeName: 'Terminal A ↔ Zayed Port Cruise Terminal',
    departureTimeLocal: '14:30 GST',
    arrivalTimeEstimateLocal: '15:04 GST',
    timezoneLabel: 'Asia/Dubai (GST)',
    terminalBay: 'Curbside West Bay 2',
    plannedVehicleRef: 'AC-CH-02',
    plannedVehicleClass: 'Accessible Coach',
    nominalSeatCapacity: 24,
    bookingCapacityState: 'contract-pending',
    serviceDayType: 'Off-Peak',
    status: 'Delayed',
    operationalNotes: 'Synthetic port staging hold pending terminal gate clearance.',
    dataOrigin: 'synthetic'
  }
];

/**
 * Clearly labeled synthetic shuttle fleet inventory.
 * Excludes driver personal data and live GPS/telemetry claims.
 */
export const SYNTHETIC_SHUTTLE_VEHICLES: readonly ShuttleVehicle[] = [
  {
    fleetId: 'EV-SH-01',
    registrationCode: 'AUH-OPS-101',
    vehicleClass: 'Electric Shuttle',
    propulsion: 'Battery Electric',
    nominalSeatCapacity: 18,
    wheelchairBays: 1,
    luggageCapacityUnits: 24,
    stagingZone: 'Terminal A Curbside',
    lastInspectionDate: '2026-12-10',
    nextInspectionDue: '2027-01-10',
    status: 'In Service',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Routine high-voltage and ramp check completed.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'EV-SH-04',
    registrationCode: 'AUH-OPS-104',
    vehicleClass: 'Electric Shuttle',
    propulsion: 'Battery Electric',
    nominalSeatCapacity: 18,
    wheelchairBays: 1,
    luggageCapacityUnits: 24,
    stagingZone: 'Bay A2 Staging',
    lastInspectionDate: '2026-12-14',
    nextInspectionDue: '2027-01-14',
    status: 'In Service',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'All cabin safety systems verified.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'EV-SH-07',
    registrationCode: 'AUH-OPS-107',
    vehicleClass: 'Electric Shuttle',
    propulsion: 'Battery Electric',
    nominalSeatCapacity: 18,
    wheelchairBays: 1,
    luggageCapacityUnits: 24,
    stagingZone: 'Bay A4 Staging',
    lastInspectionDate: '2026-12-18',
    nextInspectionDue: '2027-01-18',
    status: 'Available',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Staged at north charging apron.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'EV-SH-09',
    registrationCode: 'AUH-OPS-109',
    vehicleClass: 'Electric Shuttle',
    propulsion: 'Battery Electric',
    nominalSeatCapacity: 18,
    wheelchairBays: 1,
    luggageCapacityUnits: 24,
    stagingZone: 'Bay A2 Staging',
    lastInspectionDate: '2026-12-16',
    nextInspectionDue: '2027-01-16',
    status: 'In Service',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Scheduled HVAC filter replacement at next depot cycle.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'EV-SH-11',
    registrationCode: 'AUH-OPS-111',
    vehicleClass: 'Electric Shuttle',
    propulsion: 'Battery Electric',
    nominalSeatCapacity: 18,
    wheelchairBays: 1,
    luggageCapacityUnits: 24,
    stagingZone: 'Bay A1 Staging',
    lastInspectionDate: '2026-12-19',
    nextInspectionDue: '2027-01-19',
    status: 'Available',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Cleared for terminal short-hop corridors.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'EX-VN-02',
    registrationCode: 'AUH-OPS-202',
    vehicleClass: 'Executive Van',
    propulsion: 'Hybrid',
    nominalSeatCapacity: 8,
    wheelchairBays: 0,
    luggageCapacityUnits: 12,
    stagingZone: 'VIP Arrivals Lane',
    lastInspectionDate: '2026-12-12',
    nextInspectionDue: '2027-01-12',
    status: 'Available',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Cabin detailing and hybrid battery check complete.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'AC-CH-01',
    registrationCode: 'AUH-OPS-301',
    vehicleClass: 'Accessible Coach',
    propulsion: 'Low-Emission Diesel',
    nominalSeatCapacity: 24,
    wheelchairBays: 2,
    luggageCapacityUnits: 38,
    stagingZone: 'Bay A3 Staging',
    lastInspectionDate: '2026-12-05',
    nextInspectionDue: '2027-01-05',
    status: 'In Service',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Hydraulic lift load test passed.',
    dataOrigin: 'synthetic'
  },
  {
    fleetId: 'EV-SH-12',
    registrationCode: 'AUH-OPS-112',
    vehicleClass: 'Electric Shuttle',
    propulsion: 'Battery Electric',
    nominalSeatCapacity: 18,
    wheelchairBays: 1,
    luggageCapacityUnits: 24,
    stagingZone: 'Depot Bay 6',
    lastInspectionDate: '2026-11-28',
    nextInspectionDue: '2026-12-28',
    status: 'Maintenance',
    telemetryState: 'contract-pending',
    maintenanceNotes: 'Planned preventive brake and door-sensor inspection at depot.',
    dataOrigin: 'synthetic'
  }
];

function filterShuttleItems<T>(
  items: readonly T[],
  query: string,
  searchableFields: readonly (keyof T)[],
  predicates: readonly ((item: T) => boolean)[]
): T[] {
  const normalizedQuery = query.trim().toLowerCase();
  return items.filter((item) => {
    if (predicates.some((predicate) => !predicate(item))) {
      return false;
    }
    if (!normalizedQuery) return true;
    return searchableFields.some((field) => {
      const value = item[field];
      return value !== null && value !== undefined && String(value).toLowerCase().includes(normalizedQuery);
    });
  });
}

function sortShuttleItems<T>(items: readonly T[], sort?: ShuttleSortState): T[] {
  if (!sort?.column || !sort.direction) {
    return [...items];
  }
  const key = sort.column as keyof T;
  const factor = sort.direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (av === bv) return 0;
    if (av === null || av === undefined) return 1;
    if (bv === null || bv === undefined) return -1;
    if (typeof av === 'number' && typeof bv === 'number') {
      return (av - bv) * factor;
    }
    return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' }) * factor;
  });
}

function paginateShuttleItems<T>(
  items: readonly T[],
  requestedPage: number,
  perPage: number
): ShuttlePageResult<T> {
  const safePerPage = Math.max(1, Math.floor(perPage));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safePerPage));
  const page = Math.min(Math.max(1, Math.floor(requestedPage)), totalPages);
  const start = (page - 1) * safePerPage;
  return {
    items: items.slice(start, start + safePerPage),
    page,
    perPage: safePerPage,
    total,
    totalPages,
    source: 'synthetic'
  };
}

/**
 * Pure read-only synthetic adapter implementing `ShuttleOperationsAdapter`.
 */
export class SyntheticShuttleOperationsAdapter implements ShuttleOperationsAdapter {
  readonly source = 'synthetic' as const;

  async listRoutes(query: ShuttleRouteQuery): Promise<ShuttlePageResult<ShuttleRoute>> {
    const status = query.status.trim();
    const corridorType = query.corridorType.trim();
    const filtered = filterShuttleItems(
      SYNTHETIC_SHUTTLE_ROUTES,
      query.search,
      ['routeCode', 'routeName', 'corridorType', 'originTerminal', 'originBay', 'destinationHub', 'status'],
      [
        (item) => !status || status === 'all' || item.status === status,
        (item) => !corridorType || corridorType === 'all' || item.corridorType === corridorType
      ]
    );
    const sorted = sortShuttleItems(filtered, query.sort);
    return paginateShuttleItems(sorted, query.page, query.perPage);
  }

  async getRouteByCode(routeCode: string): Promise<ShuttleRoute> {
    const normalized = routeCode.trim().toUpperCase();
    const match = SYNTHETIC_SHUTTLE_ROUTES.find(
      (item) => item.routeCode.toUpperCase() === normalized
    );
    if (!match) {
      throw new ShuttleNotFoundError(`Shuttle route ${routeCode} was not found on this airport site.`);
    }
    return match;
  }

  async listSchedules(query: ShuttleScheduleQuery): Promise<ShuttlePageResult<ShuttleSchedule>> {
    const status = query.status.trim();
    const routeCode = query.routeCode.trim();
    const serviceDayType = query.serviceDayType.trim();
    const filtered = filterShuttleItems(
      SYNTHETIC_SHUTTLE_SCHEDULES,
      query.search,
      ['scheduleId', 'routeCode', 'routeName', 'terminalBay', 'plannedVehicleRef', 'plannedVehicleClass', 'status'],
      [
        (item) => !status || status === 'all' || item.status === status,
        (item) => !routeCode || routeCode === 'all' || item.routeCode === routeCode,
        (item) => !serviceDayType || serviceDayType === 'all' || item.serviceDayType === serviceDayType
      ]
    );
    const sorted = sortShuttleItems(filtered, query.sort);
    return paginateShuttleItems(sorted, query.page, query.perPage);
  }

  async getScheduleById(scheduleId: string): Promise<ShuttleSchedule> {
    const normalized = scheduleId.trim().toUpperCase();
    const match = SYNTHETIC_SHUTTLE_SCHEDULES.find(
      (item) => item.scheduleId.toUpperCase() === normalized
    );
    if (!match) {
      throw new ShuttleNotFoundError(`Shuttle schedule ${scheduleId} was not found on this airport site.`);
    }
    return match;
  }

  async listVehicles(query: ShuttleVehicleQuery): Promise<ShuttlePageResult<ShuttleVehicle>> {
    const status = query.status.trim();
    const vehicleClass = query.vehicleClass.trim();
    const propulsion = query.propulsion.trim();
    const filtered = filterShuttleItems(
      SYNTHETIC_SHUTTLE_VEHICLES,
      query.search,
      ['fleetId', 'registrationCode', 'vehicleClass', 'propulsion', 'stagingZone', 'status'],
      [
        (item) => !status || status === 'all' || item.status === status,
        (item) => !vehicleClass || vehicleClass === 'all' || item.vehicleClass === vehicleClass,
        (item) => !propulsion || propulsion === 'all' || item.propulsion === propulsion
      ]
    );
    const sorted = sortShuttleItems(filtered, query.sort);
    return paginateShuttleItems(sorted, query.page, query.perPage);
  }

  async getVehicleById(fleetId: string): Promise<ShuttleVehicle> {
    const normalized = fleetId.trim().toUpperCase();
    const match = SYNTHETIC_SHUTTLE_VEHICLES.find(
      (item) => item.fleetId.toUpperCase() === normalized
    );
    if (!match) {
      throw new ShuttleNotFoundError(`Shuttle vehicle ${fleetId} was not found on this airport site.`);
    }
    return match;
  }
}

export type ShuttleBoundaryResolution =
  | { readonly mode: 'fail-closed'; readonly reason: string }
  | { readonly mode: 'mock' };

/**
 * Resolves the shuttle operations data boundary:
 * - Inside any WordPress-hosted session (`data-session-url`, `data-rest-nonce`,
 *   or `data-shuttle-url` present), fails closed until backend shuttle operations
 *   contracts are approved.
 * - Outside WordPress (local preview), serves clearly labeled synthetic data.
 */
export function resolveShuttleBoundary(config: {
  readonly sessionUrl?: string | null;
  readonly restNonce?: string | null;
  readonly shuttleUrl?: string | null;
}): ShuttleBoundaryResolution {
  const sessionUrl = config.sessionUrl?.trim() || '';
  const nonce = config.restNonce?.trim() || '';
  const shuttleUrl = config.shuttleUrl?.trim() || '';

  if (sessionUrl || nonce || shuttleUrl) {
    return {
      mode: 'fail-closed',
      reason:
        'Shuttle operations backend contract is not approved for this WordPress-hosted session. Failing closed per security policy.'
    };
  }

  return { mode: 'mock' };
}

/**
 * Fail-closed adapter placeholder for future backend integration.
 * Does not invent or invoke any REST or GraphQL endpoints until
 * shuttle operations and booking contracts are approved.
 */
export class PendingBackendShuttleAdapter implements ShuttleOperationsAdapter {
  readonly source = 'contract-pending' as const;

  private failClosed(operation: string): never {
    throw new ShuttleFetchError(
      `Live shuttle operations backend contract is not approved yet (${operation}).`,
      'SHUTTLE_CONTRACT_PENDING'
    );
  }

  async listRoutes(): Promise<ShuttlePageResult<ShuttleRoute>> {
    this.failClosed('listRoutes');
  }

  async getRouteByCode(): Promise<ShuttleRoute> {
    this.failClosed('getRouteByCode');
  }

  async listSchedules(): Promise<ShuttlePageResult<ShuttleSchedule>> {
    this.failClosed('listSchedules');
  }

  async getScheduleById(): Promise<ShuttleSchedule> {
    this.failClosed('getScheduleById');
  }

  async listVehicles(): Promise<ShuttlePageResult<ShuttleVehicle>> {
    this.failClosed('listVehicles');
  }

  async getVehicleById(): Promise<ShuttleVehicle> {
    this.failClosed('getVehicleById');
  }
}
