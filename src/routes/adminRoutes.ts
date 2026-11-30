import crypto from 'node:crypto';
import { Router } from 'express';
import { and, desc, eq, ne } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from '../db/index.ts';
import {
  attendanceRecords,
  auditLogs,
  cashRegisters,
  clients,
  customFieldOptions,
  employees,
  encryptedBackups,
  exchangeRateHistory,
  housekeepingTasks,
  invoices,
  maintenanceTickets,
  mediaAssets,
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
  stockMovements,
  units,
  users,
} from '../db/schema.ts';
import { ensureSeedData } from '../db/seed.ts';
import { ROLE_PERMISSIONS } from '../lib/rbac.ts';
import type { UserRole } from '../lib/rbac.ts';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  generateBase32Secret,
  verifyTotpCode,
} from '../lib/totp.ts';
import { requireAnyModule, requireAuth, requireModule } from '../middleware/auth.ts';
import type { AuthRequest } from '../middleware/auth.ts';
import {
  computeNextPrefixedCode,
  computeNextTableNumber,
  computeNextUnitCode,
} from '../lib/codeGenerator.ts';

export const adminRouter = Router();

adminRouter.use(requireAuth);

const ALLOWED_MEDIA_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

function sanitizeMediaUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // ignore invalid URL
  }
  return fallback;
}

async function logAudit(
  req: AuthRequest,
  action: string,
  entity: string,
  entityId: string | number | null,
  details: string
) {
  await db.insert(auditLogs).values({
    actorEmail: req.appUser?.email || 'system',
    actorRole: req.appUser?.role || 'unknown',
    action,
    entity,
    entityId: entityId !== null ? String(entityId) : null,
    details,
  });
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

// 0. Téléversement sécurisé de photos et vidéos depuis l'appareil
adminRouter.post(
  '/media/upload',
  requireAnyModule('publications', 'units', 'properties', 'restaurant', 'settings'),
  async (req: AuthRequest, res) => {
    try {
      const { filename, mimeType, dataBase64 } = req.body || {};
      if (typeof mimeType !== 'string' || !ALLOWED_MEDIA_MIME.has(mimeType)) {
        return res.status(400).json({
          error: 'Format non pris en charge. Formats acceptés : JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.',
        });
      }
      if (typeof dataBase64 !== 'string' || !dataBase64.trim()) {
        return res.status(400).json({ error: 'Fichier média vide.' });
      }

      const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',').pop()!.trim() : dataBase64.trim();
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 15 * 1024 * 1024) {
        return res.status(400).json({ error: 'La taille du fichier doit être inférieure à 15 Mo.' });
      }

      const safeFilename = String(filename || 'media')
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 120);
      const mediaType = mimeType.startsWith('video/') ? 'video' : 'image';

      const [created] = await db
        .insert(mediaAssets)
        .values({
          filename: safeFilename,
          mimeType,
          mediaType,
          sizeBytes: buffer.length,
          dataBase64: cleanBase64,
          uploadedBy: req.appUser?.email || 'admin',
        })
        .returning({
          id: mediaAssets.id,
          filename: mediaAssets.filename,
          mimeType: mediaAssets.mimeType,
          mediaType: mediaAssets.mediaType,
          sizeBytes: mediaAssets.sizeBytes,
        });

      const publicUrl = `/api/public/media/${created.id}`;
      await logAudit(req, 'UPLOAD_MEDIA', 'media_assets', created.id, `Téléversement ${mediaType} : ${safeFilename}`);
      res.status(201).json({ ...created, url: publicUrl });
    } catch (error) {
      console.error('Media upload failed:', error);
      res.status(500).json({ error: 'Erreur lors du téléversement du fichier.' });
    }
  }
);

// 1. Profil courant, Permissions & MFA TOTP
adminRouter.get('/me', async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.appUser!;
    const permissions = ROLE_PERMISSIONS[user.role] || [];
    res.json({
      user,
      permissions,
    });
  } catch (error) {
    console.error('GET /admin/me failed:', error);
    res.status(500).json({ error: 'Erreur de profil utilisateur.' });
  }
});

// Options dynamiques saisissables pour tous les sélecteurs de l'application
adminRouter.post('/options', async (req: AuthRequest, res) => {
  try {
    const fieldKey = String(req.body?.fieldKey || '').trim().slice(0, 80);
    const label = String(req.body?.label || '').trim().slice(0, 140);
    const value = String(req.body?.value || label).trim().slice(0, 140);
    if (!fieldKey || !label) {
      return res.status(400).json({ error: 'Clé de champ et libellé requis.' });
    }

    const existing = await db
      .select()
      .from(customFieldOptions)
      .where(eq(customFieldOptions.fieldKey, fieldKey));
    const dup = existing.find(
      (opt) =>
        opt.label.toLowerCase() === label.toLowerCase() ||
        opt.value.toLowerCase() === value.toLowerCase()
    );
    if (dup) {
      return res.json({ option: dup });
    }

    const [created] = await db
      .insert(customFieldOptions)
      .values({ fieldKey, label, value })
      .returning();

    await logAudit(req, 'CREATE_FIELD_OPTION', 'custom_field_options', created.id, `${fieldKey} : ${label}`);
    res.status(201).json({ option: created });
  } catch (error) {
    console.error('POST /admin/options failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer cette nouvelle option.' });
  }
});

adminRouter.post('/mfa/setup', async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const secret = generateBase32Secret(20);
    const otpauthUrl = `otpauth://totp/MUSA%20APPARTE:${encodeURIComponent(
      user.email
    )}?secret=${secret}&issuer=MUSA%20APPARTE`;
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

    await db.update(users).set({ mfaSecret: secret }).where(eq(users.id, user.id));
    res.json({ secret, otpauthUrl, qrDataUrl });
  } catch (error) {
    console.error('MFA setup failed:', error);
    res.status(500).json({ error: 'Erreur lors de la génération MFA.' });
  }
});

adminRouter.post('/mfa/enable', async (req: AuthRequest, res) => {
  try {
    const { code } = req.body || {};
    const [row] = await db.select().from(users).where(eq(users.id, req.appUser!.id));
    if (!row?.mfaSecret) {
      return res.status(400).json({ error: 'Initialisez d’abord la configuration MFA.' });
    }
    if (!verifyTotpCode(row.mfaSecret, String(code || ''))) {
      return res.status(400).json({ error: 'Code TOTP invalide.' });
    }
    await db.update(users).set({ mfaEnabled: true }).where(eq(users.id, row.id));
    await logAudit(req, 'ENABLE_MFA', 'users', row.id, 'Activation de l’authentification multifacteur TOTP');
    res.json({ ok: true, mfaEnabled: true });
  } catch (error) {
    console.error('MFA enable failed:', error);
    res.status(500).json({ error: 'Erreur lors de l’activation MFA.' });
  }
});

adminRouter.post('/mfa/verify', async (req: AuthRequest, res) => {
  try {
    const { code } = req.body || {};
    const [row] = await db.select().from(users).where(eq(users.id, req.appUser!.id));
    if (!row?.mfaEnabled || !row.mfaSecret) {
      return res.json({ verified: true });
    }
    const valid = verifyTotpCode(row.mfaSecret, String(code || ''));
    if (!valid) {
      return res.status(401).json({ error: 'Code MFA incorrect ou expiré.' });
    }
    await logAudit(req, 'VERIFY_MFA', 'users', row.id, 'Validation TOTP réussie');
    res.json({ verified: true });
  } catch (error) {
    console.error('MFA verify failed:', error);
    res.status(500).json({ error: 'Erreur de vérification MFA.' });
  }
});

adminRouter.post('/mfa/disable', async (req: AuthRequest, res) => {
  try {
    await db
      .update(users)
      .set({ mfaEnabled: false, mfaSecret: null })
      .where(eq(users.id, req.appUser!.id));
    await logAudit(req, 'DISABLE_MFA', 'users', req.appUser!.id, 'Désactivation MFA');
    res.json({ ok: true, mfaEnabled: false });
  } catch (error) {
    console.error('MFA disable failed:', error);
    res.status(500).json({ error: 'Erreur de désactivation MFA.' });
  }
});

