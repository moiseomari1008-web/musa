import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, FilePlus2, Plus, Printer, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { exportInvoicePdf, exportTableToPdf, exportToExcel } from '../../lib/exportUtils.ts';
import type { CashRegister, Client, Invoice, Payment, Property, SiteSettings, Unit } from '../../types/musa.ts';
import { ComboSelect } from '../ComboSelect.tsx';
import { InvoicePreviewModal } from '../InvoicePreview.tsx';

interface BillingData {
  invoices: Invoice[];
  cashRegisters: CashRegister[];
  payments: Payment[];
  clients?: Client[];
  units?: Unit[];
  properties?: Property[];
  exchangeRateCdf: number;
  settings?: SiteSettings | null;
}

const DEFAULT_BILLING_MOTIFS = [
  { value: 'Location hébergement / Séjour', label: 'Location hébergement / Séjour' },
  { value: 'Prolongation de séjour', label: 'Prolongation de séjour' },
  { value: 'Location salle / événement', label: 'Location salle / événement' },
  { value: 'Restauration & Room Service', label: 'Restauration & Room Service' },
  { value: 'Caution / Dépôt de garantie', label: 'Caution / Dépôt de garantie' },
  { value: 'Frais de service / Conciergerie', label: 'Frais de service / Conciergerie' },
];

const DEFAULT_PAYMENT_METHODS = [
  { value: 'especes', label: 'Espèces' },
  { value: 'carte_bancaire', label: 'Carte Bancaire' },
  { value: 'mobile_money', label: 'Mobile Money' },
  { value: 'virement', label: 'Virement Bancaire' },
];

const DEFAULT_CURRENCIES = [
  { value: 'USD', label: 'USD ($)' },
  { value: 'CDF', label: 'CDF (Francs Congolais)' },
];

const DEFAULT_OPERATION_TYPES = [
  { value: 'paiement', label: 'Paiement complet / partiel' },
  { value: 'avance', label: 'Avance / Acompte' },
  { value: 'remboursement', label: 'Remboursement' },
];

