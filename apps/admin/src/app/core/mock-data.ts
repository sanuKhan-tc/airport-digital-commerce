/**
 * Clearly labeled synthetic mock datasets for ADM-001 foundation screens.
 * No real passenger, customer, payment, or passport data is included.
 * Backend WordPress REST endpoints will replace these adapters in subsequent phases.
 */

export type BadgeTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

export interface DashboardMetric {
  id: string;
  title: string;
  period: string;
  value: string;
  secondaryValue?: string;
  delta: string;
  trend: 'up' | 'down';
  comparisonLabel: string;
  sparkline: number[];
  accent: 'primary' | 'success' | 'warning' | 'info';
}

export interface CategoryFulfillmentSummary {
  category: string;
  ordersCount: number;
  sharePercent: number;
  delta: string;
  trend: 'up' | 'down';
}

export interface MockOrder {
  orderNumber: string;
  createdLabel: string;
  travelerRef: string;
  category: 'Duty Free' | 'Lounge Access' | 'Airport Shuttle' | 'Mixed Cart';
  terminal: 'Terminal A' | 'Transfer Zone' | 'Curbside West';
  totalAed: number;
  fulfillmentStatus: 'Pending' | 'Confirmed' | 'Processing' | 'Ready' | 'Completed' | 'Cancelled';
}

export interface MockProduct {
  sku: string;
  title: string;
  category: 'Duty Free' | 'Lounge Access' | 'Airport Shuttle' | 'Travel Retail';
  terminal: 'Terminal A' | 'All Terminals';
  priceAed: number;
  stockCount: number;
  status: 'Active' | 'Low Stock' | 'Draft' | 'Paused';
}

export interface MockShuttleRoute {
  routeCode: string;
  routeName: string;
  origin: string;
  destination: string;
  durationMinutes: number;
  baseFareAed: number;
  status: 'Operational' | 'Scheduled' | 'Maintenance';
}

export interface MockShuttleSchedule {
  scheduleId: string;
  routeCode: string;
  departureTime: string;
  terminalBay: string;
  assignedVehicle: string;
  bookedSeats: number;
  seatCapacity: number;
  status: 'On Time' | 'Boarding' | 'Delayed' | 'Completed';
}

export interface MockShuttleVehicle {
  fleetId: string;
  plateCode: string;
  vehicleClass: 'Electric Shuttle' | 'Executive Van' | 'Accessible Coach';
  seatCapacity: number;
  assignedZone: string;
  inspectionDate: string;
  status: 'Available' | 'In Service' | 'Maintenance';
}

export interface MockStaffUser {
  staffCode: string;
  displayName: string;
  roleLabel: 'Operations Lead' | 'Fulfillment Coordinator' | 'Shuttle Dispatcher' | 'Catalog Editor';
  department: 'Commerce Ops' | 'Terminal A Desk' | 'Ground Transport' | 'Merchandising';
  capabilityScope: string;
  lastActiveLabel: string;
  status: 'Active' | 'Pending Review' | 'Suspended';
}

export interface OperationalNotice {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  tone: BadgeTone;
}

export const MOCK_NOTICES: readonly OperationalNotice[] = [
  {
    id: 'N-01',
    title: 'Mock data mode active',
    detail: 'Placeholder datasets are displayed until REST contracts are approved.',
    timeLabel: 'Now',
    tone: 'info'
  },
  {
    id: 'N-02',
    title: 'Shuttle Bay A3 capacity check',
    detail: 'Synthetic schedule SH-204 is at 85% seat allocation.',
    timeLabel: '12 min ago',
    tone: 'warning'
  },
  {
    id: 'N-03',
    title: 'WordPress capability boundary verified',
    detail: 'All protected actions remain enforced server-side.',
    timeLabel: '1 hr ago',
    tone: 'success'
  }
];