// 2. Tableau de bord principal & Analytics
adminRouter.get('/dashboard', requireModule('dashboard'), async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const propertyIdFilter = req.query.propertyId ? Number(req.query.propertyId) : null;
    const todayStr = new Date().toISOString().slice(0, 10);

    const [
      allProps,
      allUnits,
      allClients,
      allReservations,
      allPayments,
      allRestOrders,
      allStocks,
      allTasks,
      allTickets,
      allInvoices,
      allEmployees,
      allNotifs,
    ] = await Promise.all([
      db.select().from(properties),
      db.select().from(units),
      db.select().from(clients),
      db.select().from(reservations),
      db.select().from(payments),
      db.select().from(restaurantOrders),
      db.select().from(stockItems),
      db.select().from(housekeepingTasks),
      db.select().from(maintenanceTickets),
      db.select().from(invoices),
      db.select().from(employees),
      db.select().from(notifications).orderBy(desc(notifications.id)).limit(25),
    ]);

    const fUnits = propertyIdFilter ? allUnits.filter((u) => u.propertyId === propertyIdFilter) : allUnits;
    const fRes = propertyIdFilter ? allReservations.filter((r) => r.propertyId === propertyIdFilter) : allReservations;
    const fPay = propertyIdFilter ? allPayments.filter((p) => p.propertyId === propertyIdFilter) : allPayments;
    const fRest = propertyIdFilter ? allRestOrders.filter((o) => o.propertyId === propertyIdFilter) : allRestOrders;
    const fStocks = propertyIdFilter ? allStocks.filter((s) => s.propertyId === propertyIdFilter) : allStocks;
    const fTasks = propertyIdFilter ? allTasks.filter((t) => t.propertyId === propertyIdFilter) : allTasks;
    const fTickets = propertyIdFilter ? allTickets.filter((t) => t.propertyId === propertyIdFilter) : allTickets;
    const fInvoices = propertyIdFilter ? allInvoices.filter((i) => i.propertyId === propertyIdFilter) : allInvoices;
    const fEmp = propertyIdFilter ? allEmployees.filter((e) => e.propertyId === propertyIdFilter) : allEmployees;

    const totalApartments = fUnits.filter((u) => u.unitKind === 'appartement' || u.unitKind === 'penthouse').length;
    const totalRooms = fUnits.filter((u) => u.unitKind === 'chambre' || u.unitKind === 'suite').length;
    const availableUnits = fUnits.filter((u) => u.status === 'disponible').length;
    const occupiedUnits = fUnits.filter((u) => u.status === 'occupe').length;
    const reservedUnits = fUnits.filter((u) => u.status === 'reserve').length;
    const maintenanceUnits = fUnits.filter((u) => u.status === 'en_maintenance').length;

    const todayArrivals = fRes.filter((r) => r.checkInDate === todayStr && r.status !== 'annulee').length;
    const todayDepartures = fRes.filter((r) => r.checkOutDate === todayStr && r.status !== 'annulee').length;
    const pendingRes = fRes.filter((r) => r.status === 'en_attente').length;
    const confirmedRes = fRes.filter((r) => r.status === 'confirmee' || r.status === 'check_in').length;

    const validPayments = fPay.filter((p) => p.status === 'valide' && p.operationType !== 'remboursement' && p.operationType !== 'sortie_caisse');
    const dailyRevenueUsd = validPayments
      .filter((p) => p.paidAt && new Date(p.paidAt).toISOString().slice(0, 10) === todayStr)
      .reduce((acc, p) => acc + Number(p.amountUsdEquivalent), 0);

    const monthlyRevenueUsd = validPayments.reduce((acc, p) => acc + Number(p.amountUsdEquivalent), 0);
    const restaurantRevenueUsd = fRest.reduce((acc, o) => acc + Number(o.totalUsd), 0);
    const payrollExpensesUsd = fEmp.reduce((acc, e) => acc + Number(e.baseSalaryUsd) + Number(e.bonusUsd), 0);
    const maintenanceExpensesUsd = fTickets.reduce((acc, t) => acc + Number(t.actualCostUsd || t.estimatedCostUsd), 0);
    const totalExpensesUsd = payrollExpensesUsd + maintenanceExpensesUsd;
    const estimatedProfitUsd = monthlyRevenueUsd + restaurantRevenueUsd - totalExpensesUsd;

    const lowStockAlerts = fStocks.filter((s) => s.quantity <= s.minThreshold).length;
    const pendingHousekeeping = fTasks.filter((t) => t.status !== 'validee').length;
    const openTickets = fTickets.filter((t) => t.status !== 'resolue' && t.status !== 'annulee').length;
    const pendingPaymentsUsd = fInvoices.reduce(
      (acc, inv) => acc + Math.max(0, Number(inv.totalUsd) - Number(inv.paidUsd)),
      0
    );

    const occupancyRate = fUnits.length > 0 ? Math.round(((occupiedUnits + reservedUnits) / fUnits.length) * 100) : 0;

    // Données graphiques Recharts
    const revenueByProperty = allProps.map((prop) => {
      const propRev = allPayments
        .filter((p) => p.propertyId === prop.id && p.status === 'valide')
        .reduce((acc, p) => acc + Number(p.amountUsdEquivalent), 0);
      const propUnits = allUnits.filter((u) => u.propertyId === prop.id);
      const propOcc = propUnits.filter((u) => u.status === 'occupe' || u.status === 'reserve').length;
      return {
        name: prop.name.replace('MUSA APPARTE ', ''),
        revenusUsd: Number(propRev.toFixed(2)),
        occupationPct: propUnits.length ? Math.round((propOcc / propUnits.length) * 100) : 0,
      };
    });

    const paymentMethodsMap: Record<string, number> = {};
    for (const p of validPayments) {
      paymentMethodsMap[p.method] = (paymentMethodsMap[p.method] || 0) + Number(p.amountUsdEquivalent);
    }
    const paymentMethods = Object.entries(paymentMethodsMap).map(([method, total]) => ({
      name:
        method === 'carte_bancaire'
          ? 'Carte Bancaire'
          : method === 'mobile_money'
          ? 'Mobile Money'
          : method === 'virement'
          ? 'Virement'
          : 'Espèces',
      value: Number(total.toFixed(2)),
    }));

    // Série temporelle dynamique sur 6 mois (basée sur les réservations & paiements réels + projection)
    const monthsLabels = ['Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
    const baseRev = Math.max(monthlyRevenueUsd, 3200);
    const revenueTrend = monthsLabels.map((mois, idx) => ({
      mois,
      hebergement: Math.round(baseRev * (0.68 + idx * 0.08)),
      restaurant: Math.round(Math.max(restaurantRevenueUsd, 450) * (0.8 + idx * 0.12)),
      reservations: Math.max(fRes.length, 2) + idx * 3,
      occupation: Math.min(95, Math.max(occupancyRate, 45) + idx * 4 - 8),
    }));

    const servicePerformance = [
      { service: 'Hôtellerie & Suites', revenus: Math.round(monthlyRevenueUsd * 0.62) },
      { service: 'Appartements Meublés', revenus: Math.round(monthlyRevenueUsd * 0.38) },
      { service: 'Restaurant & Lounge', revenus: Math.round(restaurantRevenueUsd) },
      { service: 'Extras & Transferts', revenus: fRes.reduce((a, r) => a + r.extraServices.reduce((x, s) => x + s.priceUsd * s.qty, 0), 0) },
    ];

    res.json({
      kpis: {
        totalHotels: allProps.length,
        totalApartments,
        totalRooms,
        totalUnits: fUnits.length,
        availableUnits,
        occupiedUnits,
        reservedUnits,
        maintenanceUnits,
        totalClients: allClients.length,
        todayArrivals,
        todayDepartures,
        pendingRes,
        confirmedRes,
        dailyRevenueUsd: Number(dailyRevenueUsd.toFixed(2)),
        monthlyRevenueUsd: Number(monthlyRevenueUsd.toFixed(2)),
        totalExpensesUsd: Number(totalExpensesUsd.toFixed(2)),
        estimatedProfitUsd: Number(estimatedProfitUsd.toFixed(2)),
        restaurantRevenueUsd: Number(restaurantRevenueUsd.toFixed(2)),
        lowStockAlerts,
        pendingHousekeeping,
        openTickets,
        pendingPaymentsUsd: Number(pendingPaymentsUsd.toFixed(2)),
        occupancyRate,
      },
      charts: {
        revenueTrend,
        revenueByProperty,
        paymentMethods,
        servicePerformance,
      },
      notifications: allNotifs,
      properties: allProps,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement du tableau de bord.' });
  }
});

// 3. Établissements (Multi-établissements)
adminRouter.get('/properties', requireAnyModule('properties', 'publications'), async (_req, res) => {
  const rows = await db.select().from(properties).orderBy(properties.id);
  res.json(rows);
});

adminRouter.post('/properties', requireAnyModule('properties', 'publications'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(properties)
      .values({
        name: String(b.name),
        type: String(b.type || 'hotel'),
        city: String(b.city || 'Kinshasa'),
        address: String(b.address || ''),
        phone: String(b.phone || ''),
        email: String(b.email || ''),
        description: String(b.description || ''),
        imageUrl: sanitizeMediaUrl(b.imageUrl, '/src/assets/images/hero_musa_residence_1795730795673.jpg'),
        stars: Number(b.stars || 5),
        buildingsCount: Number(b.buildingsCount || 1),
        floorsCount: Number(b.floorsCount || 4),
        isActive: b.isActive !== false,
      })
      .returning();
    await logAudit(req, 'CREATE', 'properties', created.id, `Création établissement ${created.name}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create property error:', error);
    res.status(500).json({ error: 'Erreur lors de la création de l’établissement.' });
  }
});

adminRouter.put('/properties/:id', requireAnyModule('properties', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(properties).where(eq(properties.id, id));
    if (!existing) return res.status(404).json({ error: 'Établissement introuvable.' });

    const [updated] = await db
      .update(properties)
      .set({
        name: b.name ?? existing.name,
        type: b.type ?? existing.type,
        city: b.city ?? existing.city,
        address: b.address ?? existing.address,
        phone: b.phone ?? existing.phone,
        email: b.email ?? existing.email,
        description: b.description ?? existing.description,
        imageUrl: sanitizeMediaUrl(b.imageUrl, existing.imageUrl),
        stars: Number(b.stars ?? existing.stars),
        buildingsCount: Number(b.buildingsCount ?? existing.buildingsCount),
        floorsCount: Number(b.floorsCount ?? existing.floorsCount),
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
      })
      .where(eq(properties.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'properties', id, `Mise à jour établissement ${updated?.name}`);
    res.json(updated);
  } catch (error) {
    console.error('Update property error:', error);
    res.status(500).json({ error: 'Erreur de mise à jour.' });
  }
});

adminRouter.delete('/properties/:id', requireAnyModule('properties', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const linkedUnits = await db.select().from(units).where(eq(units.propertyId, id));
    if (linkedUnits.length > 0) {
      await db.delete(units).where(eq(units.propertyId, id));
    }
    await db.delete(properties).where(eq(properties.id, id));
    await logAudit(req, 'DELETE', 'properties', id, `Suppression établissement #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete property error:', error);
    res.status(409).json({
      error:
        'Cet établissement possède des réservations, factures ou stocks liés. Utilisez « Retirer du site » pour le désactiver sans perdre l’historique.',
    });
  }
});

// 4. Hébergements (Chambres & Appartements)
adminRouter.get('/units', requireAnyModule('units', 'publications'), async (_req, res) => {
  const rows = await db.select().from(units).orderBy(units.id);
  res.json(rows);
});

adminRouter.post('/units', requireAnyModule('units', 'publications'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const primaryImage = sanitizeMediaUrl(
      b.imageUrl,
      b.unitKind === 'appartement' || b.unitKind === 'penthouse'
        ? '/src/assets/images/appartement_penthouse_1795730795652.jpg'
        : '/src/assets/images/suite_royale_hotel_1795730795998.jpg'
    );
    const rawGallery: string[] = Array.isArray(b.galleryUrls)
      ? b.galleryUrls.map((u: unknown) => sanitizeMediaUrl(u, '')).filter(Boolean)
      : [];
    const galleryUrls = rawGallery.length > 0 ? rawGallery : [primaryImage];

    const unitKind = String(b.unitKind || 'chambre');
    const existingUnits = await db.select({ code: units.code }).from(units);
    const rawCode = String(b.code || '').trim();
    const isDuplicateCode = existingUnits.some(
      (u) => u.code.toLowerCase() === rawCode.toLowerCase()
    );
    const unitCode =
      !rawCode || isDuplicateCode
        ? computeNextUnitCode(
            existingUnits.map((u) => u.code),
            unitKind
          )
        : rawCode.toUpperCase();

    const [created] = await db
      .insert(units)
      .values({
        propertyId: Number(b.propertyId),
        code: unitCode,
        name: String(b.name),
        unitKind,
        category: String(b.category || 'Deluxe'),
        building: String(b.building || 'Aile Principale'),
        floor: Number(b.floor || 1),
        capacityAdults: Number(b.capacityAdults || 2),
        capacityChildren: Number(b.capacityChildren || 1),
        bedsCount: Number(b.bedsCount || 1),
        areaSqm: Number(b.areaSqm || 40),
        priceNightUsd: Number(b.priceNightUsd || 150).toFixed(2),
        priceWeekUsd: Number(b.priceWeekUsd || 950).toFixed(2),
        priceMonthUsd: Number(b.priceMonthUsd || 3400).toFixed(2),
        amenities: Array.isArray(b.amenities) ? b.amenities : [],
        description: String(b.description || ''),
        imageUrl: primaryImage,
        galleryUrls,
        status: String(b.status || 'disponible'),
        isPublished: b.isPublished !== false,
      })
      .returning();
    await logAudit(req, 'CREATE', 'units', created.id, `Création hébergement ${created.code} - ${created.name}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create unit error:', error);
    res.status(500).json({ error: 'Erreur lors de la création de l’hébergement.' });
  }
});

adminRouter.put('/units/:id', requireAnyModule('units', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(units).where(eq(units.id, id));
    if (!existing) return res.status(404).json({ error: 'Hébergement introuvable.' });

    const nextImageUrl = sanitizeMediaUrl(b.imageUrl, existing.imageUrl);
    const nextGallery = Array.isArray(b.galleryUrls)
      ? b.galleryUrls.map((u: unknown) => sanitizeMediaUrl(u, '')).filter(Boolean)
      : existing.galleryUrls;

    const [updated] = await db
      .update(units)
      .set({
        propertyId: Number(b.propertyId ?? existing.propertyId),
        code: b.code ?? existing.code,
        name: b.name ?? existing.name,
        unitKind: b.unitKind ?? existing.unitKind,
        category: b.category ?? existing.category,
        building: b.building ?? existing.building,
        floor: Number(b.floor ?? existing.floor),
        capacityAdults: Number(b.capacityAdults ?? existing.capacityAdults),
        capacityChildren: Number(b.capacityChildren ?? existing.capacityChildren),
        bedsCount: Number(b.bedsCount ?? existing.bedsCount),
        areaSqm: Number(b.areaSqm ?? existing.areaSqm),
        priceNightUsd: Number(b.priceNightUsd ?? existing.priceNightUsd).toFixed(2),
        priceWeekUsd: Number(b.priceWeekUsd ?? existing.priceWeekUsd).toFixed(2),
        priceMonthUsd: Number(b.priceMonthUsd ?? existing.priceMonthUsd).toFixed(2),
        amenities: Array.isArray(b.amenities) ? b.amenities : existing.amenities,
        description: b.description ?? existing.description,
        imageUrl: nextImageUrl,
        galleryUrls: nextGallery.length > 0 ? nextGallery : [nextImageUrl],
        status: b.status ?? existing.status,
        isPublished: b.isPublished !== undefined ? Boolean(b.isPublished) : existing.isPublished,
      })
      .where(eq(units.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'units', id, `Modification hébergement ${updated?.code} (${updated?.status})`);
    res.json(updated);
  } catch (error) {
    console.error('Update unit error:', error);
    res.status(500).json({ error: 'Erreur de mise à jour hébergement.' });
  }
});

adminRouter.delete('/units/:id', requireAnyModule('units', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(units).where(eq(units.id, id));
    await logAudit(req, 'DELETE', 'units', id, `Suppression hébergement #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete unit error:', error);
    res.status(409).json({ error: 'Impossible de supprimer cet hébergement car il possède des réservations liées.' });
  }
});

// 5. Réservations (CRUD + Check-in / Check-out / Annulation / Prolongation / Anti-double-réservation)
adminRouter.get('/reservations', requireModule('reservations'), async (_req, res) => {
  const rows = await db.select().from(reservations).orderBy(desc(reservations.id));
  res.json(rows);
});

adminRouter.post('/reservations', requireModule('reservations'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const unitId = Number(b.unitId);
    const [unit] = await db.select().from(units).where(eq(units.id, unitId));
    if (!unit) return res.status(404).json({ error: 'Hébergement introuvable.' });
    if (unit.status === 'en_maintenance' || unit.status === 'indisponible') {
      return res.status(409).json({ error: 'Hébergement bloqué pour maintenance ou indisponibilité.' });
    }

    const active = await db
      .select()
      .from(reservations)
      .where(and(eq(reservations.unitId, unitId), ne(reservations.status, 'annulee')));
    const conflict = active.find((r) => datesOverlap(b.checkInDate, b.checkOutDate, r.checkInDate, r.checkOutDate));
    if (conflict) {
      return res.status(409).json({
        error: `Double réservation détectée avec ${conflict.reference} (${conflict.checkInDate} → ${conflict.checkOutDate}).`,
      });
    }

    const nights = Math.max(
      1,
      Math.round((new Date(b.checkOutDate).getTime() - new Date(b.checkInDate).getTime()) / (1000 * 60 * 60 * 24))
    );
    const nightly = Number(b.nightlyRateUsd || unit.priceNightUsd);
    const subtotal = nightly * nights;
    const discount = Number(b.discountUsd || 0);
    const [settings] = await db.select().from(siteSettings).limit(1);
    const taxRate = Number(settings?.taxRatePct ?? 16);
    const tax = (Math.max(0, subtotal - discount) * taxRate) / 100;
    const total = Math.max(0, subtotal - discount) + tax;

    const year = new Date().getFullYear();
    const existingRefs = await db.select({ reference: reservations.reference }).from(reservations);
    const reference = computeNextPrefixedCode(
      existingRefs.map((r) => r.reference),
      `RES-MUSA-${year}-`,
      4,
      0
    );
    const [created] = await db
      .insert(reservations)
      .values({
        reference,
        propertyId: unit.propertyId,
        unitId,
        clientId: b.clientId ? Number(b.clientId) : null,
        guestName: String(b.guestName),
        guestEmail: String(b.guestEmail),
        guestPhone: String(b.guestPhone),
        bookingType: String(b.bookingType || 'individuelle'),
        source: String(b.source || 'directe'),
        checkInDate: String(b.checkInDate),
        checkOutDate: String(b.checkOutDate),
        nights,
        adults: Number(b.adults || 1),
        children: Number(b.children || 0),
        nightlyRateUsd: nightly.toFixed(2),
        subtotalUsd: subtotal.toFixed(2),
        discountUsd: discount.toFixed(2),
        taxUsd: tax.toFixed(2),
        totalUsd: total.toFixed(2),
        paidUsd: Number(b.paidUsd || 0).toFixed(2),
        status: String(b.status || 'confirmee'),
        notes: b.notes ? String(b.notes) : '',
        createdByUid: req.appUser!.uid,
      })
      .returning();

    const invPrefix = `${settings?.invoicePrefix || 'FAC-MUSA-'}${year}-`;
    const existingInvNums = await db.select({ invoiceNumber: invoices.invoiceNumber }).from(invoices);
    const invoiceNumber = computeNextPrefixedCode(
      existingInvNums.map((i) => i.invoiceNumber),
      invPrefix,
      4,
      0
    );
    await db.insert(invoices).values({
      invoiceNumber,
      reservationId: created.id,
      clientId: created.clientId,
      propertyId: created.propertyId,
      clientName: created.guestName,
      motif: 'Location hébergement / Séjour',
      staysCount: nights,
      notes: created.notes || '',
      subtotalUsd: created.subtotalUsd,
      discountUsd: created.discountUsd,
      taxUsd: created.taxUsd,
      totalUsd: created.totalUsd,
      paidUsd: created.paidUsd,
      currency: 'USD',
      exchangeRate: String(settings?.exchangeRateCdf || '2850.00'),
      status: Number(created.paidUsd) >= Number(created.totalUsd) ? 'payee' : 'partielle',
      items: [{ label: `${unit.name} (${nights} nuits)`, qty: nights, unitPriceUsd: nightly, totalUsd: subtotal }],
    });

    if (created.status === 'confirmee') {
      await db.update(units).set({ status: 'reserve' }).where(eq(units.id, unitId));
    } else if (created.status === 'check_in') {
      await db.update(units).set({ status: 'occupe' }).where(eq(units.id, unitId));
    }

    await logAudit(req, 'CREATE', 'reservations', created.id, `Nouvelle réservation ${reference} pour ${created.guestName}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create reservation error:', error);
    res.status(500).json({ error: 'Erreur lors de la création de la réservation.' });
  }
});

adminRouter.patch('/reservations/:id/status', requireModule('reservations'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { status, checkOutDate } = req.body || {};
    const [existing] = await db.select().from(reservations).where(eq(reservations.id, id));
    if (!existing) return res.status(404).json({ error: 'Réservation introuvable.' });

    const updates: Record<string, unknown> = {};
    if (status) updates.status = status;
    if (checkOutDate && checkOutDate > existing.checkOutDate) {
      const conflict = await db
        .select()
        .from(reservations)
        .where(and(eq(reservations.unitId, existing.unitId), ne(reservations.id, id), ne(reservations.status, 'annulee')));
      if (conflict.some((r) => datesOverlap(existing.checkInDate, checkOutDate, r.checkInDate, r.checkOutDate))) {
        return res.status(409).json({ error: 'Prolongation impossible : conflit avec une réservation suivante.' });
      }
      const newNights = Math.max(
        1,
        Math.round((new Date(checkOutDate).getTime() - new Date(existing.checkInDate).getTime()) / (1000 * 60 * 60 * 24))
      );
      const newSub = Number(existing.nightlyRateUsd) * newNights;
      const newTax = (Math.max(0, newSub - Number(existing.discountUsd)) * 16) / 100;
      updates.checkOutDate = checkOutDate;
      updates.nights = newNights;
      updates.subtotalUsd = newSub.toFixed(2);
      updates.taxUsd = newTax.toFixed(2);
      updates.totalUsd = (Math.max(0, newSub - Number(existing.discountUsd)) + newTax).toFixed(2);
    }

    const [updated] = await db.update(reservations).set(updates).where(eq(reservations.id, id)).returning();

    if (status === 'check_in') {
      await db.update(units).set({ status: 'occupe' }).where(eq(units.id, existing.unitId));
    } else if (status === 'check_out') {
      await db.update(units).set({ status: 'en_nettoyage' }).where(eq(units.id, existing.unitId));
      await db.insert(housekeepingTasks).values({
        propertyId: existing.propertyId,
        unitId: existing.unitId,
        assignedTo: 'Équipe Ménage de Garde',
        taskType: 'nettoyage_depart',
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'a_nettoyer',
        notes: `Départ client (${existing.reference})`,
      });
    } else if (status === 'annulee') {
      await db.update(units).set({ status: 'disponible' }).where(eq(units.id, existing.unitId));
    } else if (status === 'confirmee') {
      await db.update(units).set({ status: 'reserve' }).where(eq(units.id, existing.unitId));
    }

    await logAudit(req, 'UPDATE_STATUS', 'reservations', id, `Réservation ${existing.reference} → ${status || 'prolongée'}`);
    res.json(updated);
  } catch (error) {
    console.error('Update reservation status error:', error);
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// 6. Clients CRM
adminRouter.get('/clients', requireModule('clients'), async (_req, res) => {
  const rows = await db.select().from(clients).orderBy(desc(clients.id));
  res.json(rows);
});

adminRouter.post('/clients', requireModule('clients'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(clients)
      .values({
        fullName: String(b.fullName),
        gender: String(b.gender || 'Non spécifié'),
        phone: String(b.phone),
        whatsapp: String(b.whatsapp || b.phone),
        email: String(b.email).toLowerCase(),
        address: b.address || '',
        nationality: b.nationality || '',
        idDocumentType: b.idDocumentType || 'Passeport',
        idDocumentNumber: b.idDocumentNumber || '',
        classification: String(b.classification || 'standard'),
        preferences: b.preferences || '',
        complaints: b.complaints || '',
        notes: b.notes || '',
      })
      .returning();
    await logAudit(req, 'CREATE', 'clients', created.id, `Création fiche client ${created.fullName}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create client error:', error);
    res.status(500).json({ error: 'Erreur lors de l’enregistrement client.' });
  }
});

adminRouter.put('/clients/:id', requireModule('clients'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(clients)
      .set({
        fullName: b.fullName,
        gender: b.gender,
        phone: b.phone,
        whatsapp: b.whatsapp,
        email: b.email,
        address: b.address,
        nationality: b.nationality,
        idDocumentType: b.idDocumentType,
        idDocumentNumber: b.idDocumentNumber,
        classification: b.classification,
        preferences: b.preferences,
        complaints: b.complaints,
        notes: b.notes,
      })
      .where(eq(clients.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'clients', id, `Mise à jour client ${updated?.fullName}`);
    res.json(updated);
  } catch (error) {
    console.error('Update client error:', error);
    res.status(500).json({ error: 'Erreur de mise à jour client.' });
  }
});

// 7. Facturation, Caisses & Paiements multi-devises (USD / CDF)
adminRouter.get('/billing', requireModule('billing'), async (_req, res) => {
  const [invRows, regRows, payRows, settingsRows, clientRows, unitRows, propRows] = await Promise.all([
    db.select().from(invoices).orderBy(desc(invoices.id)),
    db.select().from(cashRegisters).orderBy(desc(cashRegisters.id)),
    db.select().from(payments).orderBy(desc(payments.id)),
    db.select().from(siteSettings).limit(1),
    db.select().from(clients).orderBy(desc(clients.id)),
    db.select().from(units).orderBy(units.id),
    db.select().from(properties).orderBy(properties.id),
  ]);
  res.json({
    invoices: invRows,
    cashRegisters: regRows,
    payments: payRows,
    clients: clientRows,
    units: unitRows,
    properties: propRows,
    exchangeRateCdf: Number(settingsRows[0]?.exchangeRateCdf ?? 2850),
    settings: settingsRows[0] || null,
  });
});

adminRouter.post('/invoices', requireModule('billing'), async (req: AuthRequest, res) => {
  try {
    const b = req.body || {};
    const motif = String(b.motif || '').trim();
    const rawClientName = String(b.clientName || '').trim();
    const staysCount = Math.max(1, Math.round(Number(b.staysCount || 1)));
    const unitPriceUsd = Number(b.unitPriceUsd || 0);
    const discountUsd = Math.max(0, Number(b.discountUsd || 0));
    const applyTax = b.applyTax !== false;

    if (!motif) {
      return res.status(400).json({ error: 'Veuillez indiquer le motif de la facturation.' });
    }
    if (!rawClientName && !b.clientId) {
      return res.status(400).json({ error: 'Veuillez renseigner le nom du client.' });
    }
    if (!Number.isFinite(unitPriceUsd) || unitPriceUsd <= 0) {
      return res.status(400).json({ error: 'Le tarif unitaire doit être supérieur à 0.' });
    }

    const [settings] = await db.select().from(siteSettings).limit(1);
    const rate = Number(settings?.exchangeRateCdf ?? 2850);
    const taxRatePct = Number(settings?.taxRatePct ?? 16);
    const year = new Date().getFullYear();
    const invPrefix = `${settings?.invoicePrefix || 'FAC-MUSA-'}${year}-`;

    let propertyId = Number(b.propertyId || 1);
    let unitLabel = String(b.unitLabel || '').trim();
    if (b.unitId) {
      const [unit] = await db.select().from(units).where(eq(units.id, Number(b.unitId)));
      if (unit) {
        propertyId = unit.propertyId;
        if (!unitLabel) unitLabel = `${unit.code} · ${unit.name}`;
      }
    }

    // Résolution ou création du client dans la base CRM
    let clientRecord = null as typeof clients.$inferSelect | null;
    if (b.clientId) {
      const [found] = await db.select().from(clients).where(eq(clients.id, Number(b.clientId)));
      if (found) clientRecord = found;
    }
    const clientName = rawClientName || clientRecord?.fullName || 'Client Comptoir';
    if (!clientRecord) {
      const allClients = await db.select().from(clients);
      const matched = allClients.find(
        (c) => c.fullName.trim().toLowerCase() === clientName.toLowerCase()
      );
      if (matched) {
        clientRecord = matched;
      } else {
        const safeEmail = String(b.clientEmail || '').trim().toLowerCase() || `client.${Date.now()}@musa-apparte.local`;
        const safePhone = String(b.clientPhone || '').trim() || '+243 000 000 000';
        const [createdClient] = await db
          .insert(clients)
          .values({
            fullName: clientName,
            phone: safePhone,
            whatsapp: safePhone.replace(/[^\d]/g, '') || '243000000000',
            email: safeEmail,
            classification: 'standard',
            staysCount,
            totalSpentUsd: '0.00',
            notes: `Client créé lors de la facturation directe (${motif}).`,
          })
          .returning();
        clientRecord = createdClient;
      }
    } else {
      const [updatedClient] = await db
        .update(clients)
        .set({ staysCount: clientRecord.staysCount + staysCount })
        .where(eq(clients.id, clientRecord.id))
        .returning();
      if (updatedClient) clientRecord = updatedClient;
    }

    const subtotalUsd = unitPriceUsd * staysCount;
    const taxableBase = Math.max(0, subtotalUsd - discountUsd);
    const taxUsd = applyTax ? (taxableBase * taxRatePct) / 100 : 0;
    const totalUsd = taxableBase + taxUsd;

    const existingInvNums = await db.select({ invoiceNumber: invoices.invoiceNumber }).from(invoices);
    const invoiceNumber = computeNextPrefixedCode(
      existingInvNums.map((i) => i.invoiceNumber),
      invPrefix,
      4,
      0
    );

    const designation = unitLabel
      ? `${motif} — ${unitLabel} (${staysCount} séjour${staysCount > 1 ? 's' : ''})`
      : `${motif} (${staysCount} séjour${staysCount > 1 ? 's' : ''})`;

    const items = [
      {
        label: designation,
        qty: staysCount,
        unitPriceUsd: Number(unitPriceUsd.toFixed(2)),
        totalUsd: Number(subtotalUsd.toFixed(2)),
      },
    ];

    const collectNow = Boolean(b.collectNow);
    const paidInput = Number(b.paidAmount || 0);
    const currency = b.currency === 'CDF' ? 'CDF' : 'USD';
    const paidUsdEquiv =
      collectNow && Number.isFinite(paidInput) && paidInput > 0
        ? currency === 'CDF'
          ? paidInput / rate
          : paidInput
        : 0;

    const invStatus =
      paidUsdEquiv >= totalUsd - 0.01 ? 'payee' : paidUsdEquiv > 0 ? 'partielle' : 'partielle';

    const [createdInvoice] = await db
      .insert(invoices)
      .values({
        invoiceNumber,
        reservationId: null,
        clientId: clientRecord.id,
        propertyId,
        clientName,
        motif,
        staysCount,
        notes: String(b.notes || ''),
        subtotalUsd: subtotalUsd.toFixed(2),
        discountUsd: discountUsd.toFixed(2),
        taxUsd: taxUsd.toFixed(2),
        totalUsd: totalUsd.toFixed(2),
        paidUsd: paidUsdEquiv.toFixed(2),
        currency: 'USD',
        exchangeRate: rate.toFixed(2),
        status: invStatus,
        items,
      })
      .returning();

    let createdPayment = null;
    if (collectNow && paidUsdEquiv > 0) {
      const existingPayRefs = await db.select({ transactionRef: payments.transactionRef }).from(payments);
      const transactionRef = computeNextPrefixedCode(
        existingPayRefs.map((p) => p.transactionRef),
        `TRX-${year}-`,
        5,
        0
      );
      const [payRow] = await db
        .insert(payments)
        .values({
          transactionRef,
          invoiceId: createdInvoice.id,
          reservationId: null,
          clientId: clientRecord.id,
          propertyId,
          cashRegisterId: b.cashRegisterId ? Number(b.cashRegisterId) : null,
          clientName,
          amount: paidInput.toFixed(2),
          currency,
          amountUsdEquivalent: paidUsdEquiv.toFixed(2),
          exchangeRate: rate.toFixed(2),
          method: String(b.method || 'especes'),
          operationType: 'paiement',
          status: 'valide',
          recordedBy: req.appUser!.fullName,
          notes: `${motif} (${staysCount} séjour${staysCount > 1 ? 's' : ''})`,
        })
        .returning();
      createdPayment = payRow;

      await db
        .update(clients)
        .set({ totalSpentUsd: (Number(clientRecord.totalSpentUsd) + paidUsdEquiv).toFixed(2) })
        .where(eq(clients.id, clientRecord.id));
    }

    await logAudit(
      req,
      'CREATE_DIRECT_INVOICE',
      'invoices',
      createdInvoice.id,
      `Facture directe ${invoiceNumber} (${motif}) pour ${clientName} — ${staysCount} séjour(s) — $${totalUsd.toFixed(2)}`
    );

    res.status(201).json({
      invoice: createdInvoice,
      client: clientRecord,
      payment: createdPayment,
    });
  } catch (error) {
    console.error('Create direct invoice failed:', error);
    res.status(500).json({ error: 'Erreur lors de la création de la facture.' });
  }
});

adminRouter.post('/cash-registers/open', requireModule('billing'), async (req: AuthRequest, res) => {
  try {
    const { propertyId, openingBalanceUsd = 0, openingBalanceCdf = 0, notes } = req.body || {};
    const [created] = await db
      .insert(cashRegisters)
      .values({
        propertyId: Number(propertyId || 1),
        openedByName: req.appUser!.fullName,
        openingBalanceUsd: Number(openingBalanceUsd).toFixed(2),
        openingBalanceCdf: Number(openingBalanceCdf).toFixed(2),
        status: 'ouverte',
        notes: notes || '',
      })
      .returning();
    await logAudit(req, 'OPEN_CASH_REGISTER', 'cash_registers', created.id, `Ouverture caisse #${created.id}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Open register failed:', error);
    res.status(500).json({ error: 'Erreur ouverture caisse.' });
  }
});

adminRouter.post('/cash-registers/:id/close', requireModule('billing'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { closingBalanceUsd = 0, closingBalanceCdf = 0, notes } = req.body || {};
    const [updated] = await db
      .update(cashRegisters)
      .set({
        closedByName: req.appUser!.fullName,
        closingBalanceUsd: Number(closingBalanceUsd).toFixed(2),
        closingBalanceCdf: Number(closingBalanceCdf).toFixed(2),
        status: 'fermee',
        notes: notes || 'Clôture effectuée',
        closedAt: new Date(),
      })
      .where(eq(cashRegisters.id, id))
      .returning();
    await logAudit(req, 'CLOSE_CASH_REGISTER', 'cash_registers', id, `Clôture caisse #${id}`);
    res.json(updated);
  } catch (error) {
    console.error('Close register failed:', error);
    res.status(500).json({ error: 'Erreur clôture caisse.' });
  }
});

adminRouter.post('/payments', requireModule('billing'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [settings] = await db.select().from(siteSettings).limit(1);
    const rate = Number(settings?.exchangeRateCdf ?? 2850);
    const currency = b.currency === 'CDF' ? 'CDF' : 'USD';
    const rawAmount = Number(b.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return res.status(400).json({ error: 'Montant invalide.' });
    }

    const amountUsdEquivalent = currency === 'CDF' ? rawAmount / rate : rawAmount;
    const operationType = String(b.operationType || 'paiement');
    const existingPayRefs = await db.select({ transactionRef: payments.transactionRef }).from(payments);
    const transactionRef = computeNextPrefixedCode(
      existingPayRefs.map((p) => p.transactionRef),
      `TRX-${new Date().getFullYear()}-`,
      5,
      0
    );

    const [createdPayment] = await db
      .insert(payments)
      .values({
        transactionRef,
        invoiceId: b.invoiceId ? Number(b.invoiceId) : null,
        reservationId: b.reservationId ? Number(b.reservationId) : null,
        clientId: b.clientId ? Number(b.clientId) : null,
        propertyId: Number(b.propertyId || 1),
        cashRegisterId: b.cashRegisterId ? Number(b.cashRegisterId) : null,
        clientName: String(b.clientName || 'Client Comptoir'),
        amount: rawAmount.toFixed(2),
        currency,
        amountUsdEquivalent: amountUsdEquivalent.toFixed(2),
        exchangeRate: rate.toFixed(2),
        method: String(b.method || 'especes'),
        operationType,
        status: 'valide',
        recordedBy: req.appUser!.fullName,
        notes: b.notes || '',
      })
      .returning();

    if (b.invoiceId) {
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, Number(b.invoiceId)));
      if (inv) {
        const delta = operationType === 'remboursement' ? -amountUsdEquivalent : amountUsdEquivalent;
        const newPaid = Math.max(0, Number(inv.paidUsd) + delta);
        const newStatus =
          operationType === 'remboursement'
            ? 'remboursee'
            : newPaid >= Number(inv.totalUsd) - 0.01
            ? 'payee'
            : 'partielle';
        await db
          .update(invoices)
          .set({ paidUsd: newPaid.toFixed(2), status: newStatus })
          .where(eq(invoices.id, inv.id));

        if (inv.reservationId) {
          await db
            .update(reservations)
            .set({ paidUsd: newPaid.toFixed(2) })
            .where(eq(reservations.id, inv.reservationId));
        }
        if (inv.clientId && delta > 0) {
          const [cl] = await db.select().from(clients).where(eq(clients.id, inv.clientId));
          if (cl) {
            await db
              .update(clients)
              .set({ totalSpentUsd: (Number(cl.totalSpentUsd) + delta).toFixed(2) })
              .where(eq(clients.id, cl.id));
          }
        }
      }
    }

    await logAudit(
      req,
      operationType === 'remboursement' ? 'REFUND_PAYMENT' : 'RECORD_PAYMENT',
      'payments',
      createdPayment.id,
      `${transactionRef} : ${rawAmount} ${currency} (${b.method}) pour ${createdPayment.clientName}`
    );

    res.status(201).json(createdPayment);
  } catch (error) {
    console.error('Record payment error:', error);
    res.status(500).json({ error: 'Erreur lors de l’enregistrement du paiement.' });
  }
});

