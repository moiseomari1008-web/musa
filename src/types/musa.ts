export interface SiteSettings {
  id: number;
  companyName: string;
  slogan: string;
  description: string;
  logoUrl: string;
  heroImageUrl: string;
  restaurantImageUrl: string;
  primaryColor: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  address: string;
  openingHours: string;
  socialFacebook: string;
  socialInstagram: string;
  socialLinkedin: string;
  mapLat: string;
  mapLng: string;
  cancellationPolicy: string;
  termsText: string;
  privacyText: string;
  seoTitle: string;
  seoDescription: string;
  defaultCurrency: string;
  exchangeRateCdf: string;
  taxRatePct: string;
  invoicePrefix: string;
  timezone: string;
  dynamicPricingEnabled: boolean;
}

export interface Property {
  id: number;
  name: string;
  type: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  description: string;
  imageUrl: string;
  stars: number;
  buildingsCount: number;
  floorsCount: number;
  isActive: boolean;
}

export interface Unit {
  id: number;
  propertyId: number;
  code: string;
  name: string;
  unitKind: 'chambre' | 'suite' | 'appartement' | 'penthouse';
  category: string;
  building: string;
  floor: number;
  capacityAdults: number;
  capacityChildren: number;
  bedsCount: number;
  areaSqm: number;
  priceNightUsd: string;
  priceWeekUsd: string;
  priceMonthUsd: string;
  amenities: string[];
  description: string;
  imageUrl: string;
  galleryUrls: string[];
  status: 'disponible' | 'occupe' | 'reserve' | 'en_nettoyage' | 'en_maintenance' | 'indisponible';
  isPublished: boolean;
}

export interface Client {
  id: number;
  fullName: string;
  gender: string | null;
  phone: string;
  whatsapp: string | null;
  email: string;
  address: string | null;
  nationality: string | null;
  idDocumentType: string | null;
  idDocumentNumber: string | null;
  classification: 'standard' | 'fidele' | 'vip';
  preferences: string | null;
  complaints: string | null;
  notes: string | null;
  staysCount: number;
  totalSpentUsd: string;
}

export interface Reservation {
  id: number;
  reference: string;
  propertyId: number;
  unitId: number;
  clientId: number | null;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  bookingType: string;
  source: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  extraServices: Array<{ name: string; priceUsd: number; qty: number }>;
  nightlyRateUsd: string;
  subtotalUsd: string;
  discountUsd: string;
  taxUsd: string;
  totalUsd: string;
  paidUsd: string;
  status: 'en_attente' | 'confirmee' | 'check_in' | 'check_out' | 'annulee';
  notes: string | null;
  createdAt: string;
}

export interface Invoice {
  id: number;
  invoiceNumber: string;
  reservationId: number | null;
  clientId: number | null;
  propertyId: number;
  clientName: string;
  subtotalUsd: string;
  discountUsd: string;
  taxUsd: string;
  totalUsd: string;
  paidUsd: string;
  currency: string;
  exchangeRate: string;
  status: string;
  motif?: string | null;
  staysCount?: number | null;
  notes?: string | null;
  items: Array<{ label: string; qty: number; unitPriceUsd: number; totalUsd: number }>;
  createdAt: string;
}

export interface CustomFieldOption {
  id: number;
  fieldKey: string;
  label: string;
  value: string;
}

export interface Payment {
  id: number;
  transactionRef: string;
  invoiceId: number | null;
  reservationId: number | null;
  propertyId: number;
  cashRegisterId: number | null;
  clientName: string;
  amount: string;
  currency: 'USD' | 'CDF';
  amountUsdEquivalent: string;
  exchangeRate: string;
  method: string;
  operationType: string;
  status: string;
  recordedBy: string;
  notes: string | null;
  paidAt: string;
}

export interface CashRegister {
  id: number;
  propertyId: number;
  openedByName: string;
  closedByName: string | null;
  openingBalanceUsd: string;
  openingBalanceCdf: string;
  closingBalanceUsd: string | null;
  closingBalanceCdf: string | null;
  status: 'ouverte' | 'fermee';
  notes: string | null;
  openedAt: string;
  closedAt: string | null;
}

