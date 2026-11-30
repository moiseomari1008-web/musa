import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Property } from '../../types/musa.ts';
import { ComboSelect } from '../ComboSelect.tsx';

interface DashboardResponse {
  kpis: {
    totalHotels: number;
    totalApartments: number;
    totalRooms: number;
    totalUnits: number;
    availableUnits: number;
    occupiedUnits: number;
    reservedUnits: number;
    maintenanceUnits: number;
    totalClients: number;
    todayArrivals: number;
    todayDepartures: number;
    pendingRes: number;
    confirmedRes: number;
    dailyRevenueUsd: number;
    monthlyRevenueUsd: number;
    totalExpensesUsd: number;
    estimatedProfitUsd: number;
    restaurantRevenueUsd: number;
    lowStockAlerts: number;
    pendingHousekeeping: number;
    openTickets: number;
    pendingPaymentsUsd: number;
    occupancyRate: number;
  };
  charts: {
    revenueTrend: Array<{ mois: string; hebergement: number; restaurant: number; reservations: number; occupation: number }>;
    revenueByProperty: Array<{ name: string; revenusUsd: number; occupationPct: number }>;
    paymentMethods: Array<{ name: string; value: number }>;
    servicePerformance: Array<{ service: string; revenus: number }>;
  };
  properties: Property[];
}

const PIE_COLORS = ['#B89146', '#059669', '#2563EB', '#71717A'];

export function DashboardView() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [propertyId, setPropertyId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (propFilter = propertyId) => {
    setLoading(true);
    setError(null);
    try {
      const q = propFilter ? `?propertyId=${propFilter}` : '';
      const res = await apiFetch<DashboardResponse>(`/api/admin/dashboard${q}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [propertyId]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-5 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!data) return null;
  const { kpis, charts, properties } = data;

  const statCards = [
    { label: 'Chiffre d’affaires mensuel', value: `$${kpis.monthlyRevenueUsd.toLocaleString('fr-FR')}`, sub: `Jour : $${kpis.dailyRevenueUsd}` },
    { label: 'Bénéfice estimé', value: `$${kpis.estimatedProfitUsd.toLocaleString('fr-FR')}`, sub: `Dépenses : $${kpis.totalExpensesUsd.toLocaleString('fr-FR')}` },
    { label: 'Taux d’occupation', value: `${kpis.occupancyRate}%`, sub: `${kpis.occupiedUnits} occupés · ${kpis.reservedUnits} réservés` },
    { label: 'Paiements en attente', value: `$${kpis.pendingPaymentsUsd.toLocaleString('fr-FR')}`, sub: `Restaurant : $${kpis.restaurantRevenueUsd.toLocaleString('fr-FR')}` },
    { label: 'Établissements & Unités', value: `${kpis.totalHotels} / ${kpis.totalUnits}`, sub: `${kpis.totalRooms} chambres · ${kpis.totalApartments} apparts` },
    { label: 'Disponibles / Maintenance', value: `${kpis.availableUnits} / ${kpis.maintenanceUnits}`, sub: `${kpis.openTickets} pannes actives` },
    { label: 'Arrivées / Départs du jour', value: `${kpis.todayArrivals} / ${kpis.todayDepartures}`, sub: `${kpis.pendingRes} en attente · ${kpis.confirmedRes} confirmées` },
    { label: 'Clients · Stocks · Ménage', value: `${kpis.totalClients} clients`, sub: `${kpis.lowStockAlerts} alertes stock · ${kpis.pendingHousekeeping} ménages` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
            Tableau de bord analytique
          </h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Statistiques opérationnelles et financières en temps réel
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-64">
            <ComboSelect
              size="sm"
              allowCreate={false}
              ariaLabel="Filtrer par établissement"
              value={propertyId}
              options={[
                { value: '', label: 'Tous les établissements' },
                ...properties.map((p) => ({ value: String(p.id), label: p.name })),
              ]}
              onChange={(val) => setPropertyId(val)}
            />
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium hover:bg-stone-50 dark:hover:bg-zinc-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualiser
          </button>
        </div>
      </div>

      {/* GRILLE KPI 8 CARTES UNIFORME */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4"
          >
            <p className="text-xs text-stone-500 dark:text-zinc-400">{card.label}</p>
            <p className="mt-1.5 font-mono-num text-2xl font-semibold text-stone-900 dark:text-zinc-100">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* GRAPHIQUES INTERACTIFS RECHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Évolution des revenus (Hébergement & Restaurant)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525B" opacity={0.18} />
                <XAxis dataKey="mois" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="hebergement" name="Hébergement ($)" stroke="#B89146" fill="#B89146" fillOpacity={0.22} />
                <Area type="monotone" dataKey="restaurant" name="Restaurant ($)" stroke="#059669" fill="#059669" fillOpacity={0.18} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Taux d’occupation (%) & Réservations</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525B" opacity={0.18} />
                <XAxis dataKey="mois" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="occupation" name="Occupation (%)" fill="#B89146" radius={[4, 4, 0, 0]} />
                <Bar dataKey="reservations" name="Réservations" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Comparaison des revenus par établissement</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.revenueByProperty}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525B" opacity={0.18} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="revenusUsd" name="Revenus encaissés ($)" fill="#B89146" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Modes de paiement & Performance services</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.paymentMethods.length ? charts.paymentMethods : [{ name: 'Aucune donnée', value: 1 }]}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={70}
                  label
                >
                  {(charts.paymentMethods.length ? charts.paymentMethods : [{ name: 'Aucune donnée', value: 1 }]).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.servicePerformance} layout="vertical">
                <XAxis type="number" hide />
                <YAxis dataKey="service" type="category" width={110} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="revenus" name="Revenus ($)" fill="#059669" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