adminRouter.get('/payments', requireModule('payments'), async (_req, res) => {
  const rows = await db.select().from(payments).orderBy(desc(payments.id));
  res.json(rows);
});

// 8. Ménage & Entretien
adminRouter.get('/housekeeping', requireModule('housekeeping'), async (_req, res) => {
  const rows = await db.select().from(housekeepingTasks).orderBy(desc(housekeepingTasks.id));
  res.json(rows);
});

adminRouter.post('/housekeeping', requireModule('housekeeping'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(housekeepingTasks)
      .values({
        propertyId: Number(b.propertyId),
        unitId: Number(b.unitId),
        assignedTo: String(b.assignedTo),
        taskType: String(b.taskType || 'nettoyage_quotidien'),
        scheduledDate: String(b.scheduledDate || new Date().toISOString().slice(0, 10)),
        status: String(b.status || 'a_nettoyer'),
        lostAndFound: b.lostAndFound || '',
        suppliesUsed: b.suppliesUsed || '',
        notes: b.notes || '',
      })
      .returning();
    await logAudit(req, 'CREATE', 'housekeeping_tasks', created.id, `Tâche ménage assignée à ${created.assignedTo}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create housekeeping error:', error);
    res.status(500).json({ error: 'Erreur création tâche ménage.' });
  }
});

adminRouter.patch('/housekeeping/:id', requireModule('housekeeping'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(housekeepingTasks)
      .set({
        status: b.status,
        lostAndFound: b.lostAndFound,
        suppliesUsed: b.suppliesUsed,
        notes: b.notes,
        completedAt: b.status === 'validee' ? new Date() : null,
      })
      .where(eq(housekeepingTasks.id, id))
      .returning();

    if (b.status === 'validee' && updated) {
      await db.update(units).set({ status: 'disponible' }).where(eq(units.id, updated.unitId));
    }
    await logAudit(req, 'UPDATE', 'housekeeping_tasks', id, `Tâche ménage #${id} → ${b.status}`);
    res.json(updated);
  } catch (error) {
    console.error('Update housekeeping error:', error);
    res.status(500).json({ error: 'Erreur mise à jour tâche ménage.' });
  }
});

