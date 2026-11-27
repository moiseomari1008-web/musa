import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Eye, EyeOff, Film, Plus, Search, Trash2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  Promotion,
  Property,
  Publication,
  RestaurantItem,
  RestaurantTable,
  SiteSettings,
  Unit,
} from '../../types/musa.ts';
import { isVideoMedia, MediaPickerField } from './MediaPickerField.tsx';
import { computeNextTableNumber, computeNextUnitCode } from '../../lib/codeGenerator.ts';

type CatalogTab = 'units' | 'properties' | 'restaurant' | 'galerie' | 'promotions';

interface PublicationsBootstrap {
  publications: Publication[];
  promotions: Promotion[];
  properties: Property[];
  units: Unit[];
  restaurantItems: RestaurantItem[];
  restaurantTables: RestaurantTable[];
  settings: SiteSettings | null;
}

export function PublicationsCatalogView() {
  const { apiFetch } = useAuth();
  const [tab, setTab] = useState<CatalogTab>('units');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [restaurantItems, setRestaurantItems] = useState<RestaurantItem[]>([]);
  const [restaurantTables, setRestaurantTables] = useState<RestaurantTable[]>([]);
  const [pubs, setPubs] = useState<Publication[]>([]);
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [siteVisuals, setSiteVisuals] = useState({
    heroImageUrl: '/src/assets/images/hero_musa_residence_1795730795673.jpg',
    restaurantImageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
    logoUrl: '/src/assets/images/musa_apparte_logo_1795730793467.jpg',
    slogan: '',
    description: '',
  });

  // Filtre Chambres & Appartements
  const [unitSearch, setUnitSearch] = useState('');
  const [unitPropertyFilter, setUnitPropertyFilter] = useState<string>('all');

  // Modal Chambres & Appartements
  const [showUnitModal, setShowUnitModal] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [extraPhotoPickerUrl, setExtraPhotoPickerUrl] = useState(
    '/src/assets/images/suite_royale_hotel_1795730795998.jpg'
  );
  const [unitForm, setUnitForm] = useState({
    propertyId: 1,
    code: '',
    name: '',
    unitKind: 'chambre' as Unit['unitKind'],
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
    status: 'disponible' as Unit['status'],
    isPublished: true,
  });

  // Modal Hôtels & Résidences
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

  // Modal Plat / Article Restaurant
  const [showDishModal, setShowDishModal] = useState(false);
  const [editingDishId, setEditingDishId] = useState<number | null>(null);
  const [dishForm, setDishForm] = useState({
    propertyId: 1,
    name: '',
    category: 'plat',
    priceUsd: '28',
    description: '',
    imageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
    isAvailable: true,
    isPublished: true,
  });

  // Modal Table Restaurant
  const [showTableModal, setShowTableModal] = useState(false);
  const [editingTableId, setEditingTableId] = useState<number | null>(null);
  const [tableForm, setTableForm] = useState({
    propertyId: 1,
    tableNumber: '',
    seats: 4,
    zone: 'Salle Principale',
    status: 'libre',
  });

  // Galerie Photos & Vidéos (Ajout / Modification)
  const [editingPubId, setEditingPubId] = useState<number | null>(null);
  const [pubForm, setPubForm] = useState({
    title: '',
    category: 'appartement',
    mediaType: 'image' as 'image' | 'video',
    mediaUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
    description: '',
    displayedPriceUsd: '250',
    isPublished: true,
  });

  // Promotions (Ajout / Modification)
  const [editingPromoId, setEditingPromoId] = useState<number | null>(null);
  const [promoForm, setPromoForm] = useState({
    title: '',
    code: '',
    discountPct: 10,
    description: '',
    validFrom: '2026-01-01',
    validTo: '2026-12-31',
    isActive: true,
  });

  const load = async () => {
    setError(null);
    try {
      const d = await apiFetch<PublicationsBootstrap>('/api/admin/publications');
      setPubs(d.publications || []);
      setPromos(d.promotions || []);
      setProperties(d.properties || []);
      setUnits(d.units || []);
      setRestaurantItems(d.restaurantItems || []);
      setRestaurantTables(d.restaurantTables || []);
      if (d.settings) {
        setSiteVisuals({
          heroImageUrl: d.settings.heroImageUrl || '/src/assets/images/hero_musa_residence_1795730795673.jpg',
          restaurantImageUrl:
            d.settings.restaurantImageUrl || '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
          logoUrl: d.settings.logoUrl || '/src/assets/images/musa_apparte_logo_1795730793467.jpg',
          slogan: d.settings.slogan || '',
          description: d.settings.description || '',
        });
      }
      if (d.properties?.length > 0 && !editingUnitId) {
        const firstId = d.properties[0].id;
        setUnitForm((prev) => ({ ...prev, propertyId: prev.propertyId || firstId }));
        setDishForm((prev) => ({ ...prev, propertyId: prev.propertyId || firstId }));
        setTableForm((prev) => ({ ...prev, propertyId: prev.propertyId || firstId }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement du catalogue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (unitPropertyFilter !== 'all' && u.propertyId !== Number(unitPropertyFilter)) return false;
      if (unitSearch.trim()) {
        const q = unitSearch.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.code.toLowerCase().includes(q) ||
          u.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [units, unitPropertyFilter, unitSearch]);

  const openCreateUnit = () => {
    setEditingUnitId(null);
    const nextCode = computeNextUnitCode(
      units.map((u) => u.code),
      'chambre'
    );
    setUnitForm({
      propertyId: properties[0]?.id || 1,
      code: nextCode,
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
      galleryUrls: [],
      status: 'disponible',
      isPublished: true,
    });
    setShowUnitModal(true);
  };

  const openEditUnit = (u: Unit) => {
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
      galleryUrls: Array.isArray(u.galleryUrls) ? u.galleryUrls : [],
      status: u.status,
      isPublished: u.isPublished,
    });
    setShowUnitModal(true);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanedGallery = unitForm.galleryUrls.filter(Boolean);
    const galleryUrls = cleanedGallery.includes(unitForm.imageUrl)
      ? cleanedGallery
      : [unitForm.imageUrl, ...cleanedGallery];

    const payload = {
      ...unitForm,
      galleryUrls,
      amenities: unitForm.amenitiesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      if (editingUnitId) {
        await apiFetch(`/api/admin/units/${editingUnitId}`, { method: 'PUT', body: JSON.stringify(payload) });
        setFeedback(`Hébergement « ${unitForm.name} » mis à jour sur le site public.`);
      } else {
        await apiFetch('/api/admin/units', { method: 'POST', body: JSON.stringify(payload) });
        setFeedback(`Hébergement « ${unitForm.name} » publié dans le catalogue.`);
      }
      setShowUnitModal(false);
      setEditingUnitId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    }
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingPropId) {
        await apiFetch(`/api/admin/properties/${editingPropId}`, {
          method: 'PUT',
          body: JSON.stringify(propForm),
        });
        setFeedback(`Établissement « ${propForm.name} » mis à jour sur le site public.`);
      } else {
        await apiFetch('/api/admin/properties', {
          method: 'POST',
          body: JSON.stringify(propForm),
        });
        setFeedback(`Établissement « ${propForm.name} » créé et publié.`);
      }
      setShowPropModal(false);
      setEditingPropId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingDishId) {
        await apiFetch(`/api/admin/restaurant/items/${editingDishId}`, {
          method: 'PUT',
          body: JSON.stringify(dishForm),
        });
        setFeedback(`Plat / service « ${dishForm.name} » mis à jour.`);
      } else {
        await apiFetch('/api/admin/restaurant/items', {
          method: 'POST',
          body: JSON.stringify(dishForm),
        });
        setFeedback(`Plat / service « ${dishForm.name} » ajouté au menu public.`);
      }
      setShowDishModal(false);
      setEditingDishId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur enregistrement plat.');
    }
  };

  const handleSaveTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (editingTableId) {
        await apiFetch(`/api/admin/restaurant/tables/${editingTableId}`, {
          method: 'PUT',
          body: JSON.stringify(tableForm),
        });
        setFeedback(`Table « ${tableForm.tableNumber} » mise à jour.`);
      } else {
        await apiFetch('/api/admin/restaurant/tables', {
          method: 'POST',
          body: JSON.stringify(tableForm),
        });
        setFeedback(`Table « ${tableForm.tableNumber} » ajoutée.`);
      }
      setShowTableModal(false);
      setEditingTableId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur enregistrement table.');
    }
  };

  if (loading) return <div className="h-64 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-sm text-stone-900 dark:text-zinc-100">
            Gestion complète du catalogue et des visuels du site public
          </h2>
          <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
            Importez vos photos et vidéos depuis votre appareil et mettez à jour toutes les fiches visibles sur le site vitrine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-950 rounded-lg border border-stone-200 dark:border-zinc-800">
          {(
            [
              ['units', `Chambres & Apparts (${units.length})`],
              ['properties', `Hôtels & Résidences (${properties.length})`],
              ['restaurant', `Restaurant & Bannières (${restaurantItems.length})`],
              ['galerie', `Galerie Photos/Vidéos (${pubs.length})`],
              ['promotions', `Promotions (${promos.length})`],
            ] as Array<[CatalogTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* ONGLET 1 : CHAMBRES, SUITES & APPARTEMENTS */}
      {tab === 'units' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-xs">
            <div className="flex flex-wrap items-end gap-3 flex-1">
              <div className="min-w-[220px] flex-1 max-w-sm">
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Rechercher une chambre ou un appartement
                </label>
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Nom, code (CH-101, APT-201)..."
                    value={unitSearch}
                    onChange={(e) => setUnitSearch(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent pl-8 pr-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Filtrer par établissement
                </label>
                <select
                  value={unitPropertyFilter}
                  onChange={(e) => setUnitPropertyFilter(e.target.value)}
                  className="rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
                >
                  <option value="all">Tous les établissements</option>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={openCreateUnit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="h-4 w-4" /> Ajouter chambre / appartement
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredUnits.map((u) => {
              const propName = properties.find((p) => p.id === u.propertyId)?.name || 'Établissement';
              return (
                <div
                  key={u.id}
                  className={`rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col ${
                    !u.isPublished ? 'opacity-75' : ''
                  }`}
                >
                  <div className="aspect-[16/9] bg-stone-100 dark:bg-zinc-950 overflow-hidden">
                    <img
                      src={u.imageUrl}
                      alt={u.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-stone-500 dark:text-zinc-400">
                        <span className="truncate">
                          {u.code} · {u.unitKind} · {u.areaSqm} m²
                        </span>
                        <span className={u.isPublished ? 'text-emerald-600 font-semibold' : 'text-stone-500 font-semibold'}>
                          {u.isPublished ? 'Publié' : 'Masqué'}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-zinc-100 mt-1">
                        {u.name}
                      </h3>
                      <p className="text-stone-500 dark:text-zinc-400 mt-0.5 truncate">{propName}</p>
                      <p className="text-stone-600 dark:text-zinc-300 mt-2 line-clamp-2">{u.description}</p>
                      <p className="font-mono-num font-semibold text-amber-700 dark:text-amber-400 mt-2">
                        ${Number(u.priceNightUsd).toFixed(0)} / nuit · ${Number(u.priceWeekUsd).toFixed(0)} / sem. · $
                        {Number(u.priceMonthUsd).toFixed(0)} / mois
                      </p>
                      <p className="text-[11px] text-stone-400 mt-1">
                        {u.galleryUrls?.length || 1} photo(s) dans la galerie de la fiche
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => openEditUnit(u)}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 text-white px-3 py-1.5 font-medium"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Modifier photo & infos
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/units/${u.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ ...u, isPublished: !u.isPublished }),
                          });
                          setFeedback(
                            u.isPublished
                              ? `« ${u.name} » retiré du site public.`
                              : `« ${u.name} » publié sur le site public.`
                          );
                          load();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-2.5 py-1.5"
                      >
                        {u.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {u.isPublished ? 'Retirer' : 'Publier'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Supprimer définitivement « ${u.name} » ?`)) return;
                          try {
                            await apiFetch(`/api/admin/units/${u.id}`, { method: 'DELETE' });
                            setFeedback(`Hébergement « ${u.name} » supprimé.`);
                            load();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Suppression impossible.');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Supprimer
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ONGLET 2 : HÔTELS & RÉSIDENCES */}
      {tab === 'properties' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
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
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" /> Ajouter un établissement
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {properties.map((p) => (
              <div
                key={p.id}
                className={`rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col ${
                  !p.isActive ? 'opacity-75' : ''
                }`}
              >
                <div className="aspect-[16/9] overflow-hidden bg-stone-100 dark:bg-zinc-950">
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4 text-xs">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-stone-500">
                      <span className="capitalize">
                        {p.type.replace('_', ' ')} · {p.city} · {p.stars}★
                      </span>
                      <span className={p.isActive ? 'text-emerald-600 font-semibold' : 'text-red-600 font-semibold'}>
                        {p.isActive ? 'Visible sur le site' : 'Retiré du site'}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-semibold">{p.name}</h3>
                    <p className="text-stone-600 dark:text-zinc-400">{p.description}</p>
                    <p className="text-stone-500 pt-2 border-t border-stone-100 dark:border-zinc-800">
                      {p.address} · {p.phone}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-100 dark:border-zinc-800">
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
                      className="inline-flex items-center gap-1 rounded-lg bg-stone-900 dark:bg-zinc-800 text-white px-3 py-1.5 font-medium"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Modifier photo & infos
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/properties/${p.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ ...p, isActive: !p.isActive }),
                        });
                        setFeedback(
                          p.isActive
                            ? `« ${p.name} » retiré du site public.`
                            : `« ${p.name} » réactivé sur le site public.`
                        );
                        load();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-2.5 py-1.5"
                    >
                      {p.isActive ? 'Retirer' : 'Réactiver'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Supprimer définitivement « ${p.name} » ?`)) return;
                        try {
                          await apiFetch(`/api/admin/properties/${p.id}`, { method: 'DELETE' });
                          setFeedback(`Établissement « ${p.name} » supprimé.`);
                          load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Suppression impossible.');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Supprimer
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ONGLET 3 : RESTAURANT, PLATS, TABLES & BANNIÈRES DU SITE */}
      {tab === 'restaurant' && (
        <div className="space-y-6">
          {/* Visuels de couverture du site public */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/publications/site-visuals', {
                method: 'PATCH',
                body: JSON.stringify(siteVisuals),
              });
              setFeedback('Visuels principaux et textes d’accueil mis à jour sur le site public.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4 text-xs"
          >
            <div>
              <h3 className="font-semibold text-sm">Bannières & Visuels principaux de la page d’accueil</h3>
              <p className="text-stone-500 dark:text-zinc-400 mt-0.5">
                Modifiez les grandes photos d’accueil, de la section restaurant et le logo affiché aux visiteurs.
              </p>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <MediaPickerField
                label="Grande photo d’accueil (Bannière Hero)"
                value={siteVisuals.heroImageUrl}
                allowVideo={false}
                onChange={(url) => setSiteVisuals((prev) => ({ ...prev, heroImageUrl: url }))}
              />
              <MediaPickerField
                label="Photo principale section Restaurant & Gastronomie"
                value={siteVisuals.restaurantImageUrl}
                allowVideo={false}
                onChange={(url) => setSiteVisuals((prev) => ({ ...prev, restaurantImageUrl: url }))}
              />
              <MediaPickerField
                label="Logo / Emblème (Page À propos)"
                value={siteVisuals.logoUrl}
                allowVideo={false}
                onChange={(url) => setSiteVisuals((prev) => ({ ...prev, logoUrl: url }))}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Slogan principal d’accueil
                </label>
                <input
                  type="text"
                  value={siteVisuals.slogan}
                  onChange={(e) => setSiteVisuals({ ...siteVisuals, slogan: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Présentation publique de l’établissement
                </label>
                <input
                  type="text"
                  value={siteVisuals.description}
                  onChange={(e) => setSiteVisuals({ ...siteVisuals, description: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 font-semibold"
              >
                Enregistrer les bannières du site
              </button>
            </div>
          </form>

          {/* Carte Restaurant, Plats & Room Service */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-sm">Carte Restaurant, Plats, Boissons & Room Service</h3>
                <p className="text-xs text-stone-500">
                  Chaque plat publié apparaît sur la page Gastronomie et dans le récapitulatif d’accueil.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingDishId(null);
                  setDishForm({
                    propertyId: properties[0]?.id || 1,
                    name: '',
                    category: 'plat',
                    priceUsd: '28',
                    description: '',
                    imageUrl: '/src/assets/images/restaurant_gastronomie_1795730796443.jpg',
                    isAvailable: true,
                    isPublished: true,
                  });
                  setShowDishModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" /> Ajouter un plat / service
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {restaurantItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 flex flex-col justify-between gap-3 text-xs"
                >
                  <div className="flex gap-3">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-20 w-20 rounded-lg object-cover shrink-0 border border-stone-200 dark:border-zinc-800"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-sm text-stone-900 dark:text-zinc-100">{item.name}</p>
                        <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                          ${Number(item.priceUsd).toFixed(2)}
                        </span>
                      </div>
                      <p className="text-stone-500 capitalize mt-0.5">
                        {item.category.replace('_', ' ')} · {item.isPublished ? 'Publié' : 'Masqué'}
                      </p>
                      <p className="text-stone-600 dark:text-zinc-400 mt-1 line-clamp-2">{item.description}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDishId(item.id);
                        setDishForm({
                          propertyId: item.propertyId,
                          name: item.name,
                          category: item.category,
                          priceUsd: item.priceUsd,
                          description: item.description,
                          imageUrl: item.imageUrl,
                          isAvailable: item.isAvailable,
                          isPublished: item.isPublished,
                        });
                        setShowDishModal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-stone-900 dark:bg-zinc-800 text-white px-2.5 py-1 font-medium"
                    >
                      <Edit3 className="h-3 w-3" /> Modifier
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/restaurant/items/${item.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ ...item, isPublished: !item.isPublished }),
                        });
                        load();
                      }}
                      className="rounded-md border border-stone-300 dark:border-zinc-700 px-2.5 py-1"
                    >
                      {item.isPublished ? 'Retirer' : 'Publier'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Supprimer le plat « ${item.name} » ?`)) return;
                        await apiFetch(`/api/admin/restaurant/items/${item.id}`, { method: 'DELETE' });
                        setFeedback('Article restaurant supprimé.');
                        load();
                      }}
                      className="rounded-md border border-red-200 dark:border-red-900 px-2.5 py-1 text-red-600"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tables & Espaces du Restaurant */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-sm">Tables & Espaces du Restaurant</h3>
                <p className="text-xs text-stone-500">
                  Gérez les tables, zones (Terrasse, Salon VIP, Salle Principale) et capacités.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingTableId(null);
                  setTableForm({
                    propertyId: properties[0]?.id || 1,
                    tableNumber: computeNextTableNumber(restaurantTables.map((t) => t.tableNumber)),
                    seats: 4,
                    zone: 'Salle Principale',
                    status: 'libre',
                  });
                  setShowTableModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" /> Ajouter une table
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Table / Espace</th>
                    <th className="px-4 py-3 font-medium">Établissement</th>
                    <th className="px-4 py-3 font-medium">Zone</th>
                    <th className="px-4 py-3 font-medium text-right">Couverts</th>
                    <th className="px-4 py-3 font-medium">Statut</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                  {restaurantTables.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-semibold">{t.tableNumber}</td>
                      <td className="px-4 py-3 text-stone-500">
                        {properties.find((p) => p.id === t.propertyId)?.name.replace('MUSA APPARTE ', '')}
                      </td>
                      <td className="px-4 py-3">{t.zone}</td>
                      <td className="px-4 py-3 text-right font-mono-num">{t.seats}</td>
                      <td className="px-4 py-3 capitalize">{t.status}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTableId(t.id);
                            setTableForm({
                              propertyId: t.propertyId,
                              tableNumber: t.tableNumber,
                              seats: t.seats,
                              zone: t.zone,
                              status: t.status,
                            });
                            setShowTableModal(true);
                          }}
                          className="text-amber-700 dark:text-amber-400 hover:underline"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Supprimer la table ${t.tableNumber} ?`)) return;
                            try {
                              await apiFetch(`/api/admin/restaurant/tables/${t.id}`, { method: 'DELETE' });
                              setFeedback('Table supprimée.');
                              load();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Suppression impossible.');
                            }
                          }}
                          className="text-red-600 hover:underline"
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ONGLET 4 : GALERIE PHOTOS & VIDÉOS */}
      {tab === 'galerie' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              if (editingPubId) {
                await apiFetch(`/api/admin/publications/${editingPubId}`, {
                  method: 'PUT',
                  body: JSON.stringify(pubForm),
                });
                setFeedback(`Publication « ${pubForm.title} » mise à jour.`);
                setEditingPubId(null);
              } else {
                await apiFetch('/api/admin/publications', {
                  method: 'POST',
                  body: JSON.stringify(pubForm),
                });
                setFeedback('Publication mise en ligne sur la galerie publique du site.');
              }
              setPubForm({
                title: '',
                category: 'appartement',
                mediaType: 'image',
                mediaUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
                description: '',
                displayedPriceUsd: '250',
                isPublished: true,
              });
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3.5 text-xs h-fit"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">
                {editingPubId ? 'Modifier la publication' : 'Publier une photo ou vidéo dans la galerie'}
              </h3>
              {editingPubId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPubId(null);
                    setPubForm({
                      title: '',
                      category: 'appartement',
                      mediaType: 'image',
                      mediaUrl: '/src/assets/images/appartement_penthouse_1795730795652.jpg',
                      description: '',
                      displayedPriceUsd: '250',
                      isPublished: true,
                    });
                  }}
                  className="text-stone-500 hover:underline"
                >
                  Annuler la modification
                </button>
              )}
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Titre de la publication
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Visite vidéo Suite Présidentielle"
                value={pubForm.title}
                onChange={(e) => setPubForm({ ...pubForm, title: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Catégorie affichée
                </label>
                <select
                  value={pubForm.category}
                  onChange={(e) => setPubForm({ ...pubForm, category: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="hotel">Hôtel</option>
                  <option value="appartement">Appartement</option>
                  <option value="chambre">Chambre</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="service">Service</option>
                  <option value="video">Vidéo</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Type de média
                </label>
                <select
                  value={pubForm.mediaType}
                  onChange={(e) => setPubForm({ ...pubForm, mediaType: e.target.value as 'image' | 'video' })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="image">Photo</option>
                  <option value="video">Vidéo</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Tarif affiché (USD)
                </label>
                <input
                  type="number"
                  placeholder="Ex: 250"
                  value={pubForm.displayedPriceUsd}
                  onChange={(e) => setPubForm({ ...pubForm, displayedPriceUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <MediaPickerField
              label="Choisir une photo ou une vidéo depuis votre appareil"
              value={pubForm.mediaUrl}
              mediaType={pubForm.mediaType}
              allowVideo={true}
              onChange={(url, detectedType) =>
                setPubForm((prev) => ({
                  ...prev,
                  mediaUrl: url,
                  mediaType: detectedType || prev.mediaType,
                }))
              }
            />

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Description publique
              </label>
              <textarea
                rows={2}
                required
                placeholder="Texte visible par les visiteurs dans la galerie..."
                value={pubForm.description}
                onChange={(e) => setPubForm({ ...pubForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 font-semibold"
            >
              {editingPubId ? 'Enregistrer les modifications' : 'Publier sur le site'}
            </button>
          </form>

          <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-stone-100 dark:divide-zinc-800 text-xs h-fit">
            {pubs.map((pub) => {
              const video = isVideoMedia(pub.mediaUrl, pub.mediaType);
              return (
                <div key={pub.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-14 w-20 rounded-lg overflow-hidden bg-stone-200 dark:bg-zinc-950 shrink-0 relative">
                      {video ? (
                        <video src={pub.mediaUrl} className="h-full w-full object-cover" muted />
                      ) : (
                        <img
                          src={pub.mediaUrl}
                          alt={pub.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                      {video && (
                        <span className="absolute bottom-1 right-1 bg-black/70 text-white rounded p-0.5">
                          <Film className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{pub.title}</p>
                      <p className="text-stone-500">
                        {pub.category} · {video ? 'Vidéo' : 'Photo'} ·{' '}
                        {pub.isPublished ? 'Publié sur le site' : 'Masqué / Retiré'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPubId(pub.id);
                        setPubForm({
                          title: pub.title,
                          category: pub.category,
                          mediaType: pub.mediaType === 'video' ? 'video' : 'image',
                          mediaUrl: pub.mediaUrl,
                          description: pub.description,
                          displayedPriceUsd: pub.displayedPriceUsd || '',
                          isPublished: pub.isPublished,
                        });
                      }}
                      className="rounded-md bg-stone-900 dark:bg-zinc-800 text-white px-2.5 py-1"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/publications/${pub.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isPublished: !pub.isPublished }),
                        });
                        setFeedback(
                          pub.isPublished
                            ? `Publication « ${pub.title} » retirée du site public.`
                            : `Publication « ${pub.title} » activée sur le site public.`
                        );
                        load();
                      }}
                      className="rounded-md border border-stone-300 dark:border-zinc-700 px-2.5 py-1"
                    >
                      {pub.isPublished ? 'Retirer' : 'Publier'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Supprimer définitivement « ${pub.title} » ?`)) return;
                        await apiFetch(`/api/admin/publications/${pub.id}`, { method: 'DELETE' });
                        setFeedback('Publication supprimée.');
                        load();
                      }}
                      className="rounded-md border border-red-200 dark:border-red-900 px-2.5 py-1 text-red-600"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ONGLET 5 : PROMOTIONS & CODES PROMO */}
      {tab === 'promotions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (editingPromoId) {
                await apiFetch(`/api/admin/promotions/${editingPromoId}`, {
                  method: 'PUT',
                  body: JSON.stringify(promoForm),
                });
                setFeedback(`Promotion « ${promoForm.code} » mise à jour.`);
                setEditingPromoId(null);
              } else {
                await apiFetch('/api/admin/promotions', {
                  method: 'POST',
                  body: JSON.stringify(promoForm),
                });
                setFeedback('Offre promotionnelle publiée et utilisable lors des réservations.');
              }
              setPromoForm({
                title: '',
                code: '',
                discountPct: 10,
                description: '',
                validFrom: '2026-01-01',
                validTo: '2026-12-31',
                isActive: true,
              });
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3.5 text-xs h-fit"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">
                {editingPromoId ? 'Modifier la promotion' : 'Créer une promotion / code promo'}
              </h3>
              {editingPromoId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPromoId(null);
                    setPromoForm({
                      title: '',
                      code: '',
                      discountPct: 10,
                      description: '',
                      validFrom: '2026-01-01',
                      validTo: '2026-12-31',
                      isActive: true,
                    });
                  }}
                  className="text-stone-500 hover:underline"
                >
                  Annuler
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Titre de l’offre promotionnelle
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Offre Séjour Exécutif"
                  value={promoForm.title}
                  onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Code promo client
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: VIP20"
                  value={promoForm.code}
                  onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Pourcentage de réduction (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={promoForm.discountPct}
                  onChange={(e) => setPromoForm({ ...promoForm, discountPct: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Date de début de validité
                </label>
                <input
                  type="date"
                  value={promoForm.validFrom}
                  onChange={(e) => setPromoForm({ ...promoForm, validFrom: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Date de fin de validité
                </label>
                <input
                  type="date"
                  value={promoForm.validTo}
                  onChange={(e) => setPromoForm({ ...promoForm, validTo: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-2.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Conditions d’application de l’offre
              </label>
              <textarea
                rows={2}
                required
                placeholder="Ex: Valable sur les appartements meublés pour tout séjour de 5 nuits minimum..."
                value={promoForm.description}
                onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 font-semibold"
            >
              {editingPromoId ? 'Enregistrer la promotion' : 'Créer promotion'}
            </button>
          </form>

          <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 divide-y divide-stone-100 dark:divide-zinc-800 text-xs h-fit">
            {promos.map((pr) => (
              <div key={pr.id} className="p-3.5 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 font-semibold">
                    <span>{pr.title}</span>
                    <span className="font-mono-num text-amber-700 dark:text-amber-400">
                      {pr.code} (-{pr.discountPct}%)
                    </span>
                  </div>
                  <p className="text-stone-500 mt-1">{pr.description}</p>
                  <p className="text-stone-400 mt-0.5">
                    Du {pr.validFrom} au {pr.validTo} · {pr.isActive ? 'Active' : 'Retirée'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPromoId(pr.id);
                      setPromoForm({
                        title: pr.title,
                        code: pr.code,
                        discountPct: pr.discountPct,
                        description: pr.description,
                        validFrom: pr.validFrom,
                        validTo: pr.validTo,
                        isActive: pr.isActive,
                      });
                    }}
                    className="rounded-md bg-stone-900 dark:bg-zinc-800 text-white px-2.5 py-1"
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/promotions/${pr.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: !pr.isActive }),
                      });
                      load();
                    }}
                    className="rounded-md border border-stone-300 dark:border-zinc-700 px-2.5 py-1"
                  >
                    {pr.isActive ? 'Retirer' : 'Activer'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Supprimer la promotion « ${pr.code} » ?`)) return;
                      await apiFetch(`/api/admin/promotions/${pr.id}`, { method: 'DELETE' });
                      setFeedback('Promotion supprimée.');
                      load();
                    }}
                    className="rounded-md border border-red-200 dark:border-red-900 px-2.5 py-1 text-red-600"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL CHAMBRE / APPARTEMENT */}
      {showUnitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveUnit}
            className="w-full max-w-2xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 my-8 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold">
                {editingUnitId ? 'Modifier la fiche et les photos de l’hébergement' : 'Nouvel hébergement public'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUnitModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <MediaPickerField
              label="Photo principale affichée sur le catalogue du site"
              value={unitForm.imageUrl}
              allowVideo={false}
              onChange={(url) => setUnitForm((prev) => ({ ...prev, imageUrl: url }))}
            />

            <div className="space-y-2 border-t border-stone-100 dark:border-zinc-800 pt-3">
              <p className="font-medium text-stone-600 dark:text-zinc-400">
                Galerie de photos secondaires (page Détails)
              </p>
              {unitForm.galleryUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {unitForm.galleryUrls.map((gUrl, idx) => (
                    <div
                      key={`${gUrl}-${idx}`}
                      className="relative h-16 w-24 rounded-lg overflow-hidden border border-stone-200 dark:border-zinc-700"
                    >
                      <img src={gUrl} alt={`Galerie ${idx + 1}`} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setUnitForm((prev) => ({
                            ...prev,
                            galleryUrls: prev.galleryUrls.filter((_, i) => i !== idx),
                          }))
                        }
                        title="Retirer cette photo"
                        className="absolute top-1 right-1 rounded bg-black/75 text-white p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <MediaPickerField
                label="Ajouter une photo supplémentaire à la galerie"
                value={extraPhotoPickerUrl}
                allowVideo={false}
                onChange={(url) => {
                  setExtraPhotoPickerUrl(url);
                  setUnitForm((prev) => ({
                    ...prev,
                    galleryUrls: prev.galleryUrls.includes(url) ? prev.galleryUrls : [...prev.galleryUrls, url],
                  }));
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    const nextKind = e.target.value as Unit['unitKind'];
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  placeholder="Ex: CH-101"
                  value={unitForm.code}
                  onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })}
                  className={`w-full rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-sm font-mono-num ${
                    !editingUnitId ? 'bg-stone-100 dark:bg-zinc-950/60 cursor-not-allowed text-stone-700 dark:text-zinc-300' : 'bg-transparent'
                  }`}
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Nom commercial affiché
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Suite Royale Ambassadeur"
                  value={unitForm.name}
                  onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Catégorie / Standing
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Suite Présidentielle"
                  value={unitForm.category}
                  onChange={(e) => setUnitForm({ ...unitForm, category: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Bâtiment / Aile</label>
                <input
                  type="text"
                  value={unitForm.building}
                  onChange={(e) => setUnitForm({ ...unitForm, building: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Étage</label>
                <input
                  type="number"
                  value={unitForm.floor}
                  onChange={(e) => setUnitForm({ ...unitForm, floor: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Surface (m²)</label>
                <input
                  type="number"
                  value={unitForm.areaSqm}
                  onChange={(e) => setUnitForm({ ...unitForm, areaSqm: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Nombre de lits</label>
                <input
                  type="number"
                  min={1}
                  value={unitForm.bedsCount}
                  onChange={(e) => setUnitForm({ ...unitForm, bedsCount: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Adultes max</label>
                <input
                  type="number"
                  min={1}
                  value={unitForm.capacityAdults}
                  onChange={(e) => setUnitForm({ ...unitForm, capacityAdults: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Enfants max</label>
                <input
                  type="number"
                  min={0}
                  value={unitForm.capacityChildren}
                  onChange={(e) => setUnitForm({ ...unitForm, capacityChildren: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Tarif / nuit ($)</label>
                <input
                  type="number"
                  required
                  value={unitForm.priceNightUsd}
                  onChange={(e) => setUnitForm({ ...unitForm, priceNightUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Tarif / sem. ($)</label>
                <input
                  type="number"
                  required
                  value={unitForm.priceWeekUsd}
                  onChange={(e) => setUnitForm({ ...unitForm, priceWeekUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Tarif / mois ($)</label>
                <input
                  type="number"
                  required
                  value={unitForm.priceMonthUsd}
                  onChange={(e) => setUnitForm({ ...unitForm, priceMonthUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Équipements inclus (séparés par des virgules)
                </label>
                <input
                  type="text"
                  value={unitForm.amenitiesText}
                  onChange={(e) => setUnitForm({ ...unitForm, amenitiesText: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Statut opérationnel
                </label>
                <select
                  value={unitForm.status}
                  onChange={(e) => setUnitForm({ ...unitForm, status: e.target.value as Unit['status'] })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="disponible">Disponible</option>
                  <option value="occupe">Occupé</option>
                  <option value="reserve">Réservé</option>
                  <option value="en_nettoyage">En nettoyage</option>
                  <option value="en_maintenance">En maintenance</option>
                  <option value="indisponible">Indisponible</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Description affichée sur le site public
              </label>
              <textarea
                rows={3}
                required
                value={unitForm.description}
                onChange={(e) => setUnitForm({ ...unitForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={unitForm.isPublished}
                onChange={(e) => setUnitForm({ ...unitForm, isPublished: e.target.checked })}
              />
              <span>Publier immédiatement cet hébergement sur le site public</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowUnitModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-700 text-white font-semibold">
                Enregistrer sur le site
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ÉTABLISSEMENT */}
      {showPropModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProperty}
            className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 my-8 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold">
                {editingPropId ? 'Modifier l’établissement et sa photo' : 'Nouvel établissement'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPropModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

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
                value={propForm.name}
                onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2">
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
                  value={propForm.city}
                  onChange={(e) => setPropForm({ ...propForm, city: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Étoiles</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={propForm.stars}
                  onChange={(e) => setPropForm({ ...propForm, stars: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Adresse complète</label>
              <input
                type="text"
                required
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
                  value={propForm.phone}
                  onChange={(e) => setPropForm({ ...propForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Adresse e-mail</label>
                <input
                  type="email"
                  required
                  value={propForm.email}
                  onChange={(e) => setPropForm({ ...propForm, email: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Description commerciale publique
              </label>
              <textarea
                rows={2}
                required
                value={propForm.description}
                onChange={(e) => setPropForm({ ...propForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={propForm.isActive}
                onChange={(e) => setPropForm({ ...propForm, isActive: e.target.checked })}
              />
              <span>Afficher cet établissement sur le site public</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowPropModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-700 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PLAT / ARTICLE RESTAURANT */}
      {showDishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveDish}
            className="w-full max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 my-8 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold">
                {editingDishId ? 'Modifier le plat ou service' : 'Ajouter un plat / service'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDishModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <MediaPickerField
              label="Photo du plat, boisson ou service"
              value={dishForm.imageUrl}
              allowVideo={false}
              onChange={(url) => setDishForm((prev) => ({ ...prev, imageUrl: url }))}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Établissement</label>
                <select
                  value={dishForm.propertyId}
                  onChange={(e) => setDishForm({ ...dishForm, propertyId: Number(e.target.value) })}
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
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Catégorie</label>
                <select
                  value={dishForm.category}
                  onChange={(e) => setDishForm({ ...dishForm, category: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="entree">Entrée</option>
                  <option value="plat">Plat principal</option>
                  <option value="dessert">Dessert</option>
                  <option value="boisson">Boisson & Lounge</option>
                  <option value="room_service">Room Service</option>
                  <option value="service">Service & Extra</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Nom du plat ou service
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Capitaine braisé sauce citronnelle"
                  value={dishForm.name}
                  onChange={(e) => setDishForm({ ...dishForm, name: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Prix (USD)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={dishForm.priceUsd}
                  onChange={(e) => setDishForm({ ...dishForm, priceUsd: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Description gastronomique
              </label>
              <textarea
                rows={2}
                required
                value={dishForm.description}
                onChange={(e) => setDishForm({ ...dishForm, description: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={dishForm.isAvailable}
                  onChange={(e) => setDishForm({ ...dishForm, isAvailable: e.target.checked })}
                />
                <span>Disponible à la commande</span>
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={dishForm.isPublished}
                  onChange={(e) => setDishForm({ ...dishForm, isPublished: e.target.checked })}
                />
                <span>Afficher sur le site public</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-stone-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowDishModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-700 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL TABLE RESTAURANT */}
      {showTableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveTable}
            className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3 my-8 text-xs"
          >
            <h3 className="font-display text-2xl font-semibold">
              {editingTableId ? 'Modifier la table' : 'Nouvelle table restaurant'}
            </h3>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Établissement</label>
              <select
                value={tableForm.propertyId}
                onChange={(e) => setTableForm({ ...tableForm, propertyId: Number(e.target.value) })}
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
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Numéro de table{' '}
                  {!editingTableId && (
                    <span className="text-amber-700 dark:text-amber-400 font-normal">(auto-incrémenté)</span>
                  )}
                </label>
                <input
                  type="text"
                  required
                  readOnly={!editingTableId}
                  placeholder="Ex: T-01"
                  value={tableForm.tableNumber}
                  onChange={(e) => setTableForm({ ...tableForm, tableNumber: e.target.value })}
                  className={`w-full rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-sm font-mono-num ${
                    !editingTableId ? 'bg-stone-100 dark:bg-zinc-950/60 cursor-not-allowed text-stone-700 dark:text-zinc-300' : 'bg-transparent'
                  }`}
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                  Nombre de places
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={tableForm.seats}
                  onChange={(e) => setTableForm({ ...tableForm, seats: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Zone / Espace</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Terrasse Piscine"
                  value={tableForm.zone}
                  onChange={(e) => setTableForm({ ...tableForm, zone: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Statut</label>
                <select
                  value={tableForm.status}
                  onChange={(e) => setTableForm({ ...tableForm, status: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
                >
                  <option value="libre">Libre</option>
                  <option value="occupee">Occupée</option>
                  <option value="reservee">Réservée</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTableModal(false)}
                className="px-4 py-2 rounded-lg border border-stone-300 dark:border-zinc-700"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-700 text-white font-semibold">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
