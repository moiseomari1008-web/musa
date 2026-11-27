import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, X, Calendar, Users, Sparkles, Printer, Download } from 'lucide-react';
import { motion } from 'motion/react';
import type { Promotion, Reservation, SiteSettings, Unit } from '../../types/musa.ts';
import { exportInvoicePdf } from '../../lib/exportUtils.ts';
import { PrintableInvoiceSheet, triggerInvoicePrint } from '../InvoicePreview.tsx';

interface BookingModalProps {
  unit: Unit;
  settings: SiteSettings | null;
  promotions: Promotion[];
  initialCheckIn: string;
  initialCheckOut: string;
  initialAdults: number;
  initialChildren: number;
  onClose: () => void;
  onSuccessTrack: (ref: string, email: string) => void;
}

const EXTRA_SERVICES_CATALOG = [
  { name: 'Transfert VIP Aéroport', priceUsd: 65 },
  { name: 'Petit-déjeuner Gourmet', priceUsd: 25 },
  { name: 'Accès Spa & Hammam Privé', priceUsd: 45 },
  { name: 'Blanchisserie Express', priceUsd: 30 },
];

export function BookingModal({
  unit,
  settings,
  promotions,
  initialCheckIn,
  initialCheckOut,
  initialAdults,
  initialChildren,
  onClose,
  onSuccessTrack,
}: BookingModalProps) {
  const [checkInDate, setCheckInDate] = useState(initialCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(initialCheckOut);
  const [adults, setAdults] = useState(initialAdults);
  const [children, setChildren] = useState(initialChildren);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    reservation: Reservation;
    invoice: {
      invoiceNumber: string;
      clientName: string;
      createdAt: string;
      subtotalUsd: string;
      discountUsd: string;
      taxUsd: string;
      totalUsd: string;
      paidUsd: string;
      exchangeRate: string;
      items: Array<{ label: string; qty: number; unitPriceUsd: number; totalUsd: number }>;
    };
  } | null>(null);

  const nights = useMemo(() => {
    const d1 = new Date(checkInDate);
    const d2 = new Date(checkOutDate);
    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
    return Number.isFinite(diff) && diff > 0 ? diff : 0;
  }, [checkInDate, checkOutDate]);

  const calculation = useMemo(() => {
    let nightly = Number(unit.priceNightUsd);
    if (nights >= 30) nightly = Number(unit.priceMonthUsd) / 30;
    else if (nights >= 7) nightly = Number(unit.priceWeekUsd) / 7;

    const stayTotal = nightly * nights;
    const extras = selectedExtras.map((name) => {
      const found = EXTRA_SERVICES_CATALOG.find((s) => s.name === name)!;
      return { name: found.name, priceUsd: found.priceUsd, qty: 1 };
    });
    const extrasTotal = extras.reduce((a, b) => a + b.priceUsd * b.qty, 0);
    const matchedPromo = promotions.find(
      (p) => p.isActive && p.code.toUpperCase() === promoCode.trim().toUpperCase()
    );
    const discount = matchedPromo ? ((stayTotal + extrasTotal) * matchedPromo.discountPct) / 100 : 0;
    const taxRate = Number(settings?.taxRatePct ?? 16);
    const taxable = Math.max(0, stayTotal + extrasTotal - discount);
    const tax = (taxable * taxRate) / 100;
    const total = taxable + tax;
    const rateCdf = Number(settings?.exchangeRateCdf ?? 2850);

    return {
      nightly,
      stayTotal,
      extras,
      extrasTotal,
      discount,
      matchedPromo,
      tax,
      total,
      totalCdf: total * rateCdf,
    };
  }, [unit, nights, selectedExtras, promoCode, promotions, settings]);

  const toggleExtra = (name: string) => {
    setSelectedExtras((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (nights <= 0) {
      setError('Veuillez choisir une date de départ postérieure à la date d’arrivée.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unitId: unit.id,
          guestName,
          guestEmail,
          guestPhone,
          checkInDate,
          checkOutDate,
          adults,
          children,
          extraServices: calculation.extras,
          promoCode: promoCode.trim() || undefined,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Réservation impossible.');
      }
      setConfirmed({ reservation: data.reservation, invoice: data.invoice });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl my-8 max-h-[92vh] overflow-y-auto"
      >
        <div className="no-print flex items-start justify-between border-b border-stone-200 dark:border-zinc-800 pb-4 gap-3">
          <div>
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {unit.code} · {unit.category}
            </p>
            <h3 className="font-display text-2xl font-semibold text-stone-900 dark:text-zinc-100">
              {confirmed ? 'Réservation enregistrée & Facture' : `Réserver — ${unit.name}`}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {confirmed ? (
          <div className="mt-6 space-y-5">
            <div className="no-print rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-stone-900 dark:text-zinc-100">
                  Référence : <span className="font-mono-num">{confirmed.reservation.reference}</span>
                </p>
                <p className="text-sm text-stone-600 dark:text-zinc-300 mt-1">
                  Votre demande est enregistrée pour {confirmed.reservation.nights} nuit(s) du{' '}
                  {confirmed.reservation.checkInDate} au {confirmed.reservation.checkOutDate}.
                </p>
              </div>
            </div>

            <PrintableInvoiceSheet invoice={confirmed.invoice} settings={settings} />

            <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Retour au site</span>
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => triggerInvoicePrint()}
                  className="inline-flex items-center gap-2 rounded-lg bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 text-white px-4 py-2 text-sm font-semibold"
                >
                  <Printer className="h-4 w-4" />
                  <span>Imprimer la facture</span>
                </button>
                <button
                  type="button"
                  onClick={() => void exportInvoicePdf(confirmed.invoice, settings)}
                  className="inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-zinc-700 px-4 py-2 text-sm font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800"
                >
                  <Download className="h-4 w-4" />
                  <span>Télécharger PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSuccessTrack(confirmed.reservation.reference, confirmed.reservation.guestEmail);
                    onClose();
                  }}
                  className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-5 py-2 text-sm font-semibold"
                >
                  Suivre ma réservation
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Date d’arrivée
                </label>
                <div className="relative">
                  <Calendar className="h-4 w-4 absolute left-3 top-2.5 text-stone-400" />
                  <input
                    type="date"
                    required
                    value={checkInDate}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm text-stone-900 dark:text-zinc-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Date de départ
                </label>
                <div className="relative">
                  <Calendar className="h-4 w-4 absolute left-3 top-2.5 text-stone-400" />
                  <input
                    type="date"
                    required
                    value={checkOutDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm text-stone-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Nom complet
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Marie Kabila"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  placeholder="client@exemple.com"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Téléphone / WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+243 ..."
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Adultes (max {unit.capacityAdults})
                </label>
                <div className="relative">
                  <Users className="h-4 w-4 absolute left-3 top-2.5 text-stone-400" />
                  <input
                    type="number"
                    min={1}
                    max={unit.capacityAdults}
                    value={adults}
                    onChange={(e) => setAdults(Number(e.target.value))}
                    className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Enfants (max {unit.capacityChildren})
                </label>
                <input
                  type="number"
                  min={0}
                  max={unit.capacityChildren}
                  value={children}
                  onChange={(e) => setChildren(Number(e.target.value))}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Code Promotionnel
                </label>
                <input
                  type="text"
                  placeholder="Ex: MUSA15"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm uppercase"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-stone-600 dark:text-zinc-400 mb-2">
                Prestations & Services supplémentaires
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXTRA_SERVICES_CATALOG.map((srv) => {
                  const active = selectedExtras.includes(srv.name);
                  return (
                    <button
                      key={srv.name}
                      type="button"
                      onClick={() => toggleExtra(srv.name)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                          : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:bg-stone-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="font-medium">{srv.name}</span>
                      <span className="font-mono-num">+${srv.priceUsd}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Préférences ou demandes particulières
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Heure d'arrivée souhaitée, régime alimentaire, lit bébé..."
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600 dark:text-zinc-400">
                <span>
                  Hébergement ({nights} nuit{nights > 1 ? 's' : ''} × ${calculation.nightly.toFixed(2)})
                </span>
                <span className="font-mono-num">${calculation.stayTotal.toFixed(2)}</span>
              </div>
              {calculation.extrasTotal > 0 && (
                <div className="flex justify-between text-stone-600 dark:text-zinc-400">
                  <span>Services supplémentaires</span>
                  <span className="font-mono-num">${calculation.extrasTotal.toFixed(2)}</span>
                </div>
              )}
              {calculation.discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Remise ({calculation.matchedPromo?.code})</span>
                  <span className="font-mono-num">-${calculation.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-stone-600 dark:text-zinc-400">
                <span>Taxes ({settings?.taxRatePct || '16'}%)</span>
                <span className="font-mono-num">${calculation.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 dark:border-zinc-800 pt-2 font-semibold text-stone-900 dark:text-zinc-100">
                <span>Total estimé TTC</span>
                <div className="text-right">
                  <div className="font-mono-num text-base text-amber-700 dark:text-amber-400">
                    ${calculation.total.toFixed(2)}
                  </div>
                  <div className="font-mono-num text-xs text-stone-500">
                    ≈ {Math.round(calculation.totalCdf).toLocaleString('fr-FR')} CDF
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-200 dark:border-zinc-800">
              <span className="text-xs text-stone-500 dark:text-zinc-400 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                Sans création de compte obligatoire
              </span>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 px-4 py-2.5 text-sm font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Retour / Annuler</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white px-6 py-2.5 text-sm font-semibold transition-colors"
                >
                  {submitting ? 'Validation...' : 'Confirmer la réservation'}
                </button>
              </div>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
