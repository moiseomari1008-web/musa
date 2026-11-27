import React, { useEffect, useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Property, Unit } from '../../types/musa.ts';
import { MediaPickerField } from './MediaPickerField.tsx';
import { computeNextUnitCode } from '../../lib/codeGenerator.ts';

export function PropertiesUnitsView({ mode }: { mode: 'properties' | 'units' }) {
  const { apiFetch } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showPropModal, setShowPropModal] = useState(false);
  const [editingPropId, setEditingPropId] = useState<number | null>(null);
  const [propForm, setPropForm] = useState({
    name: '',
    type: 'hotel',
    city: 'Kinshasa',
    address: '',
    phone: '',
    email: '',
    description: '',
    imageUrl: '/src/assets/images/hero_musa_residence_1795730795673.jpg',
    stars: 5,
    buildingsCount: 1,
    floorsCount: 4,
    isActive: true,
  });

  const [showUnitModal, setShowUnitModal] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [unitForm, setUnitForm] = useState({
    propertyId: 1,
    code: '',
    name: '',
    unitKind: 'chambre',
    category: 'Deluxe',
    building: 'Aile Principale',
    floor: 1,
    capacityAdults: 2,
    capacityChildren: 1,
    bedsCount: 1,
    areaSqm: 42,
    priceNightUsd: '180',
    priceWeekUsd: '1100',
    priceMonthUsd: '3900',
    amenitiesText: 'Wi-Fi Fibre, Climatisation, Room Service 24/7',
    description: '',
    imageUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
    galleryUrls: [] as string[],
    status: 'disponible',
    isPublished: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      const [p, u] = await Promise.all([
        apiFetch<Property[]>('/api/admin/properties'),
        apiFetch<Unit[]>('/api/admin/units'),
      ]);
      setProperties(p);
      setUnits(u);
      if (p.length > 0 && !editingUnitId) {
        setUnitForm((prev) => ({ ...prev, propertyId: p[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (editingPropId) {
      await apiFetch(`/api/admin/properties/${editingPropId}`, {
        method: 'PUT',
        body: JSON.stringify(propForm),
      });
      setFeedback('Établissement mis à jour avec succès.');
    } else {
      await apiFetch('/api/admin/properties', {
        method: 'POST',
        body: JSON.stringify(propForm),
      });
      setFeedback('Établissement enregistré avec succès.');
    }
    setShowPropModal(false);
    setEditingPropId(null);
    await load();
  };

  const handleTogglePropertyActive = async (p: Property) => {
    setError(null);
    await apiFetch(`/api/admin/properties/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...p, isActive: !p.isActive }),
    });
    setFeedback(
      p.isActive
        ? `« ${p.name} » retiré du site public (ses données et réservations restent conservées).`
        : `« ${p.name} » réactivé et visible sur le site public.`
    );
    await load();
  };

  const handleDeleteProperty = async (p: Property) => {
    if (!window.confirm(`Supprimer définitivement « ${p.name} » ? Cette action est irréversible.`)) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/properties/${p.id}`, { method: 'DELETE' });
      setFeedback(`Établissement « ${p.name} » supprimé.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible.');
    }
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const payload = {
      ...unitForm,
      amenities: unitForm.amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    if (editingUnitId) {
      await apiFetch(`/api/admin/units/${editingUnitId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setFeedback('Hébergement mis à jour.');
    } else {
      await apiFetch('/api/admin/units', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setFeedback('Nouvel hébergement ajouté.');
    }
    setShowUnitModal(false);
    setEditingUnitId(null);
    await load();
  };

  const handleToggleUnitPublish = async (unit: Unit) => {
    await apiFetch(`/api/admin/units/${unit.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...unit, isPublished: !unit.isPublished }),
    });
    setFeedback(
      unit.isPublished
        ? `« ${unit.name} » retiré du catalogue public.`
        : `« ${unit.name} » publié sur le site public.`
    );
    await load();
  };

  const handleDeleteUnit = async (id: number) => {
    if (!window.confirm('Confirmer la suppression définitive de cet hébergement ?')) return;
    setError(null);
    try {
      await apiFetch(`/api/admin/units/${id}`, { method: 'DELETE' });
      setFeedback('Hébergement supprimé.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible (réservations liées).');
    }
  };

  const handleStatusChange = async (unit: Unit, status: Unit['status']) => {
    await apiFetch(`/api/admin/units/${unit.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...unit, status }),
    });
    await load();
  };

  if (loading) return <div className="h-64 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">
            {mode === 'properties' ? 'Gestion Multi-Établissements' : 'Hébergements (Chambres & Appartements)'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            {mode === 'properties'
              ? 'Hôtels, résidences meublées et immeubles d’appartements — modifier, retirer du site ou supprimer'
              : 'Fiches détaillées, tarifs nuit/semaine/mois, équipements, visibilité publique et suppression'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (mode === 'properties') {
              setEditingPropId(null);
              setPropForm({
                name: '',
                type: 'hotel',
                city: 'Kinshasa',
                address: '',
                phone: '',
                email: '',
                description: '',
                imageUrl: '/src/assets/images/hero_musa_residence_1795730795673.jpg',
                stars: 5,
                buildingsCount: 1,
                floorsCount: 4,
                isActive: true,
              });
              setShowPropModal(true);
            } else {
              setEditingUnitId(null);
              const nextCode = computeNextUnitCode(
                units.map((u) => u.code),
                'chambre'
              );
              setUnitForm((prev) => ({
                ...prev,
                unitKind: 'chambre',
                code: nextCode,
                name: '',
                description: '',
                imageUrl: '/src/assets/images/suite_royale_hotel_1795730795998.jpg',
                galleryUrls: [],
              }));
              setShowUnitModal(true);
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>{mode === 'properties' ? 'Nouvel établissement' : 'Nouvel hébergement'}</span>
        </button>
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

      {mode === 'properties' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {properties.map((p) => (
            <div
              key={p.id}
              className={`rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4 ${
                !p.isActive ? 'opacity-70' : ''
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span className="capitalize">
                    {p.type.replace('_', ' ')} · {p.city} · {p.stars}★
                  </span>
                  <span className={p.isActive ? 'text-emerald-600 font-semibold' : 'text-red-600 font-semibold'}>
                    {p.isActive ? 'Visible sur le site' : 'Retiré du site'}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
                <p className="text-xs text-stone-600 dark:text-zinc-400">{p.description}</p>
                <div className="pt-3 border-t border-stone-100 dark:border-zinc-800 text-xs text-stone-500 space-y-1">
                  <p>{p.address}</p>
                  <p>
                    {p.phone} · {p.email}
                  </p>
                  <p>
                    {p.buildingsCount} bâtiment(s) · {p.floorsCount} étage(s) ·{' '}
                    {units.filter((u) => u.propertyId === p.id).length} unités
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100 dark:border-zinc-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPropId(p.id);
                    setPropForm({
                      name: p.name,
                      type: p.type,
                      city: p.city,
                      address: p.address,
                      phone: p.phone,
                      email: p.email,
                      description: p.description,
                      imageUrl: p.imageUrl,
                      stars: p.stars,
                      buildingsCount: p.buildingsCount,
                      floorsCount: p.floorsCount,
                      isActive: p.isActive,
                    });
                    setShowPropModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-2.5 py-1.5 font-medium hover:bg-stone-50 dark:hover:bg-zinc-800"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Modifier
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePropertyActive(p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-2.5 py-1.5 font-medium hover:bg-stone-50 dark:hover:bg-zinc-800"
                >
                  {p.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {p.isActive ? 'Retirer du site' : 'Réactiver'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteProperty(p)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Supprimer
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Code & Nom</th>
                <th className="px-4 py-3 font-medium">Établissement</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Capacité</th>
                <th className="px-4 py-3 font-medium text-right">Nuit / Sem. / Mois</th>
                <th className="px-4 py-3 font-medium">Statut & Site</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
              {units.map((u) => (
                <tr key={u.id} className="hover:bg-stone-50/70 dark:hover:bg-zinc-800/40">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-stone-900 dark:text-zinc-100">
                      {u.code} · {u.name}
                    </div>
                    <div className="text-stone-500">
                      {u.category} · Étage {u.floor} · {u.areaSqm} m²
                    </div>
                  </td>
                  <td className="px-4 py-3 text-stone-600 dark:text-zinc-300">
                    {properties.find((p) => p.id === u.propertyId)?.name.replace('MUSA APPARTE ', '')}
                  </td>
                  <td className="px-4 py-3 capitalize">{u.unitKind}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {u.capacityAdults}A / {u.capacityChildren}E · {u.bedsCount} lit(s)
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num">
                    ${Number(u.priceNightUsd).toFixed(0)} / ${Number(u.priceWeekUsd).toFixed(0)} / $
                    {Number(u.priceMonthUsd).toFixed(0)}
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    <select
                      aria-label={`Statut de ${u.name}`}
                      value={u.status}
                      onChange={(e) => handleStatusChange(u, e.target.value as Unit['status'])}
                      className="rounded-md border border-stone-300 dark:border-zinc-700 bg-transparent px-2 py-1 text-xs"
                    >
                      <option value="disponible">Disponible</option>
                      <option value="occupe">Occupé</option>
                      <option value="reserve">Réservé</option>
                      <option value="en_nettoyage">En nettoyage</option>
                      <option value="en_maintenance">En maintenance</option>
                      <option value="indisponible">Indisponible</option>
                    </select>
                    <div className="text-[11px] text-stone-500">
                      {u.isPublished ? 'Publié sur le site' : 'Retiré du site'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggleUnitPublish(u)}
                      className="text-stone-600 dark:text-zinc-300 hover:underline"
                    >
                      {u.isPublished ? 'Retirer' : 'Publier'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUnitId(u.id);
                        setUnitForm({
                          propertyId: u.propertyId,
                          code: u.code,
                          name: u.name,
                          unitKind: u.unitKind,
                          category: u.category,
                          building: u.building,
                          floor: u.floor,
                          capacityAdults: u.capacityAdults,
                          capacityChildren: u.capacityChildren,
                          bedsCount: u.bedsCount,
                          areaSqm: u.areaSqm,
                          priceNightUsd: u.priceNightUsd,
                          priceWeekUsd: u.priceWeekUsd,
                          priceMonthUsd: u.priceMonthUsd,
                          amenitiesText: u.amenities.join(', '),
                          description: u.description,
                          imageUrl: u.imageUrl,
                          galleryUrls: u.galleryUrls || [],
                          status: u.status,
                          isPublished: u.isPublished,
                        });
                        setShowUnitModal(true);
                      }}
                      className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 hover:underline"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteUnit(u.id)}
                      className="inline-flex items-center gap-1 text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showPropModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProperty}
            className="w-full max-w-lg rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 my-8 text-xs"
          >
            <h3 className="font-display text-2xl font-semibold">
              {editingPropId ? 'Modifier l’établissement' : 'Nouvel établissement'}
            </h3>
            <MediaPickerField
              label="Photo de couverture de l’établissement"
              value={propForm.imageUrl}
              allowVideo={false}
              onChange={(url) => setPropForm((prev) => ({ ...prev, imageUrl: url }))}
            />
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Nom officiel de l’établissement
              </label>
              <input
                type="text"
                required
                placeholder="Ex: MUSA APPARTE Oasis"
                value={propForm.name}
                onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Type d’établissement
                </label>
                <select
                  value={propForm.type}
                  onChange={(e) => setPropForm({ ...propForm, type: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="hotel">Hôtel</option>
                  <option value="residence">Résidence meublée</option>
                  <option value="appartement_immeuble">Immeuble d’appartements</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Ville</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Kinshasa"
                  value={propForm.city}
                  onChange={(e) => setPropForm({ ...propForm, city: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Adresse complète
              </label>
              <input
                type="text"
                required
                placeholder="Ex: 14 Avenue des Ambassadeurs, Gombe"
                value={propForm.address}
                onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Téléphone réception
                </label>
                <input
                  type="text"
                  required
                  placeholder="+243 ..."
                  value={propForm.phone}
                  onChange={(e) => setPropForm({ ...propForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  placeholder="etablissement@musa-apparte.com"
                  value={propForm.email}
                  onChange={(e) => setPropForm({ ...propForm, email: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Description commerciale
              </label>
              <textarea
                rows={2}
                required
                placeholder="Présentation de l'établissement..."
                value={propForm.description}
                onChange={(e) => setPropForm({ ...propForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowPropModal(false);
                  setEditingPropId(null);
                }}
                className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 text-xs rounded-lg bg-amber-700 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {showUnitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveUnit}
            className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 my-8 text-xs"
          >
            <h3 className="font-display text-2xl font-semibold">
              {editingUnitId ? 'Modifier hébergement' : 'Nouvel hébergement'}
            </h3>
            <MediaPickerField
              label="Photo principale de la chambre ou de l’appartement"
              value={unitForm.imageUrl}
              allowVideo={false}
              onChange={(url) =>
                setUnitForm((prev) => ({
                  ...prev,
                  imageUrl: url,
                  galleryUrls: prev.galleryUrls.length > 0 ? prev.galleryUrls : [url],
                }))
              }
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Établissement de rattachement
                </label>
                <select
                  value={unitForm.propertyId}
                  onChange={(e) => setUnitForm({ ...unitForm, propertyId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Type d’hébergement
                </label>
                <select
                  value={unitForm.unitKind}
                  onChange={(e) => {
                    const nextKind = e.target.value;
                    setUnitForm((prev) => ({
                      ...prev,
                      unitKind: nextKind,
                      code: !editingUnitId
                        ? computeNextUnitCode(
                            units.map((u) => u.code),
                            nextKind
                          )
                        : prev.code,
                    }));
                  }}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="chambre">Chambre</option>
                  <option value="suite">Suite</option>
                  <option value="appartement">Appartement</option>
                  <option value="penthouse">Penthouse</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Code ou numéro d’unité{' '}
                  {!editingUnitId && (
                    <span className="text-amber-700 dark:text-amber-400 font-normal">(auto-incrémenté)</span>
                  )}
                </label>
                <input
                  type="text"
                  required
                  readOnly={!editingUnitId}
                  placeholder="Ex: CH-105 ou APT-204"
                  value={unitForm.code}
                  onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })}
                  className={`w-full rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-sm font-mono-num ${
                    !editingUnitId ? 'bg-stone-100 dark:bg-zinc-950/60 cursor-not-allowed text-stone-700 dark:text-zinc-300' : 'bg-transparent'
                  }`}
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Nom commercial
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Suite Panoramique Fleuve"
                  value={unitForm.name}
                  onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Tarif / nuit (USD)
                </label>
                <input
                  type="number"
                  required
                  value={unitForm.priceNightUsd}
                  onChange={(e) => setUnitForm({ ...unitForm, priceNightUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Tarif / semaine (USD)
                </label>
                <input
                  type="number"
                  required
                  value={unitForm.priceWeekUsd}
                  onChange={(e) => setUnitForm({ ...unitForm, priceWeekUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Tarif / mois (USD)
                </label>
                <input
                  type="number"
                  required
                  value={unitForm.priceMonthUsd}
                  onChange={(e) => setUnitForm({ ...unitForm, priceMonthUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Équipements inclus (séparés par des virgules)
              </label>
              <input
                type="text"
                placeholder="Wi-Fi Fibre, Climatisation, Balcon..."
                value={unitForm.amenitiesText}
                onChange={(e) => setUnitForm({ ...unitForm, amenitiesText: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Description détaillée
              </label>
              <textarea
                rows={2}
                required
                placeholder="Description affichée sur la fiche publique..."
                value={unitForm.description}
                onChange={(e) => setUnitForm({ ...unitForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs pt-1">
              <input
                type="checkbox"
                checked={unitForm.isPublished}
                onChange={(e) => setUnitForm({ ...unitForm, isPublished: e.target.checked })}
              />
              <span>Publier sur le site vitrine public</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowUnitModal(false);
                  setEditingUnitId(null);
                }}
                className="px-4 py-2 text-xs rounded-lg border border-stone-300 dark:border-zinc-700"
              >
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