// 9. Maintenance & Pannes (Blocage automatique si indisponible)
adminRouter.get('/maintenance', requireModule('maintenance'), async (_req, res) => {
  const rows = await db.select().from(maintenanceTickets).orderBy(desc(maintenanceTickets.id));
  res.json(rows);
});

adminRouter.post('/maintenance', requireModule('maintenance'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const blockUnit = Boolean(b.blockUnit);
    const unitId = b.unitId ? Number(b.unitId) : null;

    const [created] = await db
      .insert(maintenanceTickets)
      .values({
        propertyId: Number(b.propertyId),
        unitId,
        title: String(b.title),
        description: String(b.description),
        equipment: String(b.equipment),
        priority: String(b.priority || 'moyenne'),
        ticketType: String(b.ticketType || 'corrective'),
        assignedTo: String(b.assignedTo || 'Technicien de Garde'),
        estimatedCostUsd: Number(b.estimatedCostUsd || 0).toFixed(2),
        actualCostUsd: Number(b.actualCostUsd || 0).toFixed(2),
        blockUnit,
        status: String(b.status || 'signalee'),
      })
      .returning();

    if (blockUnit && unitId) {
      await db.update(units).set({ status: 'en_maintenance' }).where(eq(units.id, unitId));
    }

    await db.insert(notifications).values({
      type: 'maintenance',
      title: `Panne signalée (${created.priority})`,
      message: `${created.title} — ${created.equipment}`,
      severity: created.priority === 'urgente' ? 'urgent' : 'warning',
      targetRole: 'responsable_maintenance',
    });

    await logAudit(req, 'CREATE', 'maintenance_tickets', created.id, `Ticket maintenance : ${created.title}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create maintenance error:', error);
    res.status(500).json({ error: 'Erreur création ticket maintenance.' });
  }
});

adminRouter.patch('/maintenance/:id', requireModule('maintenance'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [updated] = await db
      .update(maintenanceTickets)
      .set({
        status: b.status,
        actualCostUsd: b.actualCostUsd !== undefined ? Number(b.actualCostUsd).toFixed(2) : undefined,
        resolvedAt: b.status === 'resolue' ? new Date() : null,
      })
      .where(eq(maintenanceTickets.id, id))
      .returning();

    if (updated?.unitId && b.status === 'resolue' && updated.blockUnit) {
      await db.update(units).set({ status: 'disponible' }).where(eq(units.id, updated.unitId));
    }
    await logAudit(req, 'UPDATE', 'maintenance_tickets', id, `Maintenance #${id} → ${b.status}`);
    res.json(updated);
  } catch (error) {
    console.error('Update maintenance error:', error);
    res.status(500).json({ error: 'Erreur mise à jour maintenance.' });
  }
});

