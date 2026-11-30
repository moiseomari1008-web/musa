import React, { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Download, Plus, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { exportToExcel } from '../../lib/exportUtils.ts';
import type { Client, Property, Reservation, Unit } from '../../types/musa.ts';
import { ComboSelect } from '../ComboSelect.tsx';

export function ReservationsClientsView({ mode }: { mode: 'reservations' | 'clients' }) {
  const { apiFetch } = useAuth();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [calendarScale, setCalendarScale] = useState<'jour' | 'semaine' | 'mois'>('semaine');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showResModal, setShowResModal] = useState(false);
  const [resForm, setResForm] = useState({
    unitId: 0,
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    bookingType: 'individuelle',
    source: 'directe',
    checkInDate: new Date().toISOString().slice(0, 10),
    checkOutDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    adults: 2,
    children: 0,
    paidUsd: '0',
    status: 'confirmee',
    notes: '',
  });

  const [showClientModal, setShowClientModal] = useState(false);
  const [clientForm, setClientForm] = useState({
    fullName: '',
    gender: 'Masculin',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    nationality: 'Congolaise (RDC)',
    idDocumentType: 'Passeport',
    idDocumentNumber: '',
    classification: 'standard',
    preferences: '',
    notes: '',
  });

  const load = async () => {
    const [r, c, u, p] = await Promise.all([
      apiFetch<Reservation[]>('/api/admin/reservations'),
      apiFetch<Client[]>('/api/admin/clients'),
      apiFetch<Unit[]>('/api/admin/units'),
      apiFetch<Property[]>('/api/admin/properties'),
    ]);
    setReservations(r);
    setClients(c);
    setUnits(u);
    setProperties(p);
    if (u.length > 0 && resForm.unitId === 0) {
      setResForm((prev) => ({ ...prev, unitId: u[0].id }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateRes = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/admin/reservations', {
        method: 'POST',
        body: JSON.stringify(resForm),
      });
      setShowResModal(false);
      setFeedback('Réservation enregistrée et facture générée.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création réservation');
    }
  };

  const handleStatusChange = async (id: number, status: Reservation['status']) => {
    setError(null);
    await apiFetch(`/api/admin/reservations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setFeedback(`Statut mis à jour : ${status}`);
    await load();
  };

  const handleExtendStay = async (res: Reservation) => {
    const d = new Date(res.checkOutDate);
    d.setDate(d.getDate() + 1);
    const nextDate = d.toISOString().slice(0, 10);
    try {
      await apiFetch(`/api/admin/reservations/${res.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ checkOutDate: nextDate }),
      });
      setFeedback(`Séjour ${res.reference} prolongé jusqu'au ${nextDate}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prolongation impossible.');
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/clients', {
      method: 'POST',
      body: JSON.stringify(clientForm),
    });
    setShowClientModal(false);
    setFeedback('Fiche client enregistrée.');
    await load();
  };

  const calendarDays = useMemo(() => {
    const count = calendarScale === 'jour' ? 1 : calendarScale === 'semaine' ? 7 : 14;
    return Array.from({ length: count }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() + idx - (calendarScale === 'jour' ? 0 : 1));
      return d.toISOString().slice(0, 10);
    });
  }, [calendarScale]);

  const filteredClients = useMemo(
    () =>
      clients.filter(
        (c) =>
          c.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.phone.includes(searchQuery)
      ),
    [clients, searchQuery]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            {mode === 'reservations' ? 'Gestion des Réservations & Calendrier' : 'Base Clients (CRM)'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            {mode === 'reservations'
              ? 'Check-in, Check-out, prolongations, prévention automatique des doubles réservations'
              : 'Profils voyageurs, classification VIP / Fidèle et historique complet'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'reservations' ? (
            <>
              <div className="flex rounded-lg border border-stone-300 dark:border-zinc-700 p-0.5 bg-white dark:bg-zinc-900 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 rounded-md ${
                    viewMode === 'list' ? 'bg-stone-900 text-white dark:bg-amber-600' : ''
                  }`}
                >
                  Liste
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`px-3 py-1.5 rounded-md inline-flex items-center gap-1 ${
                    viewMode === 'calendar' ? 'bg-stone-900 text-white dark:bg-amber-600' : ''
                  }`}
                >
                  <CalendarIcon className="h-3.5 w-3.5" /> Calendrier
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowResModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" /> Nouvelle réservation
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => exportToExcel('clients_musa_apparte', 'Clients', clients as unknown as Record<string, unknown>[])}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" /> Export Excel
              </button>
              <button
                type="button"
                onClick={() => setShowClientModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" /> Nouveau client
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

      {mode === 'reservations' ? (
        viewMode === 'calendar' ? (
          <div className="space-y-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Planning visuel des hébergements</span>
              <div className="flex gap-1 text-xs">
                {(['jour', 'semaine', 'mois'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setCalendarScale(sc)}
                    className={`px-2.5 py-1 rounded border capitalize ${
                      calendarScale === sc
                        ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        : 'border-stone-200 dark:border-zinc-700'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr>
                    <th className="border border-stone-200 dark:border-zinc-800 p-2 text-left min-w-[160px]">
                      Unité
                    </th>
                    {calendarDays.map((day) => (
                      <th key={day} className="border border-stone-200 dark:border-zinc-800 p-2 font-mono-num">
                        {day.slice(5)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {units.map((u) => (
                    <tr key={u.id}>
                      <td className="border border-stone-200 dark:border-zinc-800 p-2 font-medium">
                        {u.code} · {u.name}
                      </td>
                      {calendarDays.map((day) => {
                        const match = reservations.find(
                          (r) =>
                            r.unitId === u.id &&
                            r.status !== 'annulee' &&
                            day >= r.checkInDate &&
                            day < r.checkOutDate
                        );
                        return (
                          <td
                            key={day}
                            className={`border border-stone-200 dark:border-zinc-800 p-1.5 text-center ${
                              match
                                ? match.status === 'check_in'
                                  ? 'bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 font-semibold'
                                  : 'bg-amber-600/20 text-amber-900 dark:text-amber-300 font-medium'
                                : ''
                            }`}
                          >
                            {match ? match.guestName.split(' ')[0] : '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Référence & Client</th>
                  <th className="px-4 py-3 font-medium">Hébergement</th>
                  <th className="px-4 py-3 font-medium">Dates</th>
                  <th className="px-4 py-3 font-medium text-right">Total / Payé</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium text-right">Opérations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {reservations.map((r) => {
                  const unit = units.find((u) => u.id === r.unitId);
                  return (
                    <tr key={r.id} className="hover:bg-stone-50/70 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                          {r.reference}
                        </div>
                        <div className="font-medium text-stone-900 dark:text-zinc-100">{r.guestName}</div>
                        <div className="text-stone-500">{r.source} · {r.bookingType}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{unit?.name || `#${r.unitId}`}</div>
                        <div className="text-stone-500">
                          {properties.find((p) => p.id === r.propertyId)?.name.replace('MUSA APPARTE ', '')}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-num">
                        <div>{r.checkInDate} → {r.checkOutDate}</div>
                        <div className="text-stone-500">{r.nights} nuit(s)</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num">
                        <div className="font-semibold">${Number(r.totalUsd).toFixed(2)}</div>
                        <div className="text-emerald-600">Payé : ${Number(r.paidUsd).toFixed(2)}</div>
                      </td>
                      <td className="px-4 py-3 uppercase font-semibold">{r.status.replace('_', ' ')}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {r.status === 'en_attente' && (
                          <button type="button" onClick={() => handleStatusChange(r.id, 'confirmee')} className="text-blue-600 hover:underline">
                            Confirmer
                          </button>
                        )}
                        {(r.status === 'confirmee' || r.status === 'en_attente') && (
                          <button type="button" onClick={() => handleStatusChange(r.id, 'check_in')} className="text-emerald-600 hover:underline">
                            Check-in
                          </button>
                        )}
                        {r.status === 'check_in' && (
                          <>
                            <button type="button" onClick={() => handleExtendStay(r)} className="text-amber-600 hover:underline">
                              +1 nuit
                            </button>
                            <button type="button" onClick={() => handleStatusChange(r.id, 'check_out')} className="text-purple-600 hover:underline">
                              Check-out
                            </button>
                          </>
                        )}
                        {r.status !== 'annulee' && r.status !== 'check_out' && (
                          <button type="button" onClick={() => handleStatusChange(r.id, 'annulee')} className="text-red-600 hover:underline">
                            Annuler
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="max-w-sm space-y-1">
            <label htmlFor="client-search" className="block text-xs font-medium text-stone-600 dark:text-zinc-400">
              Rechercher un client
            </label>
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-stone-400" />
              <input
                id="client-search"
                type="text"
                placeholder="Nom, e-mail ou téléphone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-9 pr-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Nom & Nationalité</th>
                  <th className="px-4 py-3 font-medium">Coordonnées</th>
                  <th className="px-4 py-3 font-medium">Pièce ID</th>
                  <th className="px-4 py-3 font-medium">Segment</th>
                  <th className="px-4 py-3 font-medium text-right">Séjours / Total USD</th>
                  <th className="px-4 py-3 font-medium">Préférences</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {filteredClients.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{c.fullName}</div>
                      <div className="text-stone-500">{c.nationality || '—'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{c.email}</div>
                      <div className="text-stone-500">{c.phone}</div>
                    </td>
                    <td className="px-4 py-3 font-mono-num">
                      {c.idDocumentType} · {c.idDocumentNumber || '—'}
                    </td>
                    <td className="px-4 py-3 uppercase font-semibold text-amber-700 dark:text-amber-400">
                      {c.classification}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">
                      {c.staysCount} séjour(s) · ${Number(c.totalSpentUsd).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-stone-500 max-w-xs truncate">{c.preferences || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showResModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleCreateRes}
            className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
          >
            <h3 className="font-display text-2xl font-semibold">Nouvelle réservation directe</h3>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Hébergement (Chambre / Appartement)
              </label>
              <ComboSelect
                allowCreate={false}
                value={String(resForm.unitId)}
                options={units.map((u) => ({
                  value: String(u.id),
                  label: `${u.code} — ${u.name} ($${u.priceNightUsd}/nuit)`,
                }))}
                onChange={(val) => setResForm({ ...resForm, unitId: Number(val) || 0 })}
                placeholder="Sélectionner un hébergement..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Date d’arrivée
                </label>
                <input
                  type="date"
                  required
                  value={resForm.checkInDate}
                  onChange={(e) => setResForm({ ...resForm, checkInDate: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Date de départ
                </label>
                <input
                  type="date"
                  required
                  value={resForm.checkOutDate}
                  onChange={(e) => setResForm({ ...resForm, checkOutDate: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Nom complet du client (existant ou nouveau)
              </label>
              <ComboSelect
                required
                value={resForm.guestName}
                options={clients.map((c) => ({
                  value: c.fullName,
                  label: c.fullName,
                  sublabel: `${c.phone} · ${c.email}`,
                }))}
                placeholder="Ex: Jean-Luc Kabongo"
                onCreateOption={(typedName) => {
                  setResForm((prev) => ({ ...prev, guestName: typedName }));
                  return { value: typedName, label: typedName };
                }}
                onChange={(val, opt) => {
                  const matched = clients.find((c) => c.fullName === val);
                  if (matched) {
                    setResForm((prev) => ({
                      ...prev,
                      guestName: matched.fullName,
                      guestEmail: matched.email,
                      guestPhone: matched.phone,
                    }));
                  } else {
                    setResForm((prev) => ({ ...prev, guestName: opt?.label || val }));
                  }
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  placeholder="client@exemple.com"
                  value={resForm.guestEmail}
                  onChange={(e) => setResForm({ ...resForm, guestEmail: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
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
                  value={resForm.guestPhone}
                  onChange={(e) => setResForm({ ...resForm, guestPhone: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Type de réservation
                </label>
                <ComboSelect
                  fieldKey="booking_type"
                  value={resForm.bookingType}
                  onChange={(val) => setResForm({ ...resForm, bookingType: val })}
                  options={[
                    { value: 'individuelle', label: 'Individuelle' },
                    { value: 'groupe', label: 'Groupe' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Acompte versé (USD)
                </label>
                <input
                  type="number"
                  placeholder="0"
                  value={resForm.paidUsd}
                  onChange={(e) => setResForm({ ...resForm, paidUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowResModal(false)} className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-amber-700 text-white font-semibold">
                Créer réservation
              </button>
            </div>
          </form>
        </div>
      )}

      {showClientModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleCreateClient}
            className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
          >
            <h3 className="font-display text-2xl font-semibold">Enregistrer un client</h3>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Nom complet
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Nadia Tshisekedi"
                value={clientForm.fullName}
                onChange={(e) => setClientForm({ ...clientForm, fullName: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  placeholder="client@exemple.com"
                  value={clientForm.email}
                  onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Téléphone
                </label>
                <input
                  type="tel"
                  required
                  placeholder="+243 ..."
                  value={clientForm.phone}
                  onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Classification client
                </label>
                <ComboSelect
                  fieldKey="client_classification"
                  value={clientForm.classification}
                  onChange={(val) => setClientForm({ ...clientForm, classification: val })}
                  options={[
                    { value: 'standard', label: 'Standard' },
                    { value: 'fidele', label: 'Client Fidèle' },
                    { value: 'vip', label: 'Client VIP' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  N° Passeport / Pièce d’identité
                </label>
                <input
                  type="text"
                  placeholder="Ex: OP-998821"
                  value={clientForm.idDocumentNumber}
                  onChange={(e) => setClientForm({ ...clientForm, idDocumentNumber: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                Préférences & observations
              </label>
              <textarea
                rows={2}
                placeholder="Étage élevé, oreiller hypoallergénique, transfert..."
                value={clientForm.preferences}
                onChange={(e) => setClientForm({ ...clientForm, preferences: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowClientModal(false)} className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-amber-700 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