export interface HousekeepingTask {
  id: number;
  propertyId: number;
  unitId: number;
  assignedTo: string;
  taskType: string;
  scheduledDate: string;
  status: 'a_nettoyer' | 'en_cours' | 'nettoyee' | 'a_controler' | 'validee';
  lostAndFound: string | null;
  suppliesUsed: string | null;
  notes: string | null;
}

export interface MaintenanceTicket {
  id: number;
  propertyId: number;
  unitId: number | null;
  title: string;
  description: string;
  equipment: string;
  priority: 'basse' | 'moyenne' | 'haute' | 'urgente';
  ticketType: 'corrective' | 'preventive';
  assignedTo: string;
  estimatedCostUsd: string;
  actualCostUsd: string;
  blockUnit: boolean;
  status: 'signalee' | 'en_attente' | 'en_cours' | 'resolue' | 'annulee';
  reportedAt: string;
  resolvedAt: string | null;
}

export interface RestaurantItem {
  id: number;
  propertyId: number;
  name: string;
  category: string;
  priceUsd: string;
  description: string;
  imageUrl: string;
  isAvailable: boolean;
  isPublished: boolean;
}

export interface RestaurantTable {
  id: number;
  propertyId: number;
  tableNumber: string;
  seats: number;
  zone: string;
  status: string;
}

export interface RestaurantOrder {
  id: number;
  orderRef: string;
  propertyId: number;
  tableId: number | null;
  reservationId: number | null;
  serverName: string;
  orderType: string;
  items: Array<{ itemId: number; name: string; qty: number; priceUsd: number }>;
  totalUsd: string;
  status: string;
  chargeToRoom: boolean;
  createdAt: string;
}

export interface StockItem {
  id: number;
  propertyId: number;
  sku: string;
  name: string;
  category: string;
  unitOfMeasure: string;
  quantity: number;
  minThreshold: number;
  unitCostUsd: string;
  supplierName: string;
  depot: string;
  expiryDate: string | null;
}

export interface StockMovement {
  id: number;
  stockItemId: number;
  movementType: string;
  quantity: number;
  reference: string | null;
  notes: string | null;
  performedBy: string;
  createdAt: string;
}

export interface PurchaseOrder {
  id: number;
  poNumber: string;
  propertyId: number;
  supplierName: string;
  items: Array<{ name: string; qty: number; unitCostUsd: number }>;
  totalUsd: string;
  status: string;
  createdAt: string;
}

export interface Employee {
  id: number;
  propertyId: number;
  fullName: string;
  roleTitle: string;
  department: string;
  contractType: string;
  phone: string;
  email: string;
  baseSalaryUsd: string;
  bonusUsd: string;
  advanceUsd: string;
  schedule: string;
  status: string;
  hiredAt: string;
}

export interface AttendanceRecord {
  id: number;
  employeeId: number;
  workDate: string;
  status: string;
  shift: string;
  notes: string | null;
}

export interface Promotion {
  id: number;
  title: string;
  code: string;
  discountPct: number;
  description: string;
  validFrom: string;
  validTo: string;
  propertyId: number | null;
  isActive: boolean;
}

export interface Publication {
  id: number;
  title: string;
  category: string;
  mediaType: string;
  mediaUrl: string;
  description: string;
  displayedPriceUsd: string | null;
  isFeatured: boolean;
  isPublished: boolean;
}

export interface Review {
  id: number;
  guestName: string;
  guestRole: string;
  propertyId: number | null;
  rating: number;
  comment: string;
  isPublished: boolean;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  isRead: boolean;
  targetRole: string;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string;
  createdAt: string;
}

export interface EncryptedBackup {
  id: number;
  backupRef: string;
  createdBy: string;
  algorithm: string;
  checksumSha256: string;
  recordCount: number;
  createdAt: string;
}