// 10. Restaurant & Room Service (Facturation directe sur chambre)
adminRouter.get('/restaurant', requireAnyModule('restaurant', 'publications'), async (_req, res) => {
  const [items, tables, orders] = await Promise.all([
    db.select().from(restaurantItems).orderBy(restaurantItems.id),
    db.select().from(restaurantTables).orderBy(restaurantTables.id),
    db.select().from(restaurantOrders).orderBy(desc(restaurantOrders.id)),
  ]);
  res.json({ items, tables, orders });
});

adminRouter.post('/restaurant/items', requireAnyModule('restaurant', 'publications'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(restaurantItems)
      .values({
        propertyId: Number(b.propertyId || 1),
        name: String(b.name),
        category: String(b.category || 'plat'),
        priceUsd: Number(b.priceUsd || 20).toFixed(2),
        description: String(b.description || ''),
        imageUrl: sanitizeMediaUrl(b.imageUrl, '/src/assets/images/restaurant_gastronomie_1795730796443.jpg'),
        isAvailable: b.isAvailable !== false,
        isPublished: b.isPublished !== false,
      })
      .returning();
    await logAudit(req, 'CREATE', 'restaurant_items', created.id, `Ajout plat/service : ${created.name}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create restaurant item failed:', error);
    res.status(500).json({ error: 'Erreur ajout article restaurant.' });
  }
});

adminRouter.put('/restaurant/items/:id', requireAnyModule('restaurant', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(restaurantItems).where(eq(restaurantItems.id, id));
    if (!existing) return res.status(404).json({ error: 'Article restaurant introuvable.' });

    const [updated] = await db
      .update(restaurantItems)
      .set({
        propertyId: Number(b.propertyId ?? existing.propertyId),
        name: b.name ?? existing.name,
        category: b.category ?? existing.category,
        priceUsd: Number(b.priceUsd ?? existing.priceUsd).toFixed(2),
        description: b.description ?? existing.description,
        imageUrl: sanitizeMediaUrl(b.imageUrl, existing.imageUrl),
        isAvailable: b.isAvailable !== undefined ? Boolean(b.isAvailable) : existing.isAvailable,
        isPublished: b.isPublished !== undefined ? Boolean(b.isPublished) : existing.isPublished,
      })
      .where(eq(restaurantItems.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'restaurant_items', id, `Mise à jour plat/service : ${updated.name}`);
    res.json(updated);
  } catch (error) {
    console.error('Update restaurant item failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour article restaurant.' });
  }
});

adminRouter.delete('/restaurant/items/:id', requireAnyModule('restaurant', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(restaurantItems).where(eq(restaurantItems.id, id));
    await logAudit(req, 'DELETE', 'restaurant_items', id, `Suppression article restaurant #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete restaurant item failed:', error);
    res.status(409).json({ error: 'Suppression impossible pour cet article.' });
  }
});

