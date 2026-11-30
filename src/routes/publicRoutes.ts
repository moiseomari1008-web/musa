import { Router } from 'express';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  auditLogs,
  clients,
  customFieldOptions,
  invoices,
  mediaAssets,
  notifications,
  promotions,
  properties,
  publications,
  reservations,
  restaurantItems,
  reviews,
  siteSettings,
  units,
} from '../db/schema.ts';
import { ensureSeedData } from '../db/seed.ts';
import { computeNextPrefixedCode } from '../lib/codeGenerator.ts';

export const publicRouter = Router();

function computeNights(checkIn: string, checkOut: string): number {
  const d1 = new Date(checkIn);
  const d2 = new Date(checkOut);
  const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
  return Number.isFinite(diff) && diff > 0 ? diff : 0;
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

const ALLOWED_MEDIA_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

publicRouter.get('/media/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).send('Identifiant média invalide.');
    }
    const [asset] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id));
    if (!asset || !ALLOWED_MEDIA_MIME.has(asset.mimeType)) {
      return res.status(404).send('Média introuvable.');
    }

    const buffer = Buffer.from(asset.dataBase64, 'base64');
    const total = buffer.length;
    res.setHeader('Content-Type', asset.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        if (start < total && end >= start) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          return res.send(buffer.subarray(start, end + 1));
        }
      }
    }

    res.setHeader('Content-Length', String(total));
    return res.send(buffer);
  } catch (error) {
    console.error('Public media fetch failed:', error);
    return res.status(500).send('Erreur lecture média.');
  }
});

publicRouter.get('/bootstrap', async (_req, res) => {
  try {
    await ensureSeedData();
    const [settingsList, propList, unitList, promoList, pubList, restList, reviewList] =
      await Promise.all([
        db.select().from(siteSettings).limit(1),
        db.select().from(properties).where(eq(properties.isActive, true)).orderBy(properties.id),
        db.select().from(units).where(eq(units.isPublished, true)).orderBy(units.id),
        db.select().from(promotions).where(eq(promotions.isActive, true)).orderBy(promotions.id),
        db.select().from(publications).where(eq(publications.isPublished, true)).orderBy(desc(publications.id)),
        db.select().from(restaurantItems).where(eq(restaurantItems.isPublished, true)).orderBy(restaurantItems.id),
        db.select().from(reviews).where(eq(reviews.isPublished, true)).orderBy(desc(reviews.id)),
      ]);

    const activePropIds = new Set(propList.map((p) => p.id));
    const activeUnits = unitList.filter((u) => activePropIds.has(u.propertyId));

    res.json({
      settings: settingsList[0] || null,
      properties: propList,
      units: activeUnits,
      promotions: promoList,
      publications: pubList,
      restaurantItems: restList,
      reviews: reviewList,
    });
  } catch (error) {
    console.error('Public bootstrap failed:', error);
    res.status(500).json({ error: 'Impossible de charger les données du site.' });
  }
});

publicRouter.get('/options', async (_req, res) => {
  try {
    await ensureSeedData();
    const rows = await db.select().from(customFieldOptions).orderBy(customFieldOptions.id);
    res.json({ options: rows });
  } catch (error) {
    console.error('Public options fetch failed:', error);
    res.status(500).json({ error: 'Impossible de charger les options personnalisées.' });
  }
});

