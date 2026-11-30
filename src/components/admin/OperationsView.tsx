import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  AttendanceRecord,
  Employee,
  HousekeepingTask,
  MaintenanceTicket,
  Property,
  PurchaseOrder,
  Reservation,
  RestaurantItem,
  RestaurantOrder,
  RestaurantTable,
  StockItem,
  Unit,
} from '../../types/musa.ts';
import { ComboSelect } from '../ComboSelect.tsx';

type OperationsModule = 'housekeeping' | 'maintenance' | 'restaurant' | 'stocks' | 'hr';

export function OperationsView({ module }: { module: OperationsModule }) {
  const { apiFetch } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [restData, setRestData] = useState<{ items: RestaurantItem[]; tables: RestaurantTable[]; orders: RestaurantOrder[] }>({
    items: [],
    tables: [],
    orders: [],
  });
  const [stockData, setStockData] = useState<{ items: StockItem[]; purchaseOrders: PurchaseOrder[] }>({
    items: [],
    purchaseOrders: [],
  });
  const [hrData, setHrData] = useState<{ employees: Employee[]; attendance: AttendanceRecord[] }>({
    employees: [],
    attendance: [],
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  // Forms
  const [taskForm, setTaskForm] = useState({ propertyId: 1, unitId: 1, assignedTo: 'Chantal Mbuyi', taskType: 'nettoyage_quotidien', notes: '' });
  const [ticketForm, setTicketForm] = useState({
    propertyId: 1,
    unitId: 1,
    title: '',
    description: '',
    equipment: '',
    priority: 'moyenne',
    assignedTo: 'Équipe Technique',
    estimatedCostUsd: '80',
    blockUnit: false,
  });
  const [orderForm, setOrderForm] = useState({
    propertyId: 1,
    itemId: 0,
    qty: 1,
    orderType: 'room_service',
    reservationId: '',
    chargeToRoom: true,
  });
  const [stockMove, setStockMove] = useState({ stockItemId: 0, movementType: 'entree', quantity: 5, notes: '' });
  const [empForm, setEmpForm] = useState({
    propertyId: 1,
    fullName: '',
    roleTitle: '',
    department: 'Hébergement',
    contractType: 'CDI',
    phone: '',
    email: '',
    baseSalaryUsd: '900',
  });

  const load = async () => {
    const [p, u, r] = await Promise.all([
      apiFetch<Property[]>('/api/admin/properties').catch(() => [] as Property[]),
      apiFetch<Unit[]>('/api/admin/units').catch(() => [] as Unit[]),
      apiFetch<Reservation[]>('/api/admin/reservations').catch(() => [] as Reservation[]),
    ]);
    setProperties(p);
    setUnits(u);
    setReservations(r);

    if (module === 'housekeeping') {
      setTasks(await apiFetch<HousekeepingTask[]>('/api/admin/housekeeping'));
    } else if (module === 'maintenance') {
      setTickets(await apiFetch<MaintenanceTicket[]>('/api/admin/maintenance'));
    } else if (module === 'restaurant') {
      const d = await apiFetch<{ items: RestaurantItem[]; tables: RestaurantTable[]; orders: RestaurantOrder[] }>('/api/admin/restaurant');
      setRestData(d);
      if (d.items.length > 0 && orderForm.itemId === 0) setOrderForm((f) => ({ ...f, itemId: d.items[0].id }));
    } else if (module === 'stocks') {
      const d = await apiFetch<{ items: StockItem[]; purchaseOrders: PurchaseOrder[] }>('/api/admin/stocks');
      setStockData(d);
      if (d.items.length > 0 && stockMove.stockItemId === 0) setStockMove((m) => ({ ...m, stockItemId: d.items[0].id }));
    } else if (module === 'hr') {
      setHrData(await apiFetch<{ employees: Employee[]; attendance: AttendanceRecord[] }>('/api/admin/hr'));
    }
  };

  useEffect(() => {
    load();
  }, [module]);

  const unitOptions = useMemo(
    () => units.map((u) => ({ value: String(u.id), label: `${u.code} · ${u.name}` })),
    [units]
  );

  const restItemOptions = useMemo(
    () =>
      restData.items.map((it) => ({
        value: String(it.id),
        label: `${it.name} ($${it.priceUsd})`,
        sublabel: it.category,
      })),
    [restData.items]
  );

  const activeStayOptions = useMemo(
    () => [
      { value: '', label: 'Addition directe restaurant' },
      ...reservations
        .filter((r) => r.status === 'check_in' || r.status === 'confirmee')
        .map((r) => ({ value: String(r.id), label: `${r.reference} — ${r.guestName}` })),
    ],
    [reservations]
  );

  const stockItemOptions = useMemo(
    () =>
      stockData.items.map((it) => ({
        value: String(it.id),
        label: `${it.name} (Stock: ${it.quantity})`,
        sublabel: `${it.sku} · ${it.category}`,
      })),
    [stockData.items]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">
          {module === 'housekeeping'
            ? 'Ménage & Entretien (Housekeeping)'
            : module === 'maintenance'
            ? 'Maintenance & Pannes'
            : module === 'restaurant'
            ? 'Restaurant, Tables & Room Service'
            : module === 'stocks'
            ? 'Stocks & Achats'
            : 'Personnel & Ressources Humaines'}
        </h1>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {module === 'housekeeping' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/housekeeping', { method: 'POST', body: JSON.stringify(taskForm) });
              setFeedback('Tâche de ménage planifiée.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs"
          >
            <div>
              <label className="block text-stone-500 mb-1">Chambre / Appart</label>
              <ComboSelect
                size="sm"
                allowCreate={false}
                value={String(taskForm.unitId)}
                options={unitOptions}
                onChange={(val) => setTaskForm({ ...taskForm, unitId: Number(val) || 1 })}
                placeholder="Choisir une unité..."
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Agent assigné</label>
              <input
                type="text"
                required
                value={taskForm.assignedTo}
                onChange={(e) => setTaskForm({ ...taskForm, assignedTo: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Type</label>
              <ComboSelect
                size="sm"
                fieldKey="housekeeping_task_type"
                value={taskForm.taskType}
                onChange={(val) => setTaskForm({ ...taskForm, taskType: val })}
                options={[
                  { value: 'nettoyage_quotidien', label: 'Nettoyage quotidien' },
                  { value: 'nettoyage_depart', label: 'Nettoyage départ' },
                  { value: 'controle_qualite', label: 'Contrôle qualité' },
                ]}
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Observations / Objets oubliés</label>
              <input
                type="text"
                placeholder="Notes..."
                value={taskForm.notes}
                onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <button type="submit" className="rounded-lg bg-amber-700 text-white py-2 font-semibold inline-flex items-center justify-center gap-1">
              <Plus className="h-3.5 w-3.5" /> Assigner
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">Hébergement</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Date & Type</th>
                  <th className="px-4 py-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-medium">
                      {units.find((u) => u.id === t.unitId)?.name || `Unité #${t.unitId}`}
                    </td>
                    <td className="px-4 py-3">{t.assignedTo}</td>
                    <td className="px-4 py-3">{t.scheduledDate} · {t.taskType.replace('_', ' ')}</td>
                    <td className="px-4 py-3 w-52">
                      <ComboSelect
                        size="sm"
                        fieldKey="housekeeping_status"
                        ariaLabel="Statut du ménage"
                        value={t.status}
                        options={[
                          { value: 'a_nettoyer', label: 'À nettoyer' },
                          { value: 'en_cours', label: 'En cours' },
                          { value: 'nettoyee', label: 'Nettoyée' },
                          { value: 'a_controler', label: 'À contrôler' },
                          { value: 'validee', label: 'Validée (Unité prête)' },
                        ]}
                        onChange={async (val) => {
                          await apiFetch(`/api/admin/housekeeping/${t.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: val }),
                          });
                          load();
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {module === 'maintenance' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/maintenance', { method: 'POST', body: JSON.stringify(ticketForm) });
              setTicketForm({ ...ticketForm, title: '', description: '', equipment: '' });
              setFeedback('Intervention maintenance déclarée.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3 text-xs"
          >
            <p className="font-semibold">Déclarer une panne ou maintenance préventive</p>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-stone-500 mb-1">Hébergement concerné</label>
                <ComboSelect
                  size="sm"
                  allowCreate={false}
                  value={String(ticketForm.unitId)}
                  options={unitOptions}
                  onChange={(val) => setTicketForm({ ...ticketForm, unitId: Number(val) || 1 })}
                  placeholder="Choisir une unité..."
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Titre de la panne</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Fuite mitigeur"
                  value={ticketForm.title}
                  onChange={(e) => setTicketForm({ ...ticketForm, title: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Équipement concerné</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Climatisation, Robinetterie"
                  value={ticketForm.equipment}
                  onChange={(e) => setTicketForm({ ...ticketForm, equipment: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block text-stone-500 mb-1">Niveau de priorité</label>
                <ComboSelect
                  size="sm"
                  fieldKey="maintenance_priority"
                  value={ticketForm.priority}
                  onChange={(val) => setTicketForm({ ...ticketForm, priority: val })}
                  options={[
                    { value: 'basse', label: 'Priorité basse' },
                    { value: 'moyenne', label: 'Priorité moyenne' },
                    { value: 'haute', label: 'Priorité haute' },
                    { value: 'urgente', label: 'Urgente' },
                  ]}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[240px]">
                <label className="block text-stone-500 mb-1">Description technique du problème</label>
                <input
                  type="text"
                  required
                  placeholder="Précisez les symptômes constatés et les pièces nécessaires..."
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
                />
              </div>
              <label className="flex items-center gap-2 font-medium text-red-600 py-2">
                <input
                  type="checkbox"
                  checked={ticketForm.blockUnit}
                  onChange={(e) => setTicketForm({ ...ticketForm, blockUnit: e.target.checked })}
                />
                <span>Bloquer l’hébergement à la réservation</span>
              </label>
              <button type="submit" className="rounded-lg bg-amber-700 text-white px-4 py-2 font-semibold">
                Déclarer
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">Intervention</th>
                  <th className="px-4 py-3">Unité</th>
                  <th className="px-4 py-3">Priorité</th>
                  <th className="px-4 py-3 text-right">Coût estimé</th>
                  <th className="px-4 py-3">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{t.title}</div>
                      <div className="text-stone-500">{t.equipment} · {t.description}</div>
                    </td>
                    <td className="px-4 py-3">
                      {units.find((u) => u.id === t.unitId)?.code || 'Général'} {t.blockUnit ? '(Bloqué)' : ''}
                    </td>
                    <td className="px-4 py-3 uppercase font-semibold">{t.priority}</td>
                    <td className="px-4 py-3 text-right font-mono-num">${Number(t.estimatedCostUsd).toFixed(2)}</td>
                    <td className="px-4 py-3 w-44">
                      <ComboSelect
                        size="sm"
                        fieldKey="maintenance_status"
                        value={t.status}
                        options={[
                          { value: 'signalee', label: 'Signalée' },
                          { value: 'en_attente', label: 'En attente' },
                          { value: 'en_cours', label: 'En cours' },
                          { value: 'resolue', label: 'Résolue' },
                          { value: 'annulee', label: 'Annulée' },
                        ]}
                        onChange={async (val) => {
                          await apiFetch(`/api/admin/maintenance/${t.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: val }),
                          });
                          load();
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {module === 'restaurant' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const item = restData.items.find((i) => i.id === Number(orderForm.itemId));
              if (!item) return;
              await apiFetch('/api/admin/restaurant/orders', {
                method: 'POST',
                body: JSON.stringify({
                  propertyId: orderForm.propertyId,
                  orderType: orderForm.orderType,
                  reservationId: orderForm.reservationId ? Number(orderForm.reservationId) : null,
                  chargeToRoom: orderForm.chargeToRoom && Boolean(orderForm.reservationId),
                  items: [{ itemId: item.id, name: item.name, qty: orderForm.qty, priceUsd: Number(item.priceUsd) }],
                }),
              });
              setFeedback('Commande transmise en cuisine et imputée si associée au séjour.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs"
          >
            <div>
              <label className="block text-stone-500 mb-1">Plat / Boisson</label>
              <ComboSelect
                size="sm"
                value={String(orderForm.itemId || '')}
                options={restItemOptions}
                placeholder="Choisir ou saisir un plat..."
                onCreateOption={async (typedName) => {
                  const created = await apiFetch<RestaurantItem>('/api/admin/restaurant/items', {
                    method: 'POST',
                    body: JSON.stringify({
                      propertyId: orderForm.propertyId,
                      name: typedName,
                      category: 'plat',
                      priceUsd: '20',
                      description: 'Ajout rapide depuis la prise de commande',
                    }),
                  });
                  setRestData((prev) => ({ ...prev, items: [...prev.items, created] }));
                  setOrderForm((f) => ({ ...f, itemId: created.id }));
                  setFeedback(`Plat « ${created.name} » enregistré dans la carte restaurant.`);
                  return { value: String(created.id), label: `${created.name} ($${created.priceUsd})` };
                }}
                onChange={(val) => setOrderForm({ ...orderForm, itemId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Quantité</label>
              <input
                type="number"
                min={1}
                value={orderForm.qty}
                onChange={(e) => setOrderForm({ ...orderForm, qty: Number(e.target.value) })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Facturer sur séjour client</label>
              <ComboSelect
                size="sm"
                allowCreate={false}
                value={orderForm.reservationId}
                options={activeStayOptions}
                onChange={(val) => setOrderForm({ ...orderForm, reservationId: val })}
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Type service</label>
              <ComboSelect
                size="sm"
                fieldKey="restaurant_order_type"
                value={orderForm.orderType}
                onChange={(val) => setOrderForm({ ...orderForm, orderType: val })}
                options={[
                  { value: 'room_service', label: 'Room Service' },
                  { value: 'sur_place', label: 'Sur place (Salle)' },
                  { value: 'a_emporter', label: 'À emporter' },
                ]}
              />
            </div>
            <button type="submit" className="rounded-lg bg-amber-700 text-white py-2 font-semibold">
              Envoyer en cuisine
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">Réf. Commande</th>
                  <th className="px-4 py-3">Détails</th>
                  <th className="px-4 py-3">Imputation</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Statut Cuisine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {restData.orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="px-4 py-3 font-mono-num font-semibold">{ord.orderRef}</td>
                    <td className="px-4 py-3">
                      {ord.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </td>
                    <td className="px-4 py-3">{ord.chargeToRoom ? 'Note de chambre' : 'Caisse Restaurant'}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold">${Number(ord.totalUsd).toFixed(2)}</td>
                    <td className="px-4 py-3 w-44">
                      <ComboSelect
                        size="sm"
                        fieldKey="restaurant_order_status"
                        value={ord.status}
                        options={[
                          { value: 'en_cuisine', label: 'En cuisine' },
                          { value: 'pret', label: 'Prêt' },
                          { value: 'servi', label: 'Servi' },
                          { value: 'facture', label: 'Facturé' },
                        ]}
                        onChange={async (val) => {
                          await apiFetch(`/api/admin/restaurant/orders/${ord.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: val }),
                          });
                          load();
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {module === 'stocks' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/stocks/movements', { method: 'POST', body: JSON.stringify(stockMove) });
              setFeedback('Mouvement de stock enregistré.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs"
          >
            <div>
              <label className="block text-stone-500 mb-1">Article</label>
              <ComboSelect
                size="sm"
                value={String(stockMove.stockItemId || '')}
                options={stockItemOptions}
                placeholder="Choisir ou saisir un article..."
                onCreateOption={async (typedName) => {
                  const created = await apiFetch<StockItem>('/api/admin/stocks/items', {
                    method: 'POST',
                    body: JSON.stringify({
                      propertyId: properties[0]?.id || 1,
                      name: typedName,
                      category: 'Fournitures',
                      unitOfMeasure: 'Unité',
                      quantity: 0,
                      minThreshold: 5,
                      unitCostUsd: 0,
                    }),
                  });
                  setStockData((prev) => ({ ...prev, items: [...prev.items, created] }));
                  setStockMove((m) => ({ ...m, stockItemId: created.id }));
                  setFeedback(`Article « ${created.name} » (${created.sku}) ajouté à la base des stocks.`);
                  return { value: String(created.id), label: `${created.name} (Stock: ${created.quantity})` };
                }}
                onChange={(val) => setStockMove({ ...stockMove, stockItemId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Opération</label>
              <ComboSelect
                size="sm"
                fieldKey="stock_movement_type"
                value={stockMove.movementType}
                onChange={(val) => setStockMove({ ...stockMove, movementType: val })}
                options={[
                  { value: 'entree', label: 'Entrée (Réception)' },
                  { value: 'sortie', label: 'Sortie (Consommation)' },
                  { value: 'perte', label: 'Perte / Périmé' },
                ]}
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Quantité</label>
              <input
                type="number"
                min={1}
                value={stockMove.quantity}
                onChange={(e) => setStockMove({ ...stockMove, quantity: Number(e.target.value) })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Motif</label>
              <ComboSelect
                size="sm"
                fieldKey="stock_movement_motif"
                value={stockMove.notes}
                onChange={(val) => setStockMove({ ...stockMove, notes: val })}
                options={[
                  { value: 'Réception fournisseur', label: 'Réception fournisseur' },
                  { value: 'Approvisionnement étages', label: 'Approvisionnement étages' },
                  { value: 'Bon de livraison cuisine', label: 'Bon de livraison cuisine' },
                  { value: 'Ajustement inventaire', label: 'Ajustement inventaire' },
                ]}
                placeholder="Bon de livraison / Service..."
              />
            </div>
            <button type="submit" className="rounded-lg bg-amber-700 text-white py-2 font-semibold">
              Valider mouvement
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">SKU & Article</th>
                  <th className="px-4 py-3">Dépôt / Fournisseur</th>
                  <th className="px-4 py-3 text-right">Quantité</th>
                  <th className="px-4 py-3 text-right">Seuil Alerte</th>
                  <th className="px-4 py-3 text-right">Coût Unit.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {stockData.items.map((it) => {
                  const low = it.quantity <= it.minThreshold;
                  return (
                    <tr key={it.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold flex items-center gap-1.5">
                          {low && <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                          <span>{it.sku} · {it.name}</span>
                        </div>
                        <div className="text-stone-500">{it.category}</div>
                      </td>
                      <td className="px-4 py-3">{it.depot} · {it.supplierName}</td>
                      <td className={`px-4 py-3 text-right font-mono-num font-semibold ${low ? 'text-red-600' : ''}`}>
                        {it.quantity} {it.unitOfMeasure}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num">{it.minThreshold}</td>
                      <td className="px-4 py-3 text-right font-mono-num">${Number(it.unitCostUsd).toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {module === 'hr' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/hr/employees', { method: 'POST', body: JSON.stringify(empForm) });
              setEmpForm({ ...empForm, fullName: '', roleTitle: '', phone: '', email: '' });
              setFeedback('Collaborateur ajouté au registre RH.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-xs"
          >
            <div>
              <label className="block text-stone-500 mb-1">Nom complet</label>
              <input
                type="text"
                required
                placeholder="Ex: Patrick Ilunga"
                value={empForm.fullName}
                onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Poste / Fonction</label>
              <input
                type="text"
                required
                placeholder="Ex: Réceptionniste"
                value={empForm.roleTitle}
                onChange={(e) => setEmpForm({ ...empForm, roleTitle: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Adresse e-mail</label>
              <input
                type="email"
                required
                placeholder="nom@musaapparte.com"
                value={empForm.email}
                onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Téléphone</label>
              <input
                type="tel"
                required
                placeholder="+243 ..."
                value={empForm.phone}
                onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-500 mb-1">Salaire de base (USD)</label>
              <input
                type="number"
                required
                placeholder="Ex: 900"
                value={empForm.baseSalaryUsd}
                onChange={(e) => setEmpForm({ ...empForm, baseSalaryUsd: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2"
              />
            </div>
            <button type="submit" className="rounded-lg bg-amber-700 text-white py-2 font-semibold">
              Ajouter employé
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">Collaborateur</th>
                  <th className="px-4 py-3">Poste & Service</th>
                  <th className="px-4 py-3">Contrat & Horaire</th>
                  <th className="px-4 py-3 text-right">Salaire + Prime / Avance</th>
                  <th className="px-4 py-3 text-right">Pointage Jour</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {hrData.employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{emp.fullName}</div>
                      <div className="text-stone-500">{emp.email} · {emp.phone}</div>
                    </td>
                    <td className="px-4 py-3">{emp.roleTitle} · {emp.department}</td>
                    <td className="px-4 py-3">{emp.contractType} · {emp.schedule}</td>
                    <td className="px-4 py-3 text-right font-mono-num">
                      ${Number(emp.baseSalaryUsd).toFixed(0)} (+${Number(emp.bonusUsd).toFixed(0)}) / -${Number(emp.advanceUsd).toFixed(0)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch('/api/admin/hr/attendance', {
                            method: 'POST',
                            body: JSON.stringify({ employeeId: emp.id, status: 'present' }),
                          });
                          setFeedback(`Présence pointée pour ${emp.fullName}.`);
                        }}
                        className="text-emerald-600 font-semibold hover:underline"
                      >
                        Pointer Présent
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