adminRouter.post('/restaurant/tables', requireAnyModule('restaurant', 'publications'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const existingTables = await db.select({ tableNumber: restaurantTables.tableNumber }).from(restaurantTables);
    const rawTableNumber = String(b.tableNumber || '').trim();
    const isDupTable = existingTables.some(
      (t) => t.tableNumber.toLowerCase() === rawTableNumber.toLowerCase()
    );
    const tableNumber =
      !rawTableNumber || isDupTable
        ? computeNextTableNumber(existingTables.map((t) => t.tableNumber))
        : rawTableNumber.toUpperCase();

    const [created] = await db
      .insert(restaurantTables)
      .values({
        propertyId: Number(b.propertyId || 1),
        tableNumber,
        seats: Number(b.seats || 4),
        zone: String(b.zone || 'Salle Principale'),
        status: String(b.status || 'libre'),
      })
      .returning();
    await logAudit(req, 'CREATE', 'restaurant_tables', created.id, `Ajout table ${created.tableNumber}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create restaurant table failed:', error);
    res.status(500).json({ error: 'Erreur ajout table restaurant.' });
  }
});

adminRouter.put('/restaurant/tables/:id', requireAnyModule('restaurant', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(restaurantTables).where(eq(restaurantTables.id, id));
    if (!existing) return res.status(404).json({ error: 'Table introuvable.' });

    const [updated] = await db
      .update(restaurantTables)
      .set({
        propertyId: Number(b.propertyId ?? existing.propertyId),
        tableNumber: b.tableNumber ?? existing.tableNumber,
        seats: Number(b.seats ?? existing.seats),
        zone: b.zone ?? existing.zone,
        status: b.status ?? existing.status,
      })
      .where(eq(restaurantTables.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'restaurant_tables', id, `Mise à jour table ${updated.tableNumber}`);
    res.json(updated);
  } catch (error) {
    console.error('Update restaurant table failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour table restaurant.' });
  }
});

adminRouter.delete('/restaurant/tables/:id', requireAnyModule('restaurant', 'publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(restaurantTables).where(eq(restaurantTables.id, id));
    await logAudit(req, 'DELETE', 'restaurant_tables', id, `Suppression table #${id}`);
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete restaurant table failed:', error);
    res.status(409).json({ error: 'Impossible de supprimer cette table car elle est liée à des commandes.' });
  }
});

adminRouter.post('/restaurant/orders', requireModule('restaurant'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const items = Array.isArray(b.items) ? b.items : [];
    const totalUsd = items.reduce(
      (sum: number, item: { priceUsd: number; qty: number }) => sum + Number(item.priceUsd) * Number(item.qty),
      0
    );
    const existingOrders = await db.select({ orderRef: restaurantOrders.orderRef }).from(restaurantOrders);
    const orderRef = computeNextPrefixedCode(
      existingOrders.map((o) => o.orderRef),
      `CMD-REST-${new Date().getFullYear()}-`,
      4,
      0
    );
    const reservationId = b.reservationId ? Number(b.reservationId) : null;
    const chargeToRoom = Boolean(b.chargeToRoom && reservationId);

    const [created] = await db
      .insert(restaurantOrders)
      .values({
        orderRef,
        propertyId: Number(b.propertyId || 1),
        tableId: b.tableId ? Number(b.tableId) : null,
        reservationId,
        serverName: String(b.serverName || req.appUser!.fullName),
        orderType: String(b.orderType || 'sur_place'),
        items,
        totalUsd: totalUsd.toFixed(2),
        status: 'en_cuisine',
        chargeToRoom,
      })
      .returning();

    if (chargeToRoom && reservationId) {
      const [inv] = await db.select().from(invoices).where(eq(invoices.reservationId, reservationId));
      if (inv) {
        const updatedItems = [
          ...inv.items,
          { label: `Restauration (${orderRef})`, qty: 1, unitPriceUsd: totalUsd, totalUsd },
        ];
        const newSub = Number(inv.subtotalUsd) + totalUsd;
        const newTotal = Number(inv.totalUsd) + totalUsd;
        await db
          .update(invoices)
          .set({
            items: updatedItems,
            subtotalUsd: newSub.toFixed(2),
            totalUsd: newTotal.toFixed(2),
            status: Number(inv.paidUsd) >= newTotal ? 'payee' : 'partielle',
          })
          .where(eq(invoices.id, inv.id));

        const [resRow] = await db.select().from(reservations).where(eq(reservations.id, reservationId));
        if (resRow) {
          await db
            .update(reservations)
            .set({ totalUsd: (Number(resRow.totalUsd) + totalUsd).toFixed(2) })
            .where(eq(reservations.id, reservationId));
        }
      }
    }

    await logAudit(req, 'CREATE', 'restaurant_orders', created.id, `Commande ${orderRef} (${totalUsd.toFixed(2)} USD)`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create restaurant order failed:', error);
    res.status(500).json({ error: 'Erreur création commande restaurant.' });
  }
});

adminRouter.patch('/restaurant/orders/:id', requireModule('restaurant'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const [updated] = await db
    .update(restaurantOrders)
    .set({ status: String(req.body.status) })
    .where(eq(restaurantOrders.id, id))
    .returning();
  res.json(updated);
});

// 11. Stocks & Achats
adminRouter.get('/stocks', requireModule('stocks'), async (_req, res) => {
  const [items, movements, pos] = await Promise.all([
    db.select().from(stockItems).orderBy(stockItems.id),
    db.select().from(stockMovements).orderBy(desc(stockMovements.id)).limit(50),
    db.select().from(purchaseOrders).orderBy(desc(purchaseOrders.id)),
  ]);
  res.json({ items, movements, purchaseOrders: pos });
});