publicRouter.get('/availability', async (req, res) => {
  try {
    await ensureSeedData();
    const checkIn = String(req.query.checkIn || '');
    const checkOut = String(req.query.checkOut || '');
    const propertyId = req.query.propertyId ? Number(req.query.propertyId) : null;
    const unitKind = req.query.unitKind ? String(req.query.unitKind) : null;
    const adults = req.query.adults ? Number(req.query.adults) : 1;
    const children = req.query.children ? Number(req.query.children) : 0;

    if (!checkIn || !checkOut || computeNights(checkIn, checkOut) <= 0) {
      return res.status(400).json({ error: 'Dates d’arrivée et de départ invalides.' });
    }

    const allUnits = await db.select().from(units).where(eq(units.isPublished, true));
    const activeReservations = await db
      .select()
      .from(reservations)
      .where(ne(reservations.status, 'annulee'));

    const availableUnits = allUnits.filter((u) => {
      if (u.status === 'en_maintenance' || u.status === 'indisponible') return false;
      if (propertyId && u.propertyId !== propertyId) return false;
      if (unitKind && unitKind !== 'all' && u.unitKind !== unitKind) return false;
      if (u.capacityAdults < adults) return false;
      if (u.capacityAdults + u.capacityChildren < adults + children) return false;

      const conflict = activeReservations.some(
        (r) => r.unitId === u.id && datesOverlap(checkIn, checkOut, r.checkInDate, r.checkOutDate)
      );
      return !conflict;
    });

    res.json({
      nights: computeNights(checkIn, checkOut),
      availableUnits,
    });
  } catch (error) {
    console.error('Availability check failed:', error);
    res.status(500).json({ error: 'Erreur lors de la vérification de disponibilité.' });
  }
});