export const MOCK_DASHBOARD_METRICS: readonly DashboardMetric[] = [
  {
    id: 'gross-sales',
    title: 'Gross Commerce Volume',
    period: 'Last 7 days (Mock)',
    value: 'AED 342.8K',
    secondaryValue: 'Net AED 289.4K',
    delta: '+8.4%',
    trend: 'up',
    comparisonLabel: 'vs previous 7 days',
    sparkline: [32, 41, 38, 52, 49, 64, 71],
    accent: 'primary'
  },
  {
    id: 'total-orders',
    title: 'Unified Airport Orders',
    period: 'Last 7 days (Mock)',
    value: '1,482',
    delta: '+6.1%',
    trend: 'up',
    comparisonLabel: 'vs previous 7 days',
    sparkline: [48, 44, 53, 60, 58, 69, 76],
    accent: 'success'
  },
  {
    id: 'shuttle-bookings',
    title: 'Shuttle Reservations',
    period: 'Last 7 days (Mock)',
    value: '394',
    delta: '+11.2%',
    trend: 'up',
    comparisonLabel: 'vs previous 7 days',
    sparkline: [22, 28, 35, 31, 44, 49, 55],
    accent: 'info'
  },
  {
    id: 'pending-fulfillment',
    title: 'Pending Fulfillment',
    period: 'Current shift (Mock)',
    value: '27',
    delta: '-4.2%',
    trend: 'down',
    comparisonLabel: 'vs previous shift',
    sparkline: [42, 39, 36, 34, 31, 29, 27],
    accent: 'warning'
  }
];

export const MOCK_CATEGORY_FULFILLMENT: readonly CategoryFulfillmentSummary[] = [
  { category: 'Duty Free Retail', ordersCount: 684, sharePercent: 46, delta: '+9.2%', trend: 'up' },
  { category: 'Lounge Access Passes', ordersCount: 412, sharePercent: 28, delta: '+5.4%', trend: 'up' },
  { category: 'Airport Shuttle', ordersCount: 258, sharePercent: 17, delta: '+11.2%', trend: 'up' },
  { category: 'Mixed Cart Bundles', ordersCount: 128, sharePercent: 9, delta: '-1.8%', trend: 'down' }
];

export const MOCK_ORDERS: readonly MockOrder[] = [
  { orderNumber: 'AUH-2026-1048', createdLabel: '4 min ago', travelerRef: 'Order Ref #PAX-4810', category: 'Mixed Cart', terminal: 'Terminal A', totalAed: 1240, fulfillmentStatus: 'Pending' },
  { orderNumber: 'AUH-2026-1047', createdLabel: '11 min ago', travelerRef: 'Order Ref #PAX-4809', category: 'Duty Free', terminal: 'Terminal A', totalAed: 580, fulfillmentStatus: 'Confirmed' },
  { orderNumber: 'AUH-2026-1046', createdLabel: '19 min ago', travelerRef: 'Order Ref #PAX-4804', category: 'Airport Shuttle', terminal: 'Curbside West', totalAed: 165, fulfillmentStatus: 'Processing' },
  { orderNumber: 'AUH-2026-1045', createdLabel: '26 min ago', travelerRef: 'Order Ref #PAX-4798', category: 'Lounge Access', terminal: 'Transfer Zone', totalAed: 320, fulfillmentStatus: 'Ready' },
  { orderNumber: 'AUH-2026-1044', createdLabel: '38 min ago', travelerRef: 'Order Ref #PAX-4791', category: 'Duty Free', terminal: 'Terminal A', totalAed: 890, fulfillmentStatus: 'Completed' },
  { orderNumber: 'AUH-2026-1043', createdLabel: '52 min ago', travelerRef: 'Order Ref #PAX-4787', category: 'Airport Shuttle', terminal: 'Curbside West', totalAed: 210, fulfillmentStatus: 'Pending' },
  { orderNumber: 'AUH-2026-1042', createdLabel: '1 hr ago', travelerRef: 'Order Ref #PAX-4782', category: 'Mixed Cart', terminal: 'Terminal A', totalAed: 1540, fulfillmentStatus: 'Processing' },
  { orderNumber: 'AUH-2026-1041', createdLabel: '1 hr ago', travelerRef: 'Order Ref #PAX-4775', category: 'Lounge Access', terminal: 'Transfer Zone', totalAed: 640, fulfillmentStatus: 'Completed' },
  { orderNumber: 'AUH-2026-1040', createdLabel: '2 hr ago', travelerRef: 'Order Ref #PAX-4768', category: 'Duty Free', terminal: 'Terminal A', totalAed: 430, fulfillmentStatus: 'Cancelled' },
  { orderNumber: 'AUH-2026-1039', createdLabel: '2 hr ago', travelerRef: 'Order Ref #PAX-4761', category: 'Airport Shuttle', terminal: 'Curbside West', totalAed: 165, fulfillmentStatus: 'Confirmed' },
  { orderNumber: 'AUH-2026-1038', createdLabel: '3 hr ago', travelerRef: 'Order Ref #PAX-4755', category: 'Duty Free', terminal: 'Terminal A', totalAed: 715, fulfillmentStatus: 'Ready' },
  { orderNumber: 'AUH-2026-1037', createdLabel: '3 hr ago', travelerRef: 'Order Ref #PAX-4749', category: 'Mixed Cart', terminal: 'Terminal A', totalAed: 980, fulfillmentStatus: 'Completed' }
];

