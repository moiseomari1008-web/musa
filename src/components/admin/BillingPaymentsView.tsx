import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Plus, Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { exportInvoicePdf, exportTableToPdf, exportToExcel } from '../../lib/exportUtils.ts';
import type { CashRegister, Invoice, Payment, Property, SiteSettings } from '../../types/musa.ts';
import { InvoicePreviewModal } from '../InvoicePreview.tsx';

interface BillingData {
  invoices: Invoice[];
  cashRegisters: CashRegister[];
  payments: Payment[];
  exchangeRateCdf: number;
  settings?: SiteSettings | null;
}

export function BillingPaymentsView({ mode }: { mode: 'billing' | 'payments' }) {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<BillingData | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [filterMethod, setFilterMethod] = useState('all');
  const [filterCurrency, setFilterCurrency] = useState('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [payModalInv, setPayModalInv] = useState<Invoice | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    currency: 'USD' as 'USD' | 'CDF',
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

  const load = async () => {
    const [b, p] = await Promise.all([
      apiFetch<BillingData>('/api/admin/billing'),
      apiFetch<Property[]>('/api/admin/properties').catch(() => [] as Property[]),
    ]);
    setData(b);
    setProperties(p);
  };

  useEffect(() => {
    load();
  }, []);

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

  if (!data) return <div className="h-64 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            {mode === 'billing' ? 'Facturation & Caisse Multidevise (USD / CDF)' : 'Historique des Paiements'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Taux de change actif : <span className="font-mono-num font-semibold">1 USD = {data.exchangeRateCdf.toLocaleString('fr-FR')} CDF</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {mode === 'billing' ? (
            <button
              type="button"
              onClick={() => setShowOpenCashModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" /> Ouvrir une caisse
            </button>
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
                  <th className="px-4 py-3 font-medium">N° Facture & Client</th>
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
                        <div className="text-stone-700 dark:text-zinc-300">{inv.clientName}</div>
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
                              notes: '',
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
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Filtrer par mode de paiement
              </label>
              <select
                value={filterMethod}
                onChange={(e) => setFilterMethod(e.target.value)}
                className="rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
              >
                <option value="all">Tous modes de paiement</option>
                <option value="especes">Espèces</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="carte_bancaire">Carte Bancaire</option>
                <option value="virement">Virement Bancaire</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Filtrer par devise
              </label>
              <select
                value={filterCurrency}
                onChange={(e) => setFilterCurrency(e.target.value)}
                className="rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs"
              >
                <option value="all">Toutes devises (USD & CDF)</option>
                <option value="USD">USD uniquement</option>
                <option value="CDF">CDF uniquement</option>
              </select>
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

      {payModalInv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
          >
            <h3 className="font-display text-2xl font-semibold">
              Opération — {payModalInv.invoiceNumber}
            </h3>
            <p className="text-xs text-stone-500">Client : {payModalInv.clientName}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Type d’opération
                </label>
                <select
                  value={payForm.operationType}
                  onChange={(e) => setPayForm({ ...payForm, operationType: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="paiement">Paiement complet / partiel</option>
                  <option value="avance">Avance / Acompte</option>
                  <option value="remboursement">Remboursement</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Devise de règlement
                </label>
                <select
                  value={payForm.currency}
                  onChange={(e) => setPayForm({ ...payForm, currency: e.target.value as 'USD' | 'CDF' })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="USD">USD ($)</option>
                  <option value="CDF">CDF (Francs Congolais)</option>
                </select>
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
              <select
                value={payForm.method}
                onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
              >
                <option value="carte_bancaire">Carte Bancaire</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="especes">Espèces</option>
                <option value="virement">Virement Bancaire</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Notes / Référence justificative
              </label>
              <input
                type="text"
                placeholder="N° bordereau, terminal TPE ou référence Mobile Money"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayModalInv(null)} className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700">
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
              <select
                value={cashForm.propertyId}
                onChange={(e) => setCashForm({ ...cashForm, propertyId: Number(e.target.value) })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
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
              <button type="button" onClick={() => setShowOpenCashModal(false)} className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700">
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