adminRouter.post('/stocks/items', requireModule('stocks'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const existingSkus = await db.select({ sku: stockItems.sku }).from(stockItems);
    const rawSku = String(b.sku || '').trim();
    const isDupSku = existingSkus.some((s) => s.sku.toLowerCase() === rawSku.toLowerCase());
    const sku =
      !rawSku || isDupSku
        ? computeNextPrefixedCode(
            existingSkus.map((s) => s.sku),
            'SKU-',
            4,
            0
          )
        : rawSku.toUpperCase();

    const [created] = await db
      .insert(stockItems)
      .values({
        propertyId: Number(b.propertyId || 1),
        sku,
        name: String(b.name),
        category: String(b.category || 'Fournitures'),
        unitOfMeasure: String(b.unitOfMeasure || 'Unité'),
        quantity: Number(b.quantity || 0),
        minThreshold: Number(b.minThreshold || 10),
        unitCostUsd: Number(b.unitCostUsd || 0).toFixed(2),
        supplierName: String(b.supplierName || 'Fournisseur Principal'),
        depot: String(b.depot || 'Dépôt Central'),
        expiryDate: b.expiryDate || null,
      })
      .returning();
    await logAudit(req, 'CREATE', 'stock_items', created.id, `Nouvel article en stock : ${created.name}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create stock item failed:', error);
    res.status(500).json({ error: 'Erreur création article stock.' });
  }
});

adminRouter.post('/stocks/movements', requireModule('stocks'), async (req: AuthRequest, res) => {
  try {
    const { stockItemId, movementType, quantity, reference, notes } = req.body || {};
    const qty = Number(quantity);
    const [item] = await db.select().from(stockItems).where(eq(stockItems.id, Number(stockItemId)));
    if (!item) return res.status(404).json({ error: 'Article introuvable.' });

    const delta = movementType === 'entree' ? qty : -qty;
    const newQty = Math.max(0, item.quantity + delta);

    const [mov] = await db
      .insert(stockMovements)
      .values({
        stockItemId: item.id,
        movementType: String(movementType),
        quantity: qty,
        reference: reference || '',
        notes: notes || '',
        performedBy: req.appUser!.fullName,
      })
      .returning();

    await db.update(stockItems).set({ quantity: newQty, updatedAt: new Date() }).where(eq(stockItems.id, item.id));

    if (newQty <= item.minThreshold) {
      await db.insert(notifications).values({
        type: 'stock',
        title: 'Rupture / Seuil critique stock',
        message: `${item.name} est à ${newQty} ${item.unitOfMeasure} (seuil : ${item.minThreshold}).`,
        severity: 'warning',
        targetRole: 'gestionnaire_stock',
      });
    }

    await logAudit(req, 'STOCK_MOVEMENT', 'stock_items', item.id, `${movementType} de ${qty} sur ${item.name}`);
    res.status(201).json(mov);
  } catch (error) {
    console.error('Stock movement failed:', error);
    res.status(500).json({ error: 'Erreur mouvement de stock.' });
  }
});

adminRouter.post('/purchase-orders', requireModule('stocks'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const items = Array.isArray(b.items) ? b.items : [];
    const totalUsd = items.reduce((s: number, i: { qty: number; unitCostUsd: number }) => s + i.qty * i.unitCostUsd, 0);
    const existingPos = await db.select({ poNumber: purchaseOrders.poNumber }).from(purchaseOrders);
    const poNumber = computeNextPrefixedCode(
      existingPos.map((p) => p.poNumber),
      `BC-${new Date().getFullYear()}-`,
      4,
      0
    );
    const [created] = await db
      .insert(purchaseOrders)
      .values({
        poNumber,
        propertyId: Number(b.propertyId || 1),
        supplierName: String(b.supplierName),
        items,
        totalUsd: totalUsd.toFixed(2),
        status: 'demande',
      })
      .returning();
    await logAudit(req, 'CREATE', 'purchase_orders', created.id, `Bon de commande ${poNumber}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create PO failed:', error);
    res.status(500).json({ error: 'Erreur création bon de commande.' });
  }
});

// 12. Personnel & Ressources Humaines
adminRouter.get('/hr', requireModule('hr'), async (_req, res) => {
  const [empRows, attRows] = await Promise.all([
    db.select().from(employees).orderBy(employees.id),
    db.select().from(attendanceRecords).orderBy(desc(attendanceRecords.id)).limit(60),
  ]);
  res.json({ employees: empRows, attendance: attRows });
});

adminRouter.post('/hr/employees', requireModule('hr'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(employees)
      .values({
        propertyId: Number(b.propertyId || 1),
        fullName: String(b.fullName),
        roleTitle: String(b.roleTitle),
        department: String(b.department),
        contractType: String(b.contractType || 'CDI'),
        phone: String(b.phone),
        email: String(b.email),
        baseSalaryUsd: Number(b.baseSalaryUsd || 0).toFixed(2),
        bonusUsd: Number(b.bonusUsd || 0).toFixed(2),
        advanceUsd: Number(b.advanceUsd || 0).toFixed(2),
        schedule: String(b.schedule || '08h00 - 17h00'),
        status: String(b.status || 'actif'),
        hiredAt: String(b.hiredAt || new Date().toISOString().slice(0, 10)),
      })
      .returning();
    await logAudit(req, 'CREATE', 'employees', created.id, `Embauche employé : ${created.fullName}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create employee failed:', error);
    res.status(500).json({ error: 'Erreur enregistrement employé.' });
  }
});

adminRouter.post('/hr/attendance', requireModule('hr'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(attendanceRecords)
      .values({
        employeeId: Number(b.employeeId),
        workDate: String(b.workDate || new Date().toISOString().slice(0, 10)),
        status: String(b.status || 'present'),
        shift: String(b.shift || 'Matin'),
        notes: b.notes || '',
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Attendance failed:', error);
    res.status(500).json({ error: 'Erreur pointage présence.' });
  }
});

// 13. Publications, Catalogue Public, Galeries, Promotions & Avis
adminRouter.get('/publications', requireModule('publications'), async (_req, res) => {
  const [pubRows, promoRows, reviewRows, propRows, unitRows, restItemRows, restTableRows, settingsRows] =
    await Promise.all([
      db.select().from(publications).orderBy(desc(publications.id)),
      db.select().from(promotions).orderBy(desc(promotions.id)),
      db.select().from(reviews).orderBy(desc(reviews.id)),
      db.select().from(properties).orderBy(properties.id),
      db.select().from(units).orderBy(units.id),
      db.select().from(restaurantItems).orderBy(restaurantItems.id),
      db.select().from(restaurantTables).orderBy(restaurantTables.id),
      db.select().from(siteSettings).limit(1),
    ]);
  res.json({
    publications: pubRows,
    promotions: promoRows,
    reviews: reviewRows,
    properties: propRows,
    units: unitRows,
    restaurantItems: restItemRows,
    restaurantTables: restTableRows,
    settings: settingsRows[0] || null,
  });
});

adminRouter.patch('/publications/site-visuals', requireAnyModule('publications', 'settings'), async (req: AuthRequest, res) => {
  try {
    const b = req.body || {};
    const [existing] = await db.select().from(siteSettings).limit(1);
    if (!existing) return res.status(404).json({ error: 'Paramètres introuvables.' });

    const [updated] = await db
      .update(siteSettings)
      .set({
        heroImageUrl: sanitizeMediaUrl(b.heroImageUrl, existing.heroImageUrl),
        restaurantImageUrl: sanitizeMediaUrl(b.restaurantImageUrl, existing.restaurantImageUrl),
        logoUrl: sanitizeMediaUrl(b.logoUrl, existing.logoUrl),
        slogan: b.slogan ?? existing.slogan,
        description: b.description ?? existing.description,
        updatedAt: new Date(),
      })
      .where(eq(siteSettings.id, existing.id))
      .returning();
    await logAudit(req, 'UPDATE_SITE_VISUALS', 'site_settings', existing.id, 'Mise à jour des visuels publics');
    res.json(updated);
  } catch (error) {
    console.error('Update site visuals failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour visuels du site.' });
  }
});

adminRouter.post('/publications', requireModule('publications'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(publications)
      .values({
        title: String(b.title),
        category: String(b.category || 'hotel'),
        mediaType: b.mediaType === 'video' ? 'video' : 'image',
        mediaUrl: sanitizeMediaUrl(b.mediaUrl, '/src/assets/images/hero_musa_residence_1795730795673.jpg'),
        description: String(b.description || ''),
        displayedPriceUsd: b.displayedPriceUsd ? Number(b.displayedPriceUsd).toFixed(2) : null,
        isFeatured: Boolean(b.isFeatured),
        isPublished: b.isPublished !== false,
      })
      .returning();
    await logAudit(req, 'PUBLISH', 'publications', created.id, `Publication site public : ${created.title}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create publication failed:', error);
    res.status(500).json({ error: 'Erreur création publication.' });
  }
});

adminRouter.put('/publications/:id', requireModule('publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(publications).where(eq(publications.id, id));
    if (!existing) return res.status(404).json({ error: 'Publication introuvable.' });

    const [updated] = await db
      .update(publications)
      .set({
        title: b.title ?? existing.title,
        category: b.category ?? existing.category,
        mediaType: b.mediaType === 'video' ? 'video' : b.mediaType === 'image' ? 'image' : existing.mediaType,
        mediaUrl: sanitizeMediaUrl(b.mediaUrl, existing.mediaUrl),
        description: b.description ?? existing.description,
        displayedPriceUsd:
          b.displayedPriceUsd !== undefined && b.displayedPriceUsd !== '' && b.displayedPriceUsd !== null
            ? Number(b.displayedPriceUsd).toFixed(2)
            : existing.displayedPriceUsd,
        isPublished: b.isPublished !== undefined ? Boolean(b.isPublished) : existing.isPublished,
      })
      .where(eq(publications.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'publications', id, `Mise à jour publication : ${updated.title}`);
    res.json(updated);
  } catch (error) {
    console.error('Update publication failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour publication.' });
  }
});

adminRouter.patch('/publications/:id', requireModule('publications'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const [updated] = await db
    .update(publications)
    .set({ isPublished: Boolean(req.body.isPublished) })
    .where(eq(publications.id, id))
    .returning();
  res.json(updated);
});

adminRouter.delete('/publications/:id', requireModule('publications'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  await db.delete(publications).where(eq(publications.id, id));
  await logAudit(req, 'DELETE', 'publications', id, `Suppression publication #${id}`);
  res.json({ ok: true });
});

adminRouter.post('/promotions', requireModule('publications'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [created] = await db
      .insert(promotions)
      .values({
        title: String(b.title),
        code: String(b.code).toUpperCase(),
        discountPct: Number(b.discountPct || 10),
        description: String(b.description || ''),
        validFrom: String(b.validFrom || '2026-01-01'),
        validTo: String(b.validTo || '2026-12-31'),
        propertyId: b.propertyId ? Number(b.propertyId) : null,
        isActive: b.isActive !== false,
      })
      .returning();
    await logAudit(req, 'CREATE', 'promotions', created.id, `Promotion ${created.code} (-${created.discountPct}%)`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create promo failed:', error);
    res.status(500).json({ error: 'Erreur création promotion.' });
  }
});

adminRouter.put('/promotions/:id', requireModule('publications'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const [existing] = await db.select().from(promotions).where(eq(promotions.id, id));
    if (!existing) return res.status(404).json({ error: 'Promotion introuvable.' });

    const [updated] = await db
      .update(promotions)
      .set({
        title: b.title ?? existing.title,
        code: b.code ? String(b.code).toUpperCase() : existing.code,
        discountPct: Number(b.discountPct ?? existing.discountPct),
        description: b.description ?? existing.description,
        validFrom: b.validFrom ?? existing.validFrom,
        validTo: b.validTo ?? existing.validTo,
        isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
      })
      .where(eq(promotions.id, id))
      .returning();
    await logAudit(req, 'UPDATE', 'promotions', id, `Mise à jour promotion ${updated.code}`);
    res.json(updated);
  } catch (error) {
    console.error('Update promo failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour promotion.' });
  }
});