export const MOCK_PRODUCTS: readonly MockProduct[] = [
  { sku: 'DF-AUH-001', title: 'Signature Amber Oud Gift Set (100ml)', category: 'Duty Free', terminal: 'Terminal A', priceAed: 485, stockCount: 42, status: 'Active' },
  { sku: 'LNG-AUH-014', title: 'Terminal A Departure Lounge Pass (3 Hours)', category: 'Lounge Access', terminal: 'Terminal A', priceAed: 295, stockCount: 120, status: 'Active' },
  { sku: 'SHU-AUH-003', title: 'Express Curbside to Yas Island Transfer', category: 'Airport Shuttle', terminal: 'All Terminals', priceAed: 165, stockCount: 36, status: 'Active' },
  { sku: 'DF-AUH-019', title: 'Artisan Emirati Dates Assortment Box', category: 'Duty Free', terminal: 'Terminal A', priceAed: 140, stockCount: 8, status: 'Low Stock' },
  { sku: 'TRV-AUH-007', title: 'Universal Travel Power Adapter (GaN 65W)', category: 'Travel Retail', terminal: 'All Terminals', priceAed: 210, stockCount: 64, status: 'Active' },
  { sku: 'LNG-AUH-022', title: 'Family Quiet Suite Upgrade Add-On', category: 'Lounge Access', terminal: 'Terminal A', priceAed: 540, stockCount: 5, status: 'Low Stock' },
  { sku: 'DF-AUH-031', title: 'Desert Botanicals Travel Skincare Trio', category: 'Duty Free', terminal: 'Terminal A', priceAed: 310, stockCount: 0, status: 'Paused' },
  { sku: 'TRV-AUH-012', title: 'Noise-Canceling Cabin Headphones (Draft)', category: 'Travel Retail', terminal: 'Terminal A', priceAed: 1190, stockCount: 18, status: 'Draft' }
];

export const MOCK_SHUTTLE_ROUTES: readonly MockShuttleRoute[] = [
  { routeCode: 'RT-AUH-01', routeName: 'Terminal A ↔ Yas Island Express', origin: 'Terminal A Arrivals Bay 2', destination: 'Yas Marina Hub', durationMinutes: 18, baseFareAed: 95, status: 'Operational' },
  { routeCode: 'RT-AUH-02', routeName: 'Terminal A ↔ Corniche Central', origin: 'Terminal A Arrivals Bay 4', destination: 'Corniche West Plaza', durationMinutes: 35, baseFareAed: 145, status: 'Operational' },
  { routeCode: 'RT-AUH-03', routeName: 'Terminal A ↔ Saadiyat Cultural District', origin: 'Terminal A Arrivals Bay 5', destination: 'Saadiyat Pavilion', durationMinutes: 28, baseFareAed: 130, status: 'Operational' },
  { routeCode: 'RT-AUH-04', routeName: 'Terminal A ↔ Al Maryah Financial Center', origin: 'Terminal A Arrivals Bay 3', destination: 'Al Maryah Promenade', durationMinutes: 30, baseFareAed: 135, status: 'Scheduled' },
  { routeCode: 'RT-AUH-05', routeName: 'Terminal A ↔ Expo & Convention Link', origin: 'Curbside West Bay 1', destination: 'ADNEC North Gate', durationMinutes: 25, baseFareAed: 120, status: 'Maintenance' }
];

