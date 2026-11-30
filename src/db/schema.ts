import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Paramètres généraux du site et de l'application
export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  companyName: text('company_name').notNull().default('MUSA APPARTE'),
  slogan: text('slogan')
    .notNull()
    .default("L'art de séjourner entre hôtellerie d'exception et résidences privées"),
  description: text('description')
    .notNull()
    .default(
      'Collection internationale d’hôtels, suites présidentielles et appartements meublés avec conciergerie 24/7 et gastronomie raffinée.'
    ),
  logoUrl: text('logo_url').notNull().default('/src/assets/images/musa_apparte_logo_1795730793467.jpg'),
  heroImageUrl: text('hero_image_url')
    .notNull()
    .default('/src/assets/images/hero_musa_residence_1795730795673.jpg'),
  restaurantImageUrl: text('restaurant_image_url')
    .notNull()
    .default('/src/assets/images/restaurant_gastronomie_1795730796443.jpg'),
  primaryColor: text('primary_color').notNull().default('#B89146'),
  contactEmail: text('contact_email').notNull().default('conciergerie@musa-apparte.com'),
  contactPhone: text('contact_phone').notNull().default('+243 812 345 678'),
  whatsappNumber: text('whatsapp_number').notNull().default('243812345678'),
  address: text('address').notNull().default('14 Avenue des Ambassadeurs, Gombe, Kinshasa'),
  openingHours: text('opening_hours').notNull().default('Réception & Conciergerie 24h/24 · 7j/7'),
  socialFacebook: text('social_facebook').notNull().default('https://facebook.com/musaapparte'),
  socialInstagram: text('social_instagram').notNull().default('https://instagram.com/musaapparte'),
  socialLinkedin: text('social_linkedin').notNull().default('https://linkedin.com/company/musaapparte'),
  mapLat: text('map_lat').notNull().default('-4.3033'),
  mapLng: text('map_lng').notNull().default('15.3082'),
  cancellationPolicy: text('cancellation_policy')
    .notNull()
    .default('Annulation gratuite jusqu’à 48 heures avant l’arrivée prévue. Au-delà, la première nuit est facturée.'),
  termsText: text('terms_text')
    .notNull()
    .default(
      'Les arrivées s’effectuent à partir de 14h00 et les départs avant 12h00. Une pièce d’identité officielle est requise lors du check-in.'
    ),
  privacyText: text('privacy_text')
    .notNull()
    .default(
      'Conforme au RGPD : vos données personnelles sont chiffrées, utilisées exclusivement pour la gestion de votre séjour et ne sont jamais cédées à des tiers.'
    ),
  seoTitle: text('seo_title').notNull().default('MUSA APPARTE — Hôtels & Appartements Meublés de Prestige'),
  seoDescription: text('seo_description')
    .notNull()
    .default('Réservez votre suite d’hôtel ou appartement meublé MUSA APPARTE avec suivi en temps réel.'),
  defaultCurrency: text('default_currency').notNull().default('USD'),
  exchangeRateCdf: numeric('exchange_rate_cdf', { precision: 12, scale: 2 }).notNull().default('2850.00'),
  taxRatePct: numeric('tax_rate_pct', { precision: 5, scale: 2 }).notNull().default('16.00'),
  invoicePrefix: text('invoice_prefix').notNull().default('FAC-MUSA-'),
  timezone: text('timezone').notNull().default('Africa/Kinshasa'),
  dynamicPricingEnabled: boolean('dynamic_pricing_enabled').notNull().default(true),
  maintenanceMode: boolean('maintenance_mode').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 2. Utilisateurs & Rôles (12 rôles) + MFA
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull().default('Collaborateur'),
  role: text('role').notNull().default('receptionniste'),
  status: text('status').notNull().default('active'), // active | blocked
  mfaEnabled: boolean('mfa_enabled').notNull().default(false),
  mfaSecret: text('mfa_secret'),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const exchangeRateHistory = pgTable('exchange_rate_history', {
  id: serial('id').primaryKey(),
  currencyFrom: text('currency_from').notNull().default('USD'),
  currencyTo: text('currency_to').notNull().default('CDF'),
  rate: numeric('rate', { precision: 12, scale: 2 }).notNull(),
  updatedBy: text('updated_by').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// 3. Multi-établissements (Hôtels, Résidences, Immeubles d'appartements)
export const properties = pgTable('properties', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull().default('hotel'), // hotel | residence | appartement_immeuble
  city: text('city').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  stars: integer('stars').notNull().default(5),
  buildingsCount: integer('buildings_count').notNull().default(1),
  floorsCount: integer('floors_count').notNull().default(4),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

// 4. Hébergements (Chambres, Suites, Appartements, Penthouses)
export const units = pgTable('units', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  unitKind: text('unit_kind').notNull().default('chambre'), // chambre | suite | appartement | penthouse
  category: text('category').notNull().default('Deluxe'),
  building: text('building').notNull().default('Aile Principale'),
  floor: integer('floor').notNull().default(1),
  capacityAdults: integer('capacity_adults').notNull().default(2),
  capacityChildren: integer('capacity_children').notNull().default(1),
  bedsCount: integer('beds_count').notNull().default(1),
  areaSqm: integer('area_sqm').notNull().default(38),
  priceNightUsd: numeric('price_night_usd', { precision: 10, scale: 2 }).notNull(),
  priceWeekUsd: numeric('price_week_usd', { precision: 10, scale: 2 }).notNull(),
  priceMonthUsd: numeric('price_month_usd', { precision: 10, scale: 2 }).notNull(),
  amenities: jsonb('amenities').$type<string[]>().notNull().default([]),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  galleryUrls: jsonb('gallery_urls').$type<string[]>().notNull().default([]),
  status: text('status').notNull().default('disponible'), // disponible | occupe | reserve | en_nettoyage | en_maintenance | indisponible
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

// 5. Clients (CRM)
export const clients = pgTable('clients', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  gender: text('gender').default('Non spécifié'),
  phone: text('phone').notNull(),
  whatsapp: text('whatsapp'),
  email: text('email').notNull(),
  address: text('address'),
  nationality: text('nationality'),
  idDocumentType: text('id_document_type').default('Passeport'),
  idDocumentNumber: text('id_document_number'),
  classification: text('classification').notNull().default('standard'), // standard | fidele | vip
  preferences: text('preferences'),
  complaints: text('complaints'),
  notes: text('notes'),
  staysCount: integer('stays_count').notNull().default(0),
  totalSpentUsd: numeric('total_spent_usd', { precision: 12, scale: 2 }).notNull().default('0.00'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 6. Réservations
export const reservations = pgTable('reservations', {
  id: serial('id').primaryKey(),
  reference: text('reference').notNull().unique(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  unitId: integer('unit_id')
    .references(() => units.id)
    .notNull(),
  clientId: integer('client_id').references(() => clients.id),
  guestName: text('guest_name').notNull(),
  guestEmail: text('guest_email').notNull(),
  guestPhone: text('guest_phone').notNull(),
  bookingType: text('booking_type').notNull().default('individuelle'), // individuelle | groupe
  source: text('source').notNull().default('site_web'), // site_web | directe | telephone
  checkInDate: text('check_in_date').notNull(), // YYYY-MM-DD
  checkOutDate: text('check_out_date').notNull(), // YYYY-MM-DD
  nights: integer('nights').notNull().default(1),
  adults: integer('adults').notNull().default(1),
  children: integer('children').notNull().default(0),
  extraServices: jsonb('extra_services')
    .$type<Array<{ name: string; priceUsd: number; qty: number }>>()
    .notNull()
    .default([]),
  nightlyRateUsd: numeric('nightly_rate_usd', { precision: 10, scale: 2 }).notNull(),
  subtotalUsd: numeric('subtotal_usd', { precision: 12, scale: 2 }).notNull(),
  discountUsd: numeric('discount_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  taxUsd: numeric('tax_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  totalUsd: numeric('total_usd', { precision: 12, scale: 2 }).notNull(),
  paidUsd: numeric('paid_usd', { precision: 12, scale: 2 }).notNull().default('0.00'),
  status: text('status').notNull().default('en_attente'), // en_attente | confirmee | check_in | check_out | annulee
  notes: text('notes'),
  createdByUid: text('created_by_uid'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 7. Facturation, Caisses & Paiements
export const cashRegisters = pgTable('cash_registers', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  openedByName: text('opened_by_name').notNull(),
  closedByName: text('closed_by_name'),
  openingBalanceUsd: numeric('opening_balance_usd', { precision: 12, scale: 2 }).notNull().default('0.00'),
  openingBalanceCdf: numeric('opening_balance_cdf', { precision: 14, scale: 2 }).notNull().default('0.00'),
  closingBalanceUsd: numeric('closing_balance_usd', { precision: 12, scale: 2 }),
  closingBalanceCdf: numeric('closing_balance_cdf', { precision: 14, scale: 2 }),
  status: text('status').notNull().default('ouverte'), // ouverte | fermee
  notes: text('notes'),
  openedAt: timestamp('opened_at').defaultNow(),
  closedAt: timestamp('closed_at'),
});

export const invoices = pgTable('invoices', {
  id: serial('id').primaryKey(),
  invoiceNumber: text('invoice_number').notNull().unique(),
  reservationId: integer('reservation_id').references(() => reservations.id),
  clientId: integer('client_id').references(() => clients.id),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  clientName: text('client_name').notNull(),
  subtotalUsd: numeric('subtotal_usd', { precision: 12, scale: 2 }).notNull(),
  discountUsd: numeric('discount_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  taxUsd: numeric('tax_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  totalUsd: numeric('total_usd', { precision: 12, scale: 2 }).notNull(),
  paidUsd: numeric('paid_usd', { precision: 12, scale: 2 }).notNull().default('0.00'),
  currency: text('currency').notNull().default('USD'),
  exchangeRate: numeric('exchange_rate', { precision: 12, scale: 2 }).notNull().default('2850.00'),
  status: text('status').notNull().default('partielle'), // brouillon | partielle | payee | annulee | remboursee
  motif: text('motif').notNull().default('Location hébergement / Séjour'),
  staysCount: integer('stays_count').notNull().default(1),
  notes: text('notes').default(''),
  items: jsonb('items')
    .$type<Array<{ label: string; qty: number; unitPriceUsd: number; totalUsd: number }>>()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at').defaultNow(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  transactionRef: text('transaction_ref').notNull().unique(),
  invoiceId: integer('invoice_id').references(() => invoices.id),
  reservationId: integer('reservation_id').references(() => reservations.id),
  clientId: integer('client_id').references(() => clients.id),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  cashRegisterId: integer('cash_register_id').references(() => cashRegisters.id),
  clientName: text('client_name').notNull(),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  currency: text('currency').notNull().default('USD'), // USD | CDF
  amountUsdEquivalent: numeric('amount_usd_equivalent', { precision: 12, scale: 2 }).notNull(),
  exchangeRate: numeric('exchange_rate', { precision: 12, scale: 2 }).notNull().default('2850.00'),
  method: text('method').notNull().default('carte_bancaire'), // especes | mobile_money | virement | carte_bancaire
  operationType: text('operation_type').notNull().default('paiement'), // paiement | avance | remboursement | sortie_caisse
  status: text('status').notNull().default('valide'), // valide | en_attente | annule
  recordedBy: text('recorded_by').notNull(),
  notes: text('notes'),
  paidAt: timestamp('paid_at').defaultNow(),
});

// 8. Ménage & Entretien (Housekeeping)
export const housekeepingTasks = pgTable('housekeeping_tasks', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  unitId: integer('unit_id')
    .references(() => units.id)
    .notNull(),
  assignedTo: text('assigned_to').notNull(),
  taskType: text('task_type').notNull().default('nettoyage_quotidien'), // nettoyage_depart | nettoyage_quotidien | controle_qualite
  scheduledDate: text('scheduled_date').notNull(),
  status: text('status').notNull().default('a_nettoyer'), // a_nettoyer | en_cours | nettoyee | a_controler | validee
  lostAndFound: text('lost_and_found'),
  suppliesUsed: text('supplies_used'),
  notes: text('notes'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 9. Maintenance & Pannes
export const maintenanceTickets = pgTable('maintenance_tickets', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  unitId: integer('unit_id').references(() => units.id),
  title: text('title').notNull(),
  description: text('description').notNull(),
  equipment: text('equipment').notNull(),
  priority: text('priority').notNull().default('moyenne'), // basse | moyenne | haute | urgente
  ticketType: text('ticket_type').notNull().default('corrective'), // corrective | preventive
  assignedTo: text('assigned_to').notNull(),
  estimatedCostUsd: numeric('estimated_cost_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  actualCostUsd: numeric('actual_cost_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  blockUnit: boolean('block_unit').notNull().default(false),
  status: text('status').notNull().default('signalee'), // signalee | en_attente | en_cours | resolue | annulee
  reportedAt: timestamp('reported_at').defaultNow(),
  resolvedAt: timestamp('resolved_at'),
});

// 10. Restaurant & Services
export const restaurantItems = pgTable('restaurant_items', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('plat'), // entree | plat | dessert | boisson | room_service | service
  priceUsd: numeric('price_usd', { precision: 10, scale: 2 }).notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  isAvailable: boolean('is_available').notNull().default(true),
  isPublished: boolean('is_published').notNull().default(true),
});

export const restaurantTables = pgTable('restaurant_tables', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  tableNumber: text('table_number').notNull(),
  seats: integer('seats').notNull().default(4),
  zone: text('zone').notNull().default('Salle Principale'),
  status: text('status').notNull().default('libre'), // libre | occupee | reservee
});

export const restaurantOrders = pgTable('restaurant_orders', {
  id: serial('id').primaryKey(),
  orderRef: text('order_ref').notNull().unique(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  tableId: integer('table_id').references(() => restaurantTables.id),
  reservationId: integer('reservation_id').references(() => reservations.id),
  serverName: text('server_name').notNull(),
  orderType: text('order_type').notNull().default('sur_place'), // sur_place | room_service | a_emporter
  items: jsonb('items')
    .$type<Array<{ itemId: number; name: string; qty: number; priceUsd: number }>>()
    .notNull()
    .default([]),
  totalUsd: numeric('total_usd', { precision: 10, scale: 2 }).notNull(),
  status: text('status').notNull().default('en_cuisine'), // en_cuisine | pret | servi | facture
  chargeToRoom: boolean('charge_to_room').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

// 11. Stocks & Achats
export const stockItems = pgTable('stock_items', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  sku: text('sku').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  unitOfMeasure: text('unit_of_measure').notNull().default('Unité'),
  quantity: integer('quantity').notNull().default(0),
  minThreshold: integer('min_threshold').notNull().default(10),
  unitCostUsd: numeric('unit_cost_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  supplierName: text('supplier_name').notNull(),
  depot: text('depot').notNull().default('Dépôt Central'),
  expiryDate: text('expiry_date'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const stockMovements = pgTable('stock_movements', {
  id: serial('id').primaryKey(),
  stockItemId: integer('stock_item_id')
    .references(() => stockItems.id)
    .notNull(),
  movementType: text('movement_type').notNull(), // entree | sortie | transfert | perte
  quantity: integer('quantity').notNull(),
  reference: text('reference'),
  notes: text('notes'),
  performedBy: text('performed_by').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const purchaseOrders = pgTable('purchase_orders', {
  id: serial('id').primaryKey(),
  poNumber: text('po_number').notNull().unique(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  supplierName: text('supplier_name').notNull(),
  items: jsonb('items')
    .$type<Array<{ name: string; qty: number; unitCostUsd: number }>>()
    .notNull()
    .default([]),
  totalUsd: numeric('total_usd', { precision: 12, scale: 2 }).notNull(),
  status: text('status').notNull().default('demande'), // demande | approuve | commande | recu
  createdAt: timestamp('created_at').defaultNow(),
});

// 12. Ressources Humaines
export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  propertyId: integer('property_id')
    .references(() => properties.id)
    .notNull(),
  fullName: text('full_name').notNull(),
  roleTitle: text('role_title').notNull(),
  department: text('department').notNull(),
  contractType: text('contract_type').notNull().default('CDI'),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  baseSalaryUsd: numeric('base_salary_usd', { precision: 10, scale: 2 }).notNull(),
  bonusUsd: numeric('bonus_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  advanceUsd: numeric('advance_usd', { precision: 10, scale: 2 }).notNull().default('0.00'),
  schedule: text('schedule').notNull().default('08h00 - 17h00'),
  status: text('status').notNull().default('actif'), // actif | conge | suspendu
  hiredAt: text('hired_at').notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id')
    .references(() => employees.id)
    .notNull(),
  workDate: text('work_date').notNull(),
  status: text('status').notNull().default('present'), // present | absent | conge | retard
  shift: text('shift').notNull().default('Matin'),
  notes: text('notes'),
});

// 13. Promotions, Publications, Témoignages, Notifications, Audit, Sauvegardes Chiffrées
export const promotions = pgTable('promotions', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  code: text('code').notNull(),
  discountPct: integer('discount_pct').notNull(),
  description: text('description').notNull(),
  validFrom: text('valid_from').notNull(),
  validTo: text('valid_to').notNull(),
  propertyId: integer('property_id').references(() => properties.id),
  isActive: boolean('is_active').notNull().default(true),
});

export const publications = pgTable('publications', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull().default('hotel'), // hotel | chambre | appartement | restaurant | video | service
  mediaType: text('media_type').notNull().default('image'), // image | video
  mediaUrl: text('media_url').notNull(),
  description: text('description').notNull(),
  displayedPriceUsd: numeric('displayed_price_usd', { precision: 10, scale: 2 }),
  isFeatured: boolean('is_featured').notNull().default(false),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  guestName: text('guest_name').notNull(),
  guestRole: text('guest_role').notNull(),
  propertyId: integer('property_id').references(() => properties.id),
  rating: integer('rating').notNull().default(5),
  comment: text('comment').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  severity: text('severity').notNull().default('info'), // info | warning | urgent
  isRead: boolean('is_read').notNull().default(false),
  targetRole: text('target_role').notNull().default('all'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id'),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const encryptedBackups = pgTable('encrypted_backups', {
  id: serial('id').primaryKey(),
  backupRef: text('backup_ref').notNull().unique(),
  createdBy: text('created_by').notNull(),
  algorithm: text('algorithm').notNull().default('AES-256-GCM'),
  checksumSha256: text('checksum_sha256').notNull(),
  recordCount: integer('record_count').notNull().default(0),
  encryptedPayload: text('encrypted_payload').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// 14. Médias téléversés (Photos & Vidéos du site public et du catalogue)
export const mediaAssets = pgTable('media_assets', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  mediaType: text('media_type').notNull().default('image'), // image | video
  sizeBytes: integer('size_bytes').notNull().default(0),
  dataBase64: text('data_base64').notNull(),
  uploadedBy: text('uploaded_by').notNull().default('admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 15. Options personnalisées saisies par les utilisateurs pour les listes déroulantes
export const customFieldOptions = pgTable('custom_field_options', {
  id: serial('id').primaryKey(),
  fieldKey: text('field_key').notNull(),
  label: text('label').notNull(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Relations Drizzle
export const propertiesRelations = relations(properties, ({ many }) => ({
  units: many(units),
  reservations: many(reservations),
  employees: many(employees),
  stockItems: many(stockItems),
}));

export const unitsRelations = relations(units, ({ one, many }) => ({
  property: one(properties, {
    fields: [units.propertyId],
    references: [properties.id],
  }),
  reservations: many(reservations),
}));

export const reservationsRelations = relations(reservations, ({ one }) => ({
  property: one(properties, {
    fields: [reservations.propertyId],
    references: [properties.id],
  }),
  unit: one(units, {
    fields: [reservations.unitId],
    references: [units.id],
  }),
  client: one(clients, {
    fields: [reservations.clientId],
    references: [clients.id],
  }),
}));