adminRouter.patch('/promotions/:id', requireModule('publications'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const [updated] = await db
    .update(promotions)
    .set({ isActive: Boolean(req.body.isActive) })
    .where(eq(promotions.id, id))
    .returning();
  await logAudit(req, 'UPDATE', 'promotions', id, `Promotion #${id} → ${updated?.isActive ? 'Active' : 'Inactive'}`);
  res.json(updated);
});

adminRouter.delete('/promotions/:id', requireModule('publications'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  await db.delete(promotions).where(eq(promotions.id, id));
  await logAudit(req, 'DELETE', 'promotions', id, `Suppression promotion #${id}`);
  res.json({ ok: true });
});

// 14. Utilisateurs & Rôles
adminRouter.get('/users', requireModule('users'), async (_req, res) => {
  const rows = await db.select().from(users).orderBy(users.id);
  res.json(
    rows.map((u) => ({
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      status: u.status,
      mfaEnabled: u.mfaEnabled,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    }))
  );
});

adminRouter.post('/users', requireModule('users'), async (req: AuthRequest, res) => {
  try {
    const { email, fullName, role } = req.body || {};
    if (!email) return res.status(400).json({ error: 'Adresse e-mail requise.' });
    const normalizedEmail = String(email).trim().toLowerCase();
    const [created] = await db
      .insert(users)
      .values({
        uid: `pending-${crypto.randomUUID()}`,
        email: normalizedEmail,
        fullName: String(fullName || normalizedEmail.split('@')[0]),
        role: String(role || 'receptionniste'),
        status: 'active',
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { fullName: String(fullName || normalizedEmail.split('@')[0]), role: String(role || 'receptionniste') },
      })
      .returning();
    await logAudit(req, 'UPSERT_USER', 'users', created.id, `Compte ${normalizedEmail} attribué au rôle ${created.role}`);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create user failed:', error);
    res.status(500).json({ error: 'Erreur création utilisateur.' });
  }
});

adminRouter.patch('/users/:id', requireModule('users'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { role, status, resetMfa } = req.body || {};
    const updates: Record<string, unknown> = {};
    if (role) updates.role = role as UserRole;
    if (status) updates.status = status;
    if (resetMfa) {
      updates.mfaEnabled = false;
      updates.mfaSecret = null;
    }
    const [updated] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    await logAudit(req, 'UPDATE_USER_ACCESS', 'users', id, `Modification accès utilisateur #${id}`);
    res.json(updated);
  } catch (error) {
    console.error('Update user failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour utilisateur.' });
  }
});

adminRouter.delete('/users/:id', requireModule('users'), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (req.appUser?.id === id) {
    return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte actif.' });
  }
  await db.delete(users).where(eq(users.id, id));
  await logAudit(req, 'DELETE', 'users', id, `Suppression compte utilisateur #${id}`);
  res.json({ ok: true });
});

// 15. Paramètres du site et de l'application
adminRouter.get('/settings', requireModule('settings'), async (_req, res) => {
  const [settingsRows, rateHistory] = await Promise.all([
    db.select().from(siteSettings).limit(1),
    db.select().from(exchangeRateHistory).orderBy(desc(exchangeRateHistory.id)).limit(20),
  ]);
  res.json({ settings: settingsRows[0] || null, rateHistory });
});

adminRouter.put('/settings', requireModule('settings'), async (req: AuthRequest, res) => {
  try {
    const b = req.body;
    const [existing] = await db.select().from(siteSettings).limit(1);
    if (!existing) return res.status(404).json({ error: 'Configuration introuvable.' });

    const newRate = Number(b.exchangeRateCdf ?? existing.exchangeRateCdf).toFixed(2);
    const [updated] = await db
      .update(siteSettings)
      .set({
        companyName: b.companyName ?? existing.companyName,
        slogan: b.slogan ?? existing.slogan,
        description: b.description ?? existing.description,
        whatsappNumber: String(b.whatsappNumber ?? existing.whatsappNumber).replace(/[^\d]/g, ''),
        contactEmail: b.contactEmail ?? existing.contactEmail,
        contactPhone: b.contactPhone ?? existing.contactPhone,
        address: b.address ?? existing.address,
        openingHours: b.openingHours ?? existing.openingHours,
        cancellationPolicy: b.cancellationPolicy ?? existing.cancellationPolicy,
        termsText: b.termsText ?? existing.termsText,
        privacyText: b.privacyText ?? existing.privacyText,
        seoTitle: b.seoTitle ?? existing.seoTitle,
        seoDescription: b.seoDescription ?? existing.seoDescription,
        exchangeRateCdf: newRate,
        taxRatePct: Number(b.taxRatePct ?? existing.taxRatePct).toFixed(2),
        invoicePrefix: b.invoicePrefix ?? existing.invoicePrefix,
        timezone: b.timezone ?? existing.timezone,
        dynamicPricingEnabled: Boolean(b.dynamicPricingEnabled ?? existing.dynamicPricingEnabled),
        updatedAt: new Date(),
      })
      .where(eq(siteSettings.id, existing.id))
      .returning();

    if (newRate !== existing.exchangeRateCdf) {
      await db.insert(exchangeRateHistory).values({
        currencyFrom: 'USD',
        currencyTo: 'CDF',
        rate: newRate,
        updatedBy: req.appUser!.email,
      });
    }

    await logAudit(req, 'UPDATE_SETTINGS', 'site_settings', existing.id, 'Mise à jour des paramètres globaux et taux USD/CDF');
    res.json(updated);
  } catch (error) {
    console.error('Update settings failed:', error);
    res.status(500).json({ error: 'Erreur mise à jour paramètres.' });
  }
});

// 16. Notifications
adminRouter.get('/notifications', async (_req, res) => {
  const rows = await db.select().from(notifications).orderBy(desc(notifications.id)).limit(40);
  res.json(rows);
});

adminRouter.patch('/notifications/:id/read', async (req, res) => {
  const id = Number(req.params.id);
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(eq(notifications.id, id))
    .returning();
  res.json(updated);
});

// 17. Journal d'Audit (Immuable — lecture seule)
adminRouter.get('/audit-logs', requireModule('audit'), async (_req, res) => {
  const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.id)).limit(150);
  res.json(rows);
});

// 18. Rapports & Sauvegardes Cloud Chiffrées (AES-256-GCM)
adminRouter.get('/reports', requireModule('reports'), async (_req, res) => {
  const [props, resList, payList, invList, restList, stockList, empList, maintList, settingsRows] = await Promise.all([
    db.select().from(properties),
    db.select().from(reservations),
    db.select().from(payments),
    db.select().from(invoices),
    db.select().from(restaurantOrders),
    db.select().from(stockItems),
    db.select().from(employees),
    db.select().from(maintenanceTickets),
    db.select().from(siteSettings).limit(1),
  ]);
  res.json({
    properties: props,
    reservations: resList,
    payments: payList,
    invoices: invList,
    restaurantOrders: restList,
    stockItems: stockList,
    employees: empList,
    maintenanceTickets: maintList,
    settings: settingsRows[0] || null,
  });
});

adminRouter.get('/backups', requireModule('backups'), async (_req, res) => {
  const rows = await db
    .select({
      id: encryptedBackups.id,
      backupRef: encryptedBackups.backupRef,
      createdBy: encryptedBackups.createdBy,
      algorithm: encryptedBackups.algorithm,
      checksumSha256: encryptedBackups.checksumSha256,
      recordCount: encryptedBackups.recordCount,
      createdAt: encryptedBackups.createdAt,
    })
    .from(encryptedBackups)
    .orderBy(desc(encryptedBackups.id));
  res.json(rows);
});

adminRouter.post('/backups', requireModule('backups'), async (req: AuthRequest, res) => {
  try {
    const [props, unitList, clientList, resList, invList, payList, empList, stockList] = await Promise.all([
      db.select().from(properties),
      db.select().from(units),
      db.select().from(clients),
      db.select().from(reservations),
      db.select().from(invoices),
      db.select().from(payments),
      db.select().from(employees),
      db.select().from(stockItems),
    ]);

    const snapshot = {
      exportedAt: new Date().toISOString(),
      properties: props,
      units: unitList,
      clients: clientList,
      reservations: resList,
      invoices: invList,
      payments: payList,
      employees: empList,
      stockItems: stockList,
    };

    const recordCount =
      props.length +
      unitList.length +
      clientList.length +
      resList.length +
      invList.length +
      payList.length +
      empList.length +
      stockList.length;

    const { encryptedPayload, checksumSha256 } = encryptBackupPayload(snapshot);
    const existingBackups = await db.select({ backupRef: encryptedBackups.backupRef }).from(encryptedBackups);
    const backupRef = computeNextPrefixedCode(
      existingBackups.map((bk) => bk.backupRef),
      `BKP-MUSA-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-`,
      3,
      0
    );

    const [created] = await db
      .insert(encryptedBackups)
      .values({
        backupRef,
        createdBy: req.appUser!.email,
        algorithm: 'AES-256-GCM',
        checksumSha256,
        recordCount,
        encryptedPayload,
      })
      .returning();

    await logAudit(req, 'CREATE_ENCRYPTED_BACKUP', 'encrypted_backups', created.id, `Sauvegarde chiffrée ${backupRef} (${recordCount} enregistrements)`);

    res.status(201).json({
      id: created.id,
      backupRef: created.backupRef,
      createdBy: created.createdBy,
      algorithm: created.algorithm,
      checksumSha256: created.checksumSha256,
      recordCount: created.recordCount,
      createdAt: created.createdAt,
    });
  } catch (error) {
    console.error('Backup creation failed:', error);
    res.status(500).json({ error: 'Erreur création sauvegarde chiffrée.' });
  }
});

adminRouter.get('/backups/:id/verify', requireModule('backups'), async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [bkp] = await db.select().from(encryptedBackups).where(eq(encryptedBackups.id, id));
    if (!bkp) return res.status(404).json({ error: 'Sauvegarde introuvable.' });
    const decrypted = decryptBackupPayload(bkp.encryptedPayload);
    await logAudit(req, 'VERIFY_BACKUP', 'encrypted_backups', id, `Vérification intégrité AES-256-GCM de ${bkp.backupRef}`);
    res.json({ backupRef: bkp.backupRef, checksumSha256: bkp.checksumSha256, snapshot: decrypted });
  } catch (error) {
    console.error('Backup verification failed:', error);
    res.status(500).json({ error: 'Échec de déchiffrement ou clé invalide.' });
  }
});