export const MOCK_SHUTTLE_SCHEDULES: readonly MockShuttleSchedule[] = [
  { scheduleId: 'SH-201', routeCode: 'RT-AUH-01', departureTime: '12:30 GST', terminalBay: 'Bay A2', assignedVehicle: 'EV-SH-04', bookedSeats: 14, seatCapacity: 18, status: 'Boarding' },
  { scheduleId: 'SH-202', routeCode: 'RT-AUH-02', departureTime: '12:45 GST', terminalBay: 'Bay A4', assignedVehicle: 'EV-SH-07', bookedSeats: 11, seatCapacity: 18, status: 'On Time' },
  { scheduleId: 'SH-203', routeCode: 'RT-AUH-03', departureTime: '13:00 GST', terminalBay: 'Bay A5', assignedVehicle: 'EX-VN-02', bookedSeats: 6, seatCapacity: 8, status: 'On Time' },
  { scheduleId: 'SH-204', routeCode: 'RT-AUH-01', departureTime: '13:15 GST', terminalBay: 'Bay A2', assignedVehicle: 'EV-SH-09', bookedSeats: 16, seatCapacity: 18, status: 'Delayed' },
  { scheduleId: 'SH-205', routeCode: 'RT-AUH-04', departureTime: '13:30 GST', terminalBay: 'Bay A3', assignedVehicle: 'AC-CH-01', bookedSeats: 19, seatCapacity: 24, status: 'On Time' },
  { scheduleId: 'SH-206', routeCode: 'RT-AUH-02', departureTime: '11:45 GST', terminalBay: 'Bay A4', assignedVehicle: 'EV-SH-01', bookedSeats: 18, seatCapacity: 18, status: 'Completed' }
];

export const MOCK_SHUTTLE_VEHICLES: readonly MockShuttleVehicle[] = [
  { fleetId: 'EV-SH-01', plateCode: 'AUH-OPS-101', vehicleClass: 'Electric Shuttle', seatCapacity: 18, assignedZone: 'Terminal A Curbside', inspectionDate: '2026-12-10', status: 'In Service' },
  { fleetId: 'EV-SH-04', plateCode: 'AUH-OPS-104', vehicleClass: 'Electric Shuttle', seatCapacity: 18, assignedZone: 'Bay A2 Staging', inspectionDate: '2026-12-14', status: 'In Service' },
  { fleetId: 'EV-SH-07', plateCode: 'AUH-OPS-107', vehicleClass: 'Electric Shuttle', seatCapacity: 18, assignedZone: 'Bay A4 Staging', inspectionDate: '2026-12-18', status: 'Available' },
  { fleetId: 'EX-VN-02', plateCode: 'AUH-OPS-202', vehicleClass: 'Executive Van', seatCapacity: 8, assignedZone: 'VIP Arrivals Lane', inspectionDate: '2026-12-12', status: 'Available' },
  { fleetId: 'AC-CH-01', plateCode: 'AUH-OPS-301', vehicleClass: 'Accessible Coach', seatCapacity: 24, assignedZone: 'Bay A3 Staging', inspectionDate: '2026-12-05', status: 'In Service' },
  { fleetId: 'EV-SH-12', plateCode: 'AUH-OPS-112', vehicleClass: 'Electric Shuttle', seatCapacity: 18, assignedZone: 'Depot Bay 6', inspectionDate: '2026-11-28', status: 'Maintenance' }
];

export const MOCK_STAFF_USERS: readonly MockStaffUser[] = [
  { staffCode: 'STF-001', displayName: 'Operations Lead (Mock)', roleLabel: 'Operations Lead', department: 'Commerce Ops', capabilityScope: 'manage_airport_staff', lastActiveLabel: 'Active now', status: 'Active' },
  { staffCode: 'STF-002', displayName: 'Fulfillment Desk A (Mock)', roleLabel: 'Fulfillment Coordinator', department: 'Terminal A Desk', capabilityScope: 'manage_airport_staff', lastActiveLabel: '8 min ago', status: 'Active' },
  { staffCode: 'STF-003', displayName: 'Shuttle Control 01 (Mock)', roleLabel: 'Shuttle Dispatcher', department: 'Ground Transport', capabilityScope: 'manage_airport_staff', lastActiveLabel: '24 min ago', status: 'Active' },
  { staffCode: 'STF-004', displayName: 'Catalog Reviewer 02 (Mock)', roleLabel: 'Catalog Editor', department: 'Merchandising', capabilityScope: 'Pending role matrix', lastActiveLabel: 'Yesterday', status: 'Pending Review' },
  { staffCode: 'STF-005', displayName: 'Shift Relief Desk (Mock)', roleLabel: 'Fulfillment Coordinator', department: 'Terminal A Desk', capabilityScope: 'Revoked (Mock)', lastActiveLabel: '6 days ago', status: 'Suspended' }
];