export function BillingPaymentsView({ mode }: { mode: 'billing' | 'payments' }) {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<BillingData | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [filterMethod, setFilterMethod] = useState('all');
  const [filterCurrency, setFilterCurrency] = useState('all');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [payModalInv, setPayModalInv] = useState<Invoice | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    currency: 'USD' as string,
    method: 'carte_bancaire',
    operationType: 'paiement',
    notes: '',
  });

  const [showOpenCashModal, setShowOpenCashModal] = useState(false);
  const [cashForm, setCashForm] = useState({
    propertyId: 1,
    openingBalanceUsd: '1000',
    openingBalanceCdf: '2850000',
    notes: '',
  });

  const [showDirectInvoiceModal, setShowDirectInvoiceModal] = useState(false);
  const [directForm, setDirectForm] = useState({
    clientId: '',
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    propertyId: 1,
    unitId: '',
    unitLabel: '',
    motif: 'Location hébergement / Séjour',
    staysCount: 1,
    unitPriceUsd: '180',
    discountUsd: '0',
    applyTax: true,
    notes: '',
    collectNow: true,
    paidAmount: '',
    currency: 'USD',
    method: 'especes',
  });

  const load = async () => {
    const b = await apiFetch<BillingData>('/api/admin/billing');
    setData(b);
    if (b.properties && b.properties.length > 0) {
      setProperties(b.properties);
    } else {
      const p = await apiFetch<Property[]>('/api/admin/properties').catch(() => [] as Property[]);
      setProperties(p);
    }
    if (b.clients) setClients(b.clients);
    if (b.units) setUnits(b.units);
  };

  useEffect(() => {
    load();
  }, []);

  const taxRatePct = Number(data?.settings?.taxRatePct ?? 16);
  const exchangeRate = Number(data?.exchangeRateCdf ?? 2850);

  const directTotals = useMemo(() => {
    const qty = Math.max(1, Number(directForm.staysCount) || 1);
    const unitPrice = Math.max(0, Number(directForm.unitPriceUsd) || 0);
    const discount = Math.max(0, Number(directForm.discountUsd) || 0);
    const subtotal = qty * unitPrice;
    const base = Math.max(0, subtotal - discount);
    const tax = directForm.applyTax ? (base * taxRatePct) / 100 : 0;
    const total = base + tax;
    return {
      subtotal,
      tax,
      total,
      totalCdf: Math.round(total * exchangeRate),
    };
  }, [directForm.staysCount, directForm.unitPriceUsd, directForm.discountUsd, directForm.applyTax, taxRatePct, exchangeRate]);

  const openDirectInvoiceModal = () => {
    setError(null);
    const defaultPropId = properties[0]?.id || 1;
    const defaultUnit = units.find((u) => u.propertyId === defaultPropId) || units[0];
    const defaultPrice = defaultUnit ? Number(defaultUnit.priceNightUsd) : 180;
    const defaultTotal = defaultPrice * (1 + taxRatePct / 100);
    setDirectForm({
      clientId: '',
      clientName: '',
      clientPhone: '',
      clientEmail: '',
      propertyId: defaultPropId,
      unitId: defaultUnit ? String(defaultUnit.id) : '',
      unitLabel: defaultUnit ? `${defaultUnit.code} · ${defaultUnit.name}` : '',
      motif: 'Location hébergement / Séjour',
      staysCount: 1,
      unitPriceUsd: String(defaultPrice),
      discountUsd: '0',
      applyTax: true,
      notes: '',
      collectNow: true,
      paidAmount: defaultTotal.toFixed(2),
      currency: 'USD',
      method: 'especes',
    });
    setShowDirectInvoiceModal(true);
  };

  const handleCreateDirectInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const activeRegister = data?.cashRegisters.find((r) => r.status === 'ouverte');
      const res = await apiFetch<{ invoice: Invoice }>('/api/admin/invoices', {
        method: 'POST',
        body: JSON.stringify({
          clientId: directForm.clientId ? Number(directForm.clientId) : null,
          clientName: directForm.clientName,
          clientPhone: directForm.clientPhone,
          clientEmail: directForm.clientEmail,
          propertyId: directForm.propertyId,
          unitId: directForm.unitId ? Number(directForm.unitId) : null,
          unitLabel: directForm.unitLabel,
          motif: directForm.motif,
          staysCount: directForm.staysCount,
          unitPriceUsd: Number(directForm.unitPriceUsd),
          discountUsd: Number(directForm.discountUsd || 0),
          applyTax: directForm.applyTax,
          notes: directForm.notes,
          collectNow: directForm.collectNow,
          paidAmount: directForm.collectNow ? Number(directForm.paidAmount || directTotals.total) : 0,
          currency: directForm.currency,
          method: directForm.method,
          cashRegisterId: activeRegister?.id || null,
        }),
      });
      setShowDirectInvoiceModal(false);
      setFeedback(`Facture ${res.invoice.invoiceNumber} créée pour ${res.invoice.clientName}.`);
      await load();
      setPreviewInvoice(res.invoice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la facturation directe.');
    }
  };

  const handleOpenCash = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/cash-registers/open', {
      method: 'POST',
      body: JSON.stringify(cashForm),
    });
    setShowOpenCashModal(false);
    setFeedback('Caisse ouverte avec succès.');
    await load();
  };

  const handleCloseCash = async (reg: CashRegister) => {
    if (!window.confirm(`Clôturer la caisse #${reg.id} ?`)) return;
    await apiFetch(`/api/admin/cash-registers/${reg.id}/close`, {
      method: 'POST',
      body: JSON.stringify({
        closingBalanceUsd: reg.openingBalanceUsd,
        closingBalanceCdf: reg.openingBalanceCdf,
      }),
    });
    setFeedback(`Caisse #${reg.id} clôturée.`);
    await load();
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalInv) return;
    const activeRegister = data?.cashRegisters.find((r) => r.status === 'ouverte');
    await apiFetch('/api/admin/payments', {
      method: 'POST',
      body: JSON.stringify({
        invoiceId: payModalInv.id,
        reservationId: payModalInv.reservationId,
        clientId: payModalInv.clientId,
        propertyId: payModalInv.propertyId,
        cashRegisterId: activeRegister?.id || null,
        clientName: payModalInv.clientName,
        ...payForm,
      }),
    });
    setPayModalInv(null);
    setFeedback('Opération financière enregistrée et trace comptable générée.');
    await load();
  };

  const filteredPayments = useMemo(() => {
    if (!data) return [];
    return data.payments.filter((p) => {
      if (filterMethod !== 'all' && p.method !== filterMethod) return false;
      if (filterCurrency !== 'all' && p.currency !== filterCurrency) return false;
      return true;
    });
  }, [data, filterMethod, filterCurrency]);

  const clientOptions = useMemo(
    () =>
      clients.map((c) => ({
        value: String(c.id),
        label: c.fullName,
        sublabel: `${c.phone} · ${c.email}`,
      })),
    [clients]
  );

  const unitOptions = useMemo(() => {
    const filtered = units.filter((u) => !directForm.propertyId || u.propertyId === directForm.propertyId);
    const list = filtered.length > 0 ? filtered : units;
    return list.map((u) => ({
      value: String(u.id),
      label: `${u.code} · ${u.name}`,
      sublabel: `$${Number(u.priceNightUsd).toFixed(0)}/nuit · ${u.unitKind}`,
    }));
  }, [units, directForm.propertyId]);

  const propertyOptions = useMemo(
    () => properties.map((p) => ({ value: String(p.id), label: p.name })),
    [properties]
  );

  if (!data) return <div className="h-64 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            {mode === 'billing' ? 'Facturation & Caisse Multidevise (USD / CDF)' : 'Historique des Paiements'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Taux de change actif :{' '}
            <span className="font-mono-num font-semibold">
              1 USD = {data.exchangeRateCdf.toLocaleString('fr-FR')} CDF
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {mode === 'billing' ? (
            <>
              <button
                type="button"
                onClick={openDirectInvoiceModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 dark:hover:bg-zinc-700 text-white px-4 py-2 text-xs font-semibold"
              >
                <FilePlus2 className="h-4 w-4 text-amber-400" /> Nouvelle facture / Séjour direct
              </button>
              <button
                type="button"
                onClick={() => setShowOpenCashModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" /> Ouvrir une caisse
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  exportToExcel('historique_paiements_musa', 'Paiements', filteredPayments as unknown as Record<string, unknown>[])
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" /> Export Excel
              </button>
              <button
                type="button"
                onClick={() =>
                  void exportTableToPdf(
                    'Historique des Paiements',
                    'Transactions USD et CDF validées',
                    ['Réf', 'Client', 'Montant', 'Devise', 'Éq. USD', 'Mode', 'Opération'],
                    filteredPayments.map((p) => [
                      p.transactionRef,
                      p.clientName,
                      p.amount,
                      p.currency,
                      `$${p.amountUsdEquivalent}`,
                      p.method,
                      p.operationType,
                    ]),
                    'paiements_musa_apparte',
                    data.settings
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 dark:bg-amber-600 text-white px-3 py-2 text-xs font-semibold"
              >
                <Printer className="h-3.5 w-3.5" /> Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {mode === 'billing' ? (
        <>
          {/* CAISSES OUVERTES / FERMEES */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.cashRegisters.slice(0, 3).map((reg) => (
              <div
                key={reg.id}
                className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Caisse #{reg.id}</span>
                    <span className={reg.status === 'ouverte' ? 'text-emerald-600 font-semibold' : 'text-stone-500'}>
                      {reg.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 mt-1">Ouverte par : {reg.openedByName}</p>
                  <p className="font-mono-num text-sm font-semibold mt-2">
                    Solde initial : ${Number(reg.openingBalanceUsd).toFixed(2)} ·{' '}
                    {Number(reg.openingBalanceCdf).toLocaleString('fr-FR')} CDF
                  </p>
                </div>
                {reg.status === 'ouverte' && (
                  <button
                    type="button"
                    onClick={() => handleCloseCash(reg)}
                    className="rounded-lg border border-stone-300 dark:border-zinc-700 py-1.5 text-xs font-medium hover:bg-stone-50 dark:hover:bg-zinc-800"
                  >
                    Clôturer la caisse
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* FACTURES */}
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">N° Facture, Client & Motif</th>
                  <th className="px-4 py-3 font-medium text-right">Séjours</th>
                  <th className="px-4 py-3 font-medium text-right">Total TTC ($)</th>
                  <th className="px-4 py-3 font-medium text-right">Payé ($)</th>
                  <th className="px-4 py-3 font-medium text-right">Reste dû ($)</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {data.invoices.map((inv) => {
                  const remaining = Math.max(0, Number(inv.totalUsd) - Number(inv.paidUsd));
                  return (
                    <tr key={inv.id}>
                      <td className="px-4 py-3">
                        <div className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                          {inv.invoiceNumber}
                        </div>
                        <div className="text-stone-800 dark:text-zinc-200 font-medium">{inv.clientName}</div>
                        <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                          {inv.motif || 'Location hébergement / Séjour'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num">
                        {inv.staysCount || 1} séjour(s)
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num font-semibold">
                        ${Number(inv.totalUsd).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-emerald-600">
                        ${Number(inv.paidUsd).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-red-600">
                        ${remaining.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 uppercase font-semibold">{inv.status}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          className="inline-flex items-center gap-1 rounded-md border border-stone-300 dark:border-zinc-700 px-2 py-1 text-stone-700 dark:text-zinc-200 hover:bg-stone-50 dark:hover:bg-zinc-800"
                        >
                          <Eye className="h-3 w-3" /> Visualiser / Imprimer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPayModalInv(inv);
                            setPayForm({
                              amount: remaining > 0 ? remaining.toFixed(2) : '50.00',
                              currency: 'USD',
                              method: 'carte_bancaire',
                              operationType: 'paiement',
                              notes: inv.motif || 'Règlement séjour',
                            });
                          }}
                          className="text-amber-700 dark:text-amber-400 font-semibold hover:underline"
                        >
                          Encaisser / Rembourser
                        </button>
                        <button
                          type="button"
                          onClick={() => void exportInvoicePdf(inv, data.settings)}
                          className="text-stone-600 dark:text-zinc-300 hover:underline"
                        >
                          PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="w-60">
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Filtrer par mode de paiement
              </label>
              <ComboSelect
                size="sm"
                fieldKey="payment_method"
                value={filterMethod}
                onChange={(val) => setFilterMethod(val)}
                options={[{ value: 'all', label: 'Tous modes de paiement' }, ...DEFAULT_PAYMENT_METHODS]}
                placeholder="Choisir ou saisir un mode..."
              />
            </div>
            <div className="w-60">
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Filtrer par devise
              </label>
              <ComboSelect
                size="sm"
                fieldKey="payment_currency"
                value={filterCurrency}
                onChange={(val) => setFilterCurrency(val)}
                options={[
                  { value: 'all', label: 'Toutes devises (USD & CDF)' },
                  { value: 'USD', label: 'USD uniquement' },
                  { value: 'CDF', label: 'CDF uniquement' },
                ]}
                placeholder="Choisir ou saisir une devise..."
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Référence & Date</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium text-right">Montant Saisi</th>
                  <th className="px-4 py-3 font-medium text-right">Équivalent USD</th>
                  <th className="px-4 py-3 font-medium">Mode / Opération</th>
                  <th className="px-4 py-3 font-medium">Caissier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono-num">
                      <div className="font-semibold">{p.transactionRef}</div>
                      <div className="text-stone-500">{new Date(p.paidAt).toLocaleString('fr-FR')}</div>
                    </td>
                    <td className="px-4 py-3 font-medium">{p.clientName}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold">
                      {Number(p.amount).toLocaleString('fr-FR')} {p.currency}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-emerald-600">
                      ${Number(p.amountUsdEquivalent).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 capitalize">
                      {p.method.replace('_', ' ')} · {p.operationType}
                    </td>
                    <td className="px-4 py-3 text-stone-500">{p.recordedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL FACTURATION DIRECTE / CLIENT SANS RÉSERVATION PRÉALABLE */}
      {showDirectInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateDirectInvoice}
            className="w-full max-w-2xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 my-8 max-h-[92vh] overflow-y-auto text-xs"
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-3">
              <div>
                <h3 className="font-display text-2xl font-semibold">
                  Enregistrer une facturation directe (Client sur place)
                </h3>
                <p className="text-stone-500 dark:text-zinc-400 mt-0.5">
                  Renseignez le motif, le client, l’hébergement et le nombre de séjours avant d’encaisser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectInvoiceModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Motif de la facturation
                </label>
                <ComboSelect
                  required
                  fieldKey="billing_motif"
                  value={directForm.motif}
                  onChange={(val) => setDirectForm((prev) => ({ ...prev, motif: val }))}
                  options={DEFAULT_BILLING_MOTIFS}
                  placeholder="Sélectionner ou saisir le motif..."
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Nom du client (existant ou nouveau)
                </label>
                <ComboSelect
                  required
                  value={directForm.clientId || directForm.clientName}
                  options={clientOptions}
                  placeholder="Sélectionner ou saisir le nom du client..."
                  onCreateOption={(typedName) => {
                    setDirectForm((prev) => ({
                      ...prev,
                      clientId: '',
                      clientName: typedName,
                    }));
                    return { value: typedName, label: typedName };
                  }}
                  onChange={(val, opt) => {
                    const matched = clients.find((c) => String(c.id) === val);
                    if (matched) {
                      setDirectForm((prev) => ({
                        ...prev,
                        clientId: String(matched.id),
                        clientName: matched.fullName,
                        clientPhone: matched.phone,
                        clientEmail: matched.email,
                      }));
                    } else {
                      setDirectForm((prev) => ({
                        ...prev,
                        clientId: '',
                        clientName: opt?.label || val,
                      }));
                    }
                  }}
                />
              </div>
            </div>

            {!directForm.clientId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950/60 p-3">
                <div>
                  <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                    Téléphone du client
                  </label>
                  <input
                    type="tel"
                    placeholder="+243 ..."
                    value={directForm.clientPhone}
                    onChange={(e) => setDirectForm((prev) => ({ ...prev, clientPhone: e.target.value }))}
                    className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                    E-mail du client (optionnel)
                  </label>
                  <input
                    type="email"
                    placeholder="client@exemple.com"
                    value={directForm.clientEmail}
                    onChange={(e) => setDirectForm((prev) => ({ ...prev, clientEmail: e.target.value }))}
                    className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Établissement
                </label>
                <ComboSelect
                  allowCreate={false}
                  value={String(directForm.propertyId)}
                  options={propertyOptions}
                  placeholder="Sélectionner un établissement..."
                  onChange={(val) => setDirectForm((prev) => ({ ...prev, propertyId: Number(val) || 1 }))}
                />
              </div>

              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Hébergement / Logement concerné
                </label>
                <ComboSelect
                  fieldKey="billing_unit_custom"
                  value={directForm.unitId || directForm.unitLabel}
                  options={unitOptions}
                  placeholder="Sélectionner ou saisir un logement..."
                  onChange={(val, opt) => {
                    const matched = units.find((u) => String(u.id) === val);
                    if (matched) {
                      const nextPrice = Number(matched.priceNightUsd);
                      const qty = Math.max(1, Number(directForm.staysCount) || 1);
                      const nextTotal =
                        Math.max(0, nextPrice * qty - Number(directForm.discountUsd || 0)) *
                        (directForm.applyTax ? 1 + taxRatePct / 100 : 1);
                      setDirectForm((prev) => ({
                        ...prev,
                        propertyId: matched.propertyId,
                        unitId: String(matched.id),
                        unitLabel: `${matched.code} · ${matched.name}`,
                        unitPriceUsd: String(nextPrice),
                        paidAmount: prev.collectNow ? nextTotal.toFixed(2) : prev.paidAmount,
                      }));
                    } else {
                      setDirectForm((prev) => ({
                        ...prev,
                        unitId: '',
                        unitLabel: opt?.label || val,
                      }));
                    }
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Nombre de séjours (nuits)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={directForm.staysCount}
                  onChange={(e) => {
                    const nextQty = Math.max(1, Number(e.target.value) || 1);
                    setDirectForm((prev) => ({ ...prev, staysCount: nextQty }));
                  }}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Tarif par séjour (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={directForm.unitPriceUsd}
                  onChange={(e) => setDirectForm((prev) => ({ ...prev, unitPriceUsd: e.target.value }))}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Remise éventuelle (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={directForm.discountUsd}
                  onChange={(e) => setDirectForm((prev) => ({ ...prev, discountUsd: e.target.value }))}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/25 p-3.5">
              <div className="space-y-0.5">
                <p className="text-stone-600 dark:text-zinc-300">
                  Sous-total : <span className="font-mono-num font-semibold">${directTotals.subtotal.toFixed(2)}</span> ·
                  Taxes ({directForm.applyTax ? `${taxRatePct}%` : '0%'}) :{' '}
                  <span className="font-mono-num font-semibold">${directTotals.tax.toFixed(2)}</span>
                </p>
                <label className="inline-flex items-center gap-2 text-xs text-stone-600 dark:text-zinc-300 pt-1">
                  <input
                    type="checkbox"
                    checked={directForm.applyTax}
                    onChange={(e) => setDirectForm((prev) => ({ ...prev, applyTax: e.target.checked }))}
                  />
                  <span>Appliquer la TVA ({taxRatePct}%)</span>
                </label>
              </div>
              <div className="text-right">
                <p className="text-xs text-stone-500">Total TTC à facturer</p>
                <p className="font-mono-num text-xl font-bold text-amber-700 dark:text-amber-400">
                  ${directTotals.total.toFixed(2)}
                </p>
                <p className="font-mono-num text-[11px] text-stone-500">
                  ≈ {directTotals.totalCdf.toLocaleString('fr-FR')} CDF
                </p>
              </div>
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Modalités & observations de séjour
              </label>
              <input
                type="text"
                placeholder="Ex: Arrivée directe réception, pièce d’identité vérifiée, petit-déjeuner inclus..."
                value={directForm.notes}
                onChange={(e) => setDirectForm((prev) => ({ ...prev, notes: e.target.value }))}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-3.5 space-y-3">
              <label className="flex items-center justify-between gap-2 font-semibold text-stone-800 dark:text-zinc-200">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={directForm.collectNow}
                    onChange={(e) =>
                      setDirectForm((prev) => ({
                        ...prev,
                        collectNow: e.target.checked,
                        paidAmount: e.target.checked
                          ? prev.currency === 'CDF'
                            ? String(directTotals.totalCdf)
                            : directTotals.total.toFixed(2)
                          : '',
                      }))
                    }
                  />
                  <span>Encaisser le paiement immédiatement après validation</span>
                </span>
              </label>

              {directForm.collectNow && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Devise</label>
                    <ComboSelect
                      fieldKey="payment_currency"
                      value={directForm.currency}
                      options={DEFAULT_CURRENCIES}
                      onChange={(val) =>
                        setDirectForm((prev) => ({
                          ...prev,
                          currency: val,
                          paidAmount:
                            val === 'CDF' ? String(directTotals.totalCdf) : directTotals.total.toFixed(2),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                      Mode de paiement
                    </label>
                    <ComboSelect
                      fieldKey="payment_method"
                      value={directForm.method}
                      options={DEFAULT_PAYMENT_METHODS}
                      onChange={(val) => setDirectForm((prev) => ({ ...prev, method: val }))}
                    />
                  </div>
                  <div>
                    <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                      Montant encaissé ({directForm.currency})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={directForm.paidAmount}
                      onChange={(e) => setDirectForm((prev) => ({ ...prev, paidAmount: e.target.value }))}
                      className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDirectInvoiceModal(false)}
                className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-5 py-2 text-xs rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold">
                {directForm.collectNow ? 'Créer la facture & Encaisser' : 'Enregistrer la facture'}
              </button>
            </div>
          </form>
        </div>
      )}

      {payModalInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
          >
            <h3 className="font-display text-2xl font-semibold">
              Opération — {payModalInv.invoiceNumber}
            </h3>

            <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950/60 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-stone-500">Client :</span>
                <span className="font-semibold text-stone-900 dark:text-zinc-100">{payModalInv.clientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Motif :</span>
                <span className="font-medium text-stone-800 dark:text-zinc-200">
                  {payModalInv.motif || 'Location hébergement / Séjour'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Nombre de séjours :</span>
                <span className="font-mono-num font-semibold">{payModalInv.staysCount || 1} séjour(s)</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 dark:border-zinc-800 pt-1 mt-1">
                <span className="text-stone-500">Reste à régler :</span>
                <span className="font-mono-num font-bold text-amber-700 dark:text-amber-400">
                  ${Math.max(0, Number(payModalInv.totalUsd) - Number(payModalInv.paidUsd)).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Type d’opération
                </label>
                <ComboSelect
                  fieldKey="payment_operation_type"
                  value={payForm.operationType}
                  onChange={(val) => setPayForm({ ...payForm, operationType: val })}
                  options={DEFAULT_OPERATION_TYPES}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Devise de règlement
                </label>
                <ComboSelect
                  fieldKey="payment_currency"
                  value={payForm.currency}
                  onChange={(val) => setPayForm({ ...payForm, currency: val })}
                  options={DEFAULT_CURRENCIES}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Montant ({payForm.currency})
              </label>
              <input
                type="number"
                step="0.01"
                required
                placeholder="Ex: 250.00"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Mode de paiement
              </label>
              <ComboSelect
                fieldKey="payment_method"
                value={payForm.method}
                onChange={(val) => setPayForm({ ...payForm, method: val })}
                options={DEFAULT_PAYMENT_METHODS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Motif / Référence justificative
              </label>
              <ComboSelect
                fieldKey="payment_motif"
                value={payForm.notes}
                onChange={(val) => setPayForm({ ...payForm, notes: val })}
                options={DEFAULT_BILLING_MOTIFS}
                placeholder="N° bordereau, motif ou référence Mobile Money..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayModalInv(null)}
                className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-amber-700 text-white font-semibold">
                Valider l’opération
              </button>
            </div>
          </form>
        </div>
      )}

      {showOpenCashModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleOpenCash}
            className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
          >
            <h3 className="font-display text-2xl font-semibold">Ouverture de caisse</h3>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Établissement
              </label>
              <ComboSelect
                allowCreate={false}
                value={String(cashForm.propertyId)}
                options={propertyOptions}
                onChange={(val) => setCashForm({ ...cashForm, propertyId: Number(val) || 1 })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Fond de caisse initial (USD)
                </label>
                <input
                  type="number"
                  required
                  placeholder="Ex: 1000"
                  value={cashForm.openingBalanceUsd}
                  onChange={(e) => setCashForm({ ...cashForm, openingBalanceUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Fond de caisse initial (CDF)
                </label>
                <input
                  type="number"
                  required
                  placeholder="Ex: 2850000"
                  value={cashForm.openingBalanceCdf}
                  onChange={(e) => setCashForm({ ...cashForm, openingBalanceCdf: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOpenCashModal(false)}
                className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-amber-700 text-white font-semibold">
                Ouvrir
              </button>
            </div>
          </form>
        </div>
      )}

      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          settings={data.settings}
          onClose={() => setPreviewInvoice(null)}
        />
      )}
    </div>
  );
}