publicRouter.post('/reservations', async (req, res) => {
  try {
    await ensureSeedData();
    const {
      unitId,
      guestName,
      guestEmail,
      guestPhone,
      checkInDate,
      checkOutDate,
      adults = 1,
      children = 0,
      extraServices = [],
      promoCode,
      notes,
    } = req.body || {};

    if (!unitId || !guestName || !guestEmail || !guestPhone || !checkInDate || !checkOutDate) {
      return res.status(400).json({ error: 'Veuillez renseigner tous les champs obligatoires.' });
    }

    const nights = computeNights(String(checkInDate), String(checkOutDate));
    if (nights <= 0) {
      return res.status(400).json({ error: 'La date de départ doit être postérieure à l’arrivée.' });
    }

    const unitRows = await db.select().from(units).where(eq(units.id, Number(unitId)));
    if (unitRows.length === 0) {
      return res.status(404).json({ error: 'Hébergement introuvable.' });
    }
    const unit = unitRows[0];

    if (unit.status === 'en_maintenance' || unit.status === 'indisponible') {
      return res.status(409).json({
        error: 'Cet hébergement est temporairement bloqué pour maintenance ou indisponibilité.',
      });
    }

    const activeRes = await db
      .select()
      .from(reservations)
      .where(and(eq(reservations.unitId, unit.id), ne(reservations.status, 'annulee')));

    const conflict = activeRes.find((r) =>
      datesOverlap(String(checkInDate), String(checkOutDate), r.checkInDate, r.checkOutDate)
    );
    if (conflict) {
      return res.status(409).json({
        error: `Conflit détecté : cet hébergement est déjà réservé du ${conflict.checkInDate} au ${conflict.checkOutDate}.`,
      });
    }

    const settingsRows = await db.select().from(siteSettings).limit(1);
    const settings = settingsRows[0];
    const taxRatePct = Number(settings?.taxRatePct ?? 16);
    const exchangeRate = Number(settings?.exchangeRateCdf ?? 2850);
    const invoicePrefix = settings?.invoicePrefix || 'FAC-MUSA-';

    // Calcul intelligent du tarif (tarif nuit, semaine ou mois selon durée)
    let effectiveNightly = Number(unit.priceNightUsd);
    if (nights >= 30) {
      effectiveNightly = Number(unit.priceMonthUsd) / 30;
    } else if (nights >= 7) {
      effectiveNightly = Number(unit.priceWeekUsd) / 7;
    }

    const staySubtotal = effectiveNightly * nights;
    const servicesList = Array.isArray(extraServices)
      ? extraServices.map((s: { name: string; priceUsd: number; qty?: number }) => ({
          name: String(s.name),
          priceUsd: Number(s.priceUsd) || 0,
          qty: Number(s.qty) || 1,
        }))
      : [];
    const servicesTotal = servicesList.reduce((acc, s) => acc + s.priceUsd * s.qty, 0);

    let discountUsd = 0;
    if (promoCode) {
      const promoRows = await db
        .select()
        .from(promotions)
        .where(and(eq(promotions.code, String(promoCode).trim().toUpperCase()), eq(promotions.isActive, true)));
      if (promoRows.length > 0) {
        discountUsd = ((staySubtotal + servicesTotal) * promoRows[0].discountPct) / 100;
      }
    }

    const taxableBase = Math.max(0, staySubtotal + servicesTotal - discountUsd);
    const taxUsd = (taxableBase * taxRatePct) / 100;
    const totalUsd = taxableBase + taxUsd;

    // Création / mise à jour fiche client CRM
    const normalizedEmail = String(guestEmail).trim().toLowerCase();
    const existingClients = await db
      .select()
      .from(clients)
      .where(eq(clients.email, normalizedEmail));

    let clientId: number;
    if (existingClients.length > 0) {
      clientId = existingClients[0].id;
      await db
        .update(clients)
        .set({
          fullName: String(guestName).trim(),
          phone: String(guestPhone).trim(),
          staysCount: existingClients[0].staysCount + 1,
        })
        .where(eq(clients.id, clientId));
    } else {
      const [newClient] = await db
        .insert(clients)
        .values({
          fullName: String(guestName).trim(),
          phone: String(guestPhone).trim(),
          whatsapp: String(guestPhone).replace(/[^\d]/g, ''),
          email: normalizedEmail,
          classification: 'standard',
          staysCount: 1,
          totalSpentUsd: '0.00',
        })
        .returning();
      clientId = newClient.id;
    }

    const year = new Date().getFullYear();
    const existingRefs = await db.select({ reference: reservations.reference }).from(reservations);
    const reference = computeNextPrefixedCode(
      existingRefs.map((r) => r.reference),
      `RES-MUSA-${year}-`,
      4,
      0
    );

    const [createdRes] = await db
      .insert(reservations)
      .values({
        reference,
        propertyId: unit.propertyId,
        unitId: unit.id,
        clientId,
        guestName: String(guestName).trim(),
        guestEmail: normalizedEmail,
        guestPhone: String(guestPhone).trim(),
        bookingType: 'individuelle',
        source: 'site_web',
        checkInDate: String(checkInDate),
        checkOutDate: String(checkOutDate),
        nights,
        adults: Number(adults),
        children: Number(children),
        extraServices: servicesList,
        nightlyRateUsd: effectiveNightly.toFixed(2),
        subtotalUsd: (staySubtotal + servicesTotal).toFixed(2),
        discountUsd: discountUsd.toFixed(2),
        taxUsd: taxUsd.toFixed(2),
        totalUsd: totalUsd.toFixed(2),
        paidUsd: '0.00',
        status: 'en_attente',
        notes: notes ? String(notes) : 'Réservation effectuée depuis le site vitrine public.',
      })
      .returning();

    const existingInvNums = await db.select({ invoiceNumber: invoices.invoiceNumber }).from(invoices);
    const invoiceNumber = computeNextPrefixedCode(
      existingInvNums.map((i) => i.invoiceNumber),
      `${invoicePrefix}${year}-`,
      4,
      0
    );
    const invoiceItems = [
      {
        label: `${unit.name} (${nights} nuit${nights > 1 ? 's' : ''})`,
        qty: nights,
        unitPriceUsd: Number(effectiveNightly.toFixed(2)),
        totalUsd: Number(staySubtotal.toFixed(2)),
      },
      ...servicesList.map((s) => ({
        label: s.name,
        qty: s.qty,
        unitPriceUsd: s.priceUsd,
        totalUsd: Number((s.priceUsd * s.qty).toFixed(2)),
      })),
    ];

    const [createdInvoice] = await db
      .insert(invoices)
      .values({
        invoiceNumber,
        reservationId: createdRes.id,
        clientId,
        propertyId: unit.propertyId,
        clientName: createdRes.guestName,
        motif: 'Location hébergement / Séjour',
        staysCount: nights,
        notes: notes ? String(notes) : '',
        subtotalUsd: createdRes.subtotalUsd,
        discountUsd: createdRes.discountUsd,
        taxUsd: createdRes.taxUsd,
        totalUsd: createdRes.totalUsd,
        paidUsd: '0.00',
        currency: 'USD',
        exchangeRate: exchangeRate.toFixed(2),
        status: 'partielle',
        items: invoiceItems,
      })
      .returning();

    await db.insert(notifications).values({
      type: 'reservation',
      title: 'Nouvelle réservation en ligne',
      message: `${createdRes.guestName} a réservé ${unit.name} du ${checkInDate} au ${checkOutDate} (${reference}).`,
      severity: 'info',
      targetRole: 'receptionniste',
    });

    await db.insert(auditLogs).values({
      actorEmail: normalizedEmail,
      actorRole: 'client_public',
      action: 'CREATE_PUBLIC_RESERVATION',
      entity: 'reservations',
      entityId: String(createdRes.id),
      details: `Réservation ${reference} créée pour ${unit.name} (${totalUsd.toFixed(2)} USD)`,
    });

    res.status(201).json({
      reservation: createdRes,
      invoice: createdInvoice,
      unit,
    });
  } catch (error) {
    console.error('Public reservation failed:', error);
    res.status(500).json({ error: 'Erreur lors de la création de la réservation.' });
  }
});

