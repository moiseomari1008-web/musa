import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  attendanceRecords,
  cashRegisters,
  clients,
  employees,
  exchangeRateHistory,
  housekeepingTasks,
  invoices,
  maintenanceTickets,
  notifications,
  payments,
  promotions,
  properties,
  publications,
  purchaseOrders,
  reservations,
  restaurantItems,
  restaurantOrders,
  restaurantTables,
  reviews,
  siteSettings,
  stockItems,
  units,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeedIfNeeded().catch((err) => {
    seedPromise = null;
    throw err;
  });
  return seedPromise;
}

async function runSeedIfNeeded(): Promise<void> {
  const existingSettings = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(siteSettings);

  if ((existingSettings[0]?.count ?? 0) === 0) {
    await db.insert(siteSettings).values({
      companyName: 'MUSA APPARTE',
      slogan: "L'art de séjourner entre hôtellerie d'exception et résidences privées",
      description:
        'Collection internationale d’hôtels, suites présidentielles et appartements meublés avec conciergerie 24/7 et gastronomie raffinée.',
      logoUrl: '/src/assets/images/musa_apparte_logo_1795730793467.jpg',
      heroImageUrl: '/src/assets/images/hero_musa_residence_1795730795673.jpg',
      whatsappNumber: '243812345678',
      contactEmail: 'conciergerie@musa-apparte.com',
      contactPhone: '+243 812 345 678',
      address: '14 Avenue des Ambassadeurs, Gombe, Kinshasa',
      exchangeRateCdf: '2850.00',
      taxRatePct: '16.00',
    });

    await db.insert(exchangeRateHistory).values({
      currencyFrom: 'USD',
      currencyTo: 'CDF',
      rate: '2850.00',
      updatedBy: 'Système Initial',
    });
  }

  const existingProps = await db.select({ count: sql<number>`count(*)::int` }).from(properties);
  if ((existingProps[0]?.count ?? 0) > 0) {
    return;
  }

  const insertedProps = await db
    .insert(properties)
    .values([
      {
        name: 'MUSA APPARTE Palace Gombe',
        type: 'hotel',
        city: 'Kinshasa',
        address: '14 Avenue des Ambassadeurs, Gombe',
        phone: '+243 812 345 678',
        email: 'gombe@musa-apparte.com',
        description:
          'Établissement 5 étoiles abritant suites panoramiques, spa privé, salle de conférence diplomatique et table gastronomique.',
        imageUrl: '/src/assets/images/hero_musa_residence_1795730795673.jpg',
        stars: 5,
        buildingsCount: 2,
        floorsCount: 8,
      },
      {
        name: 'MUSA APPARTE Résidences Fleuve',
        type: 'residence',
        city: 'Kinshasa',
        address: '88 Boulevard du Fleuve, Ngaliema',
        phone: '+243 812 900 112',
        email: 'fleuve@musa-apparte.com',
        description:
          'Appartements meublés de standing et penthouses dédiés aux séjours exécutifs, missions diplomatiques et familles.',
        imageUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
        stars: 5,
        buildingsCount: 3,
        floorsCount: 6,
      },
      {
        name: 'MUSA APPARTE Suites Ma Campagne',
        type: 'appartement_immeuble',
        city: 'Lubumbashi',
        address: '22 Avenue Kasavubu, Golf',
        phone: '+243 814 550 320',
        email: 'lubumbashi@musa-apparte.com',
        description:
          'Résidence hôtelière contemporaine offrant studios exécutifs, suites familiales et services de conciergerie intégrés.',
        imageUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
        stars: 4,
        buildingsCount: 1,
        floorsCount: 5,
      },
    ])
    .returning();

  const [palace, fleuve, maCampagne] = insertedProps;

  const insertedUnits = await db
    .insert(units)
    .values([
      {
        propertyId: palace.id,
        code: 'CH-101',
        name: 'Suite Royale Ambassadeur',
        unitKind: 'suite',
        category: 'Suite Présidentielle',
        building: 'Aile Souveraine',
        floor: 6,
        capacityAdults: 2,
        capacityChildren: 2,
        bedsCount: 1,
        areaSqm: 78,
        priceNightUsd: '320.00',
        priceWeekUsd: '1980.00',
        priceMonthUsd: '7200.00',
        amenities: ['Wi-Fi Fibre 1Gbps', 'Terrasse Panoramique', 'Room Service 24/7', 'Baignoire Îlot', 'Coffre Biométrique', 'Climatisation Silencieuse'],
        description:
          'Suite d’angle baignée de lumière avec boiseries en noyer, salon de réception privé et vue dégagée sur la ville.',
        imageUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
        galleryUrls: [
          '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
          '/src/assets/images/hero_musa_residence_1795730795673.jpg',
        ],
        status: 'disponible',
        isPublished: true,
      },
      {
        propertyId: palace.id,
        code: 'CH-102',
        name: 'Chambre Exécutive Horizon',
        unitKind: 'chambre',
        category: 'Deluxe',
        building: 'Aile Souveraine',
        floor: 4,
        capacityAdults: 2,
        capacityChildren: 1,
        bedsCount: 1,
        areaSqm: 42,
        priceNightUsd: '185.00',
        priceWeekUsd: '1180.00',
        priceMonthUsd: '4400.00',
        amenities: ['Wi-Fi Fibre', 'Bureau Exécutif', 'Machine Espresso', 'Douche Pluie', 'Smart TV 55"'],
        description:
          'Chambre raffinée conçue pour les voyageurs d’affaires exigeants, alliant literie sur mesure et isolation acoustique.',
        imageUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
        galleryUrls: ['/src/assets/images/suite_royale_hotel_1795730795998.jpg'],
        status: 'occupe',
        isPublished: true,
      },
      {
        propertyId: fleuve.id,
        code: 'APT-201',
        name: 'Penthouse Travertin & Terrasse',
        unitKind: 'penthouse',
        category: 'Penthouse 3 Chambres',
        building: 'Tour Fleuve',
        floor: 6,
        capacityAdults: 6,
        capacityChildren: 2,
        bedsCount: 3,
        areaSqm: 185,
        priceNightUsd: '460.00',
        priceWeekUsd: '2850.00',
        priceMonthUsd: '9800.00',
        amenities: ['Cuisine Équipée Gaggenau', 'Terrasse Privée 45m²', 'Salle à Manger 8 Couverts', 'Buanderie Privée', 'Parking Souterrain', 'Concierge Dédié'],
        description:
          'Appartement penthouse d’exception avec îlot en marbre travertin, grand salon lumineux et terrasse panoramique au coucher du soleil.',
        imageUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
        galleryUrls: [
          '/src/assets/images/appartement_penthouse_1795730795652.jpg',
          '/src/assets/images/hero_musa_residence_1795730795673.jpg',
        ],
        status: 'disponible',
        isPublished: true,
      },
      {
        propertyId: fleuve.id,
        code: 'APT-202',
        name: 'Appartement Meublé Signature 2 Chambres',
        unitKind: 'appartement',
        category: 'Appartement 2 Chambres',
        building: 'Tour Jardin',
        floor: 3,
        capacityAdults: 4,
        capacityChildren: 2,
        bedsCount: 2,
        areaSqm: 112,
        priceNightUsd: '250.00',
        priceWeekUsd: '1580.00',
        priceMonthUsd: '5600.00',
        amenities: ['Cuisine Ouverte', 'Salon Double', 'Ménage 3x/semaine', 'Fibre Optique', 'Sécurité 24/7', 'Accès Piscine'],
        description:
          'Appartement meublé contemporain idéal pour les séjours de moyenne et longue durée avec prestations hôtelières complètes.',
        imageUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
        galleryUrls: ['/src/assets/images/appartement_penthouse_1795730795652.jpg'],
        status: 'reserve',
        isPublished: true,
      },
      {
        propertyId: maCampagne.id,
        code: 'APT-301',
        name: 'Studio Exécutif Katanga',
        unitKind: 'appartement',
        category: 'Studio Meublé',
        building: 'Résidence Golf',
        floor: 2,
        capacityAdults: 2,
        capacityChildren: 1,
        bedsCount: 1,
        areaSqm: 54,
        priceNightUsd: '145.00',
        priceWeekUsd: '920.00',
        priceMonthUsd: '3200.00',
        amenities: ['Kitchenette Équipée', 'Espace Travail', 'Balcon Privé', 'Navette Aéroport', 'Générateur & Solaire 24/7'],
        description:
          'Studio meublé chaleureux avec finitions en chêne, kitchenette complète et accès direct aux jardins de la résidence.',
        imageUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
        galleryUrls: ['/src/assets/images/suite_royale_hotel_1795730795998.jpg'],
        status: 'en_nettoyage',
        isPublished: true,
      },
    ])
    .returning();

  const insertedClients = await db
    .insert(clients)
    .values([
      {
        fullName: 'Jean-Luc Kabongo',
        gender: 'Masculin',
        phone: '+243 815 220 901',
        whatsapp: '243815220901',
        email: 'jl.kabongo@horizon-capital.cd',
        address: 'Avenue Kalemie 18, Gombe',
        nationality: 'Congolaise (RDC)',
        idDocumentType: 'Passeport',
        idDocumentNumber: 'CD-8841209',
        classification: 'vip',
        preferences: 'Étage élevé, oreillers hypoallergéniques, arrivée matinale.',
        staysCount: 6,
        totalSpentUsd: '5840.00',
      },
      {
        fullName: 'Claire Vermeulen',
        gender: 'Féminin',
        phone: '+32 478 112 340',
        whatsapp: '32478112340',
        email: 'c.vermeulen@diplomatie-eu.org',
        address: 'Rue de la Loi 44, Bruxelles',
        nationality: 'Belge',
        idDocumentType: 'Passeport Diplomatique',
        idDocumentNumber: 'BE-DP44912',
        classification: 'fidele',
        preferences: 'Appartement calme côté jardin, transfert aéroport privé.',
        staysCount: 3,
        totalSpentUsd: '3420.00',
      },
      {
        fullName: 'Patrick Tshisekedi M.',
        gender: 'Masculin',
        phone: '+243 899 451 200',
        whatsapp: '243899451200',
        email: 'patrick.tm@mining-group.com',
        address: 'Quartier Golf, Lubumbashi',
        nationality: 'Congolaise (RDC)',
        idDocumentType: 'Carte d’Identité',
        idDocumentNumber: 'RDC-990213',
        classification: 'standard',
        preferences: 'Facturation entreprise mensuelle.',
        staysCount: 1,
        totalSpentUsd: '920.00',
      },
    ])
    .returning();

  const today = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const addDays = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return fmt(d);
  };

  const insertedRes = await db
    .insert(reservations)
    .values([
      {
        reference: 'RES-MUSA-2026-0101',
        propertyId: palace.id,
        unitId: insertedUnits[1].id,
        clientId: insertedClients[0].id,
        guestName: insertedClients[0].fullName,
        guestEmail: insertedClients[0].email,
        guestPhone: insertedClients[0].phone,
        bookingType: 'individuelle',
        source: 'directe',
        checkInDate: addDays(-2),
        checkOutDate: addDays(3),
        nights: 5,
        adults: 1,
        children: 0,
        extraServices: [{ name: 'Transfert VIP Aéroport', priceUsd: 65, qty: 1 }],
        nightlyRateUsd: '185.00',
        subtotalUsd: '990.00',
        discountUsd: '0.00',
        taxUsd: '158.40',
        totalUsd: '1148.40',
        paidUsd: '1148.40',
        status: 'check_in',
        notes: 'Client VIP installé — accès salon exécutif activé.',
      },
      {
        reference: 'RES-MUSA-2026-0102',
        propertyId: fleuve.id,
        unitId: insertedUnits[3].id,
        clientId: insertedClients[1].id,
        guestName: insertedClients[1].fullName,
        guestEmail: insertedClients[1].email,
        guestPhone: insertedClients[1].phone,
        bookingType: 'individuelle',
        source: 'site_web',
        checkInDate: fmt(today),
        checkOutDate: addDays(7),
        nights: 7,
        adults: 2,
        children: 0,
        extraServices: [{ name: 'Petit-déjeuner Gourmet', priceUsd: 25, qty: 7 }],
        nightlyRateUsd: '250.00',
        subtotalUsd: '1925.00',
        discountUsd: '175.00',
        taxUsd: '280.00',
        totalUsd: '2030.00',
        paidUsd: '1000.00',
        status: 'confirmee',
        notes: 'Arrivée prévue aujourd’hui à 16h30.',
      },
      {
        reference: 'RES-MUSA-2026-0103',
        propertyId: palace.id,
        unitId: insertedUnits[0].id,
        clientId: insertedClients[2].id,
        guestName: insertedClients[2].fullName,
        guestEmail: insertedClients[2].email,
        guestPhone: insertedClients[2].phone,
        bookingType: 'groupe',
        source: 'site_web',
        checkInDate: addDays(4),
        checkOutDate: addDays(8),
        nights: 4,
        adults: 2,
        children: 1,
        extraServices: [],
        nightlyRateUsd: '320.00',
        subtotalUsd: '1280.00',
        discountUsd: '0.00',
        taxUsd: '204.80',
        totalUsd: '1484.80',
        paidUsd: '0.00',
        status: 'en_attente',
        notes: 'En attente de confirmation d’acompte.',
      },
    ])
    .returning();

  const [openRegister] = await db
    .insert(cashRegisters)
    .values({
      propertyId: palace.id,
      openedByName: 'Caisse Centrale Gombe',
      openingBalanceUsd: '1500.00',
      openingBalanceCdf: '2850000.00',
      status: 'ouverte',
      notes: 'Caisse principale ouverte pour la journée d’exploitation.',
    })
    .returning();

  const [inv1, inv2] = await db
    .insert(invoices)
    .values([
      {
        invoiceNumber: 'FAC-MUSA-2026-0041',
        reservationId: insertedRes[0].id,
        clientId: insertedClients[0].id,
        propertyId: palace.id,
        clientName: insertedClients[0].fullName,
        subtotalUsd: '990.00',
        discountUsd: '0.00',
        taxUsd: '158.40',
        totalUsd: '1148.40',
        paidUsd: '1148.40',
        currency: 'USD',
        exchangeRate: '2850.00',
        status: 'payee',
        items: [
          { label: 'Chambre Exécutive Horizon (5 nuits)', qty: 5, unitPriceUsd: 185, totalUsd: 925 },
          { label: 'Transfert VIP Aéroport', qty: 1, unitPriceUsd: 65, totalUsd: 65 },
        ],
      },
      {
        invoiceNumber: 'FAC-MUSA-2026-0042',
        reservationId: insertedRes[1].id,
        clientId: insertedClients[1].id,
        propertyId: fleuve.id,
        clientName: insertedClients[1].fullName,
        subtotalUsd: '1925.00',
        discountUsd: '175.00',
        taxUsd: '280.00',
        totalUsd: '2030.00',
        paidUsd: '1000.00',
        currency: 'USD',
        exchangeRate: '2850.00',
        status: 'partielle',
        items: [
          { label: 'Appartement Signature 2 Chambres (7 nuits)', qty: 7, unitPriceUsd: 250, totalUsd: 1750 },
          { label: 'Petit-déjeuner Gourmet', qty: 7, unitPriceUsd: 25, totalUsd: 175 },
        ],
      },
    ])
    .returning();

  await db.insert(payments).values([
    {
      transactionRef: 'TRX-2026-8841',
      invoiceId: inv1.id,
      reservationId: insertedRes[0].id,
      clientId: insertedClients[0].id,
      propertyId: palace.id,
      cashRegisterId: openRegister.id,
      clientName: insertedClients[0].fullName,
      amount: '1148.40',
      currency: 'USD',
      amountUsdEquivalent: '1148.40',
      exchangeRate: '2850.00',
      method: 'carte_bancaire',
      operationType: 'paiement',
      status: 'valide',
      recordedBy: 'Direction Caisse',
      notes: 'Règlement complet Visa Corporate.',
    },
    {
      transactionRef: 'TRX-2026-8842',
      invoiceId: inv2.id,
      reservationId: insertedRes[1].id,
      clientId: insertedClients[1].id,
      propertyId: fleuve.id,
      cashRegisterId: openRegister.id,
      clientName: insertedClients[1].fullName,
      amount: '2850000.00',
      currency: 'CDF',
      amountUsdEquivalent: '1000.00',
      exchangeRate: '2850.00',
      method: 'mobile_money',
      operationType: 'avance',
      status: 'valide',
      recordedBy: 'Réception Fleuve',
      notes: 'Acompte encaissé en Francs Congolais via Mobile Money.',
    },
  ]);

  await db.insert(housekeepingTasks).values([
    {
      propertyId: maCampagne.id,
      unitId: insertedUnits[4].id,
      assignedTo: 'Chantal Mbuyi',
      taskType: 'nettoyage_depart',
      scheduledDate: fmt(today),
      status: 'en_cours',
      suppliesUsed: 'Kit linge satin, diffuseur cèdre, désinfectant certifié',
      notes: 'Préparation complète avant contrôle qualité.',
    },
    {
      propertyId: palace.id,
      unitId: insertedUnits[0].id,
      assignedTo: 'Grace Ilunga',
      taskType: 'controle_qualite',
      scheduledDate: fmt(today),
      status: 'validee',
      notes: 'Suite prête pour arrivée VIP.',
    },
  ]);

  await db.insert(maintenanceTickets).values([
    {
      propertyId: fleuve.id,
      unitId: insertedUnits[2].id,
      title: 'Révision climatisation terrasse',
      description: 'Entretien préventif des filtres et vérification pression gaz sur l’unité centrale.',
      equipment: 'Système CVC Daikin VRV',
      priority: 'moyenne',
      ticketType: 'preventive',
      assignedTo: 'Équipe Technique Fleuve',
      estimatedCostUsd: '120.00',
      actualCostUsd: '0.00',
      blockUnit: false,
      status: 'en_cours',
    },
  ]);

  const insertedMenu = await db
    .insert(restaurantItems)
    .values([
      {
        propertyId: palace.id,
        name: 'Filet de Capitaine Grillé aux Agrumes',
        category: 'plat',
        priceUsd: '34.00',
        description: 'Poisson du fleuve rôti sur peau, purée de patate douce fumée et beurre blanc citronné.',
        imageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
        isAvailable: true,
        isPublished: true,
      },
      {
        propertyId: palace.id,
        name: 'Tournedos Rossini MUSA',
        category: 'plat',
        priceUsd: '46.00',
        description: 'Filet de bœuf maturé, escalope de foie gras poêlée et réduction de porto millésimé.',
        imageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
        isAvailable: true,
        isPublished: true,
      },
      {
        propertyId: palace.id,
        name: 'Champagne Brut Réserve & Canapés',
        category: 'boisson',
        priceUsd: '95.00',
        description: 'Bouteille servie fraîche en salle ou en suite avec sélection de mises en bouche.',
        imageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
        isAvailable: true,
        isPublished: true,
      },
      {
        propertyId: palace.id,
        name: 'Petit-Déjeuner Exécutif en Suite',
        category: 'room_service',
        priceUsd: '25.00',
        description: 'Viennoiseries artisanales, fruits tropicaux frais, œufs Bénédicte et café grand cru.',
        imageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
        isAvailable: true,
        isPublished: true,
      },
    ])
    .returning();

  const insertedTables = await db
    .insert(restaurantTables)
    .values([
      { propertyId: palace.id, tableNumber: 'T-01', seats: 2, zone: 'Terrasse Piscine', status: 'occupee' },
      { propertyId: palace.id, tableNumber: 'T-02', seats: 4, zone: 'Salle Principale', status: 'libre' },
      { propertyId: palace.id, tableNumber: 'T-03', seats: 6, zone: 'Salon Privé Ambassadeur', status: 'reservee' },
    ])
    .returning();

  await db.insert(restaurantOrders).values([
    {
      orderRef: 'CMD-REST-2026-019',
      propertyId: palace.id,
      tableId: insertedTables[0].id,
      reservationId: insertedRes[0].id,
      serverName: 'Samuel Nzuzi',
      orderType: 'room_service',
      items: [
        {
          itemId: insertedMenu[0].id,
          name: insertedMenu[0].name,
          qty: 2,
          priceUsd: 34,
        },
      ],
      totalUsd: '68.00',
      status: 'servi',
      chargeToRoom: true,
    },
  ]);

  await db.insert(stockItems).values([
    {
      propertyId: palace.id,
      sku: 'STK-LNG-001',
      name: 'Parures de lit Satin 400 fils King',
      category: 'Lingerie Hôtelière',
      unitOfMeasure: 'Ensemble',
      quantity: 48,
      minThreshold: 20,
      unitCostUsd: '85.00',
      supplierName: 'Maison Textile Europe',
      depot: 'Dépôt Central Gombe',
    },
    {
      propertyId: palace.id,
      sku: 'STK-COS-004',
      name: 'Coffrets Accueil Nuit & Spa',
      category: 'Produits d’Accueil',
      unitOfMeasure: 'Boîte',
      quantity: 8,
      minThreshold: 15,
      unitCostUsd: '14.50',
      supplierName: 'Botanica Luxury Care',
      depot: 'Dépôt Central Gombe',
    },
    {
      propertyId: fleuve.id,
      sku: 'STK-CAVE-012',
      name: 'Champagne Brut Réserve 75cl',
      category: 'Boissons & Cave',
      unitOfMeasure: 'Bouteille',
      quantity: 24,
      minThreshold: 10,
      unitCostUsd: '42.00',
      supplierName: 'Grands Crus Import',
      depot: 'Cave Palace',
    },
  ]);

  await db.insert(purchaseOrders).values([
    {
      poNumber: 'BC-2026-0014',
      propertyId: palace.id,
      supplierName: 'Botanica Luxury Care',
      items: [{ name: 'Coffrets Accueil Nuit & Spa', qty: 50, unitCostUsd: 14.5 }],
      totalUsd: '725.00',
      status: 'approuve',
    },
  ]);

  const insertedEmployees = await db
    .insert(employees)
    .values([
      {
        propertyId: palace.id,
        fullName: 'Nadège Mukendi',
        roleTitle: 'Cheffe de Réception',
        department: 'Hébergement',
        contractType: 'CDI',
        phone: '+243 811 200 301',
        email: 'n.mukendi@musa-apparte.com',
        baseSalaryUsd: '1450.00',
        bonusUsd: '150.00',
        advanceUsd: '0.00',
        schedule: '07h00 - 16h00',
        status: 'actif',
        hiredAt: '2024-03-15',
      },
      {
        propertyId: fleuve.id,
        fullName: 'Olivier Kalala',
        roleTitle: 'Chef Exécutif Restauration',
        department: 'Restauration',
        contractType: 'CDI',
        phone: '+243 811 200 412',
        email: 'o.kalala@musa-apparte.com',
        baseSalaryUsd: '1850.00',
        bonusUsd: '250.00',
        advanceUsd: '100.00',
        schedule: '10h00 - 22h00',
        status: 'actif',
        hiredAt: '2023-11-01',
      },
      {
        propertyId: maCampagne.id,
        fullName: 'Chantal Mbuyi',
        roleTitle: 'Gouvernante Générale',
        department: 'Ménage & Entretien',
        contractType: 'CDI',
        phone: '+243 811 200 519',
        email: 'c.mbuyi@musa-apparte.com',
        baseSalaryUsd: '950.00',
        bonusUsd: '80.00',
        advanceUsd: '0.00',
        schedule: '07h30 - 16h30',
        status: 'actif',
        hiredAt: '2024-06-10',
      },
    ])
    .returning();

  await db.insert(attendanceRecords).values([
    {
      employeeId: insertedEmployees[0].id,
      workDate: fmt(today),
      status: 'present',
      shift: 'Matin',
      notes: 'Prise de poste ponctuelle',
    },
    {
      employeeId: insertedEmployees[1].id,
      workDate: fmt(today),
      status: 'present',
      shift: 'Soir',
      notes: 'Service gastronomique du soir',
    },
  ]);

  await db.insert(promotions).values([
    {
      title: 'Privilège Long Séjour Affaires',
      code: 'MUSA15',
      discountPct: 15,
      description: 'Bénéficiez de 15% de remise immédiate sur tout séjour de 7 nuits et plus en appartement meublé.',
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
      propertyId: fleuve.id,
      isActive: true,
    },
    {
      title: 'Escapade Week-end Palace & Dîner',
      code: 'PALACE10',
      discountPct: 10,
      description: '10% de réduction sur les suites avec petit-déjeuner gastronomique offert pour deux personnes.',
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
      propertyId: palace.id,
      isActive: true,
    },
  ]);

  await db.insert(publications).values([
    {
      title: 'Architecture & Bassin Miroir — Palace Gombe',
      category: 'hotel',
      mediaType: 'image',
      mediaUrl: '/src/assets/images/hero_musa_residence_1795730795673.jpg',
      description: 'Façade contemporaine en travertin illuminée au crépuscule avec jardin tropical et bassin miroir.',
      displayedPriceUsd: '185.00',
      isFeatured: true,
      isPublished: true,
    },
    {
      title: 'Penthouse Vue Panoramique — Résidences Fleuve',
      category: 'appartement',
      mediaType: 'image',
      mediaUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
      description: 'Séjour spacieux, cuisine en marbre travertin et terrasse privée pour séjours résidentiels haut de gamme.',
      displayedPriceUsd: '460.00',
      isFeatured: true,
      isPublished: true,
    },
    {
      title: 'Suites Présidentielles & Chambres Exécutives',
      category: 'chambre',
      mediaType: 'image',
      mediaUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
      description: 'Matériaux nobles, boiseries en noyer et confort acoustique absolu au cœur du quartier d’affaires.',
      displayedPriceUsd: '320.00',
      isFeatured: true,
      isPublished: true,
    },
    {
      title: 'La Table de MUSA — Restaurant & Lounge',
      category: 'restaurant',
      mediaType: 'image',
      mediaUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
      description: 'Cuisine gastronomique internationale, carte des vins d’exception et room service continu.',
      displayedPriceUsd: '34.00',
      isFeatured: true,
      isPublished: true,
    },
  ]);

  await db.insert(reviews).values([
    {
      guestName: 'Jean-Luc Kabongo',
      guestRole: 'Directeur Général, Horizon Capital',
      propertyId: palace.id,
      rating: 5,
      comment:
        'Un niveau de sérénité et d’organisation rare. Entre l’accueil fluide à la réception et la qualité des suites, MUSA APPARTE est devenu notre résidence officielle lors de chaque mission.',
      isPublished: true,
    },
    {
      guestName: 'Claire Vermeulen',
      guestRole: 'Conseillère Économique, Délégation Européenne',
      propertyId: fleuve.id,
      rating: 5,
      comment:
        'Les appartements des Résidences Fleuve offrent l’indépendance d’un penthouse privé tout en conservant l’exigence d’un palace cinq étoiles.',
      isPublished: true,
    },
    {
      guestName: 'Marc-Antoine Diallo',
      guestRole: 'Associé Senior, Cabinet Atlas Advisory',
      propertyId: maCampagne.id,
      rating: 5,
      comment:
        'Connectivité irréprochable, facturation claire en USD comme en CDF et équipe attentionnée à toute heure.',
      isPublished: true,
    },
  ]);

  await db.insert(notifications).values([
    {
      type: 'reservation',
      title: 'Arrivée prévue aujourd’hui',
      message: 'Claire Vermeulen (RES-MUSA-2026-0102) est attendue à 16h30 aux Résidences Fleuve.',
      severity: 'info',
      targetRole: 'receptionniste',
    },
    {
      type: 'stock',
      title: 'Alerte seuil de stock',
      message: 'Coffrets Accueil Nuit & Spa (8 unités restantes, seuil minimum 15).',
      severity: 'warning',
      targetRole: 'gestionnaire_stock',
    },
    {
      type: 'paiement',
      title: 'Solde en attente',
      message: 'Réservation RES-MUSA-2026-0103 en attente d’acompte de confirmation.',
      severity: 'urgent',
      targetRole: 'caissier',
    },
  ]);
}