publicRouter.get('/reservations/track', async (req, res) => {
  try {
    await ensureSeedData();
    const reference = String(req.query.reference || '').trim().toUpperCase();
    const email = String(req.query.email || '').trim().toLowerCase();

    if (!reference && !email) {
      return res.status(400).json({ error: 'Veuillez fournir une référence ou une adresse e-mail.' });
    }

    let matched = [];
    if (reference) {
      matched = await db
        .select()
        .from(reservations)
        .where(eq(reservations.reference, reference))
        .orderBy(desc(reservations.id));
    } else {
      matched = await db
        .select()
        .from(reservations)
        .where(eq(reservations.guestEmail, email))
        .orderBy(desc(reservations.id));
    }

    if (reference && email) {
      matched = matched.filter((r) => r.guestEmail.toLowerCase() === email);
    }

    const allUnits = await db.select().from(units);
    const allProps = await db.select().from(properties);
    const allInvoices = await db.select().from(invoices);

    const enriched = matched.map((r) => ({
      ...r,
      unit: allUnits.find((u) => u.id === r.unitId) || null,
      property: allProps.find((p) => p.id === r.propertyId) || null,
      invoice: allInvoices.find((i) => i.reservationId === r.id) || null,
    }));

    res.json({ reservations: enriched });
  } catch (error) {
    console.error('Track reservation failed:', error);
    res.status(500).json({ error: 'Erreur lors du suivi de réservation.' });
  }
});

publicRouter.post('/contact', async (req, res) => {
  try {
    await ensureSeedData();
    const { name, email, phone, subject, message } = req.body || {};
    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Nom, e-mail et message sont requis.' });
    }

    await db.insert(notifications).values({
      type: 'demande_client',
      title: `Demande client : ${String(subject || 'Renseignements')}`,
      message: `${name} (${email}${phone ? `, ${phone}` : ''}) : ${String(message).slice(0, 220)}`,
      severity: 'info',
      targetRole: 'receptionniste',
    });

    await db.insert(auditLogs).values({
      actorEmail: String(email),
      actorRole: 'visiteur',
      action: 'PUBLIC_CONTACT_MESSAGE',
      entity: 'notifications',
      details: `Message reçu de ${name} — ${String(subject || 'Contact général')}`,
    });

    res.status(201).json({ ok: true, message: 'Votre demande a été transmise à notre conciergerie.' });
  } catch (error) {
    console.error('Contact form failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer votre message.' });
  }
});
