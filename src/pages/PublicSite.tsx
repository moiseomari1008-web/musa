import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Film,
  MapPin,
  Maximize2,
  Moon,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Utensils,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useTheme } from '../context/ThemeContext.tsx';
import { AnimatedCounter } from '../components/AnimatedCounter.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { MusaLogo } from '../components/MusaLogo.tsx';
import { ParticleField } from '../components/ParticleField.tsx';
import { WhatsAppWidget } from '../components/WhatsAppWidget.tsx';
import { InvoicePreviewModal, type PrintableInvoiceData } from '../components/InvoicePreview.tsx';
import { BookingModal } from './BookingModalAlias.ts';
import { ComboSelect } from '../components/ComboSelect.tsx';
import type {
  Promotion,
  Property,
  Publication,
  Reservation,
  RestaurantItem,
  Review,
  SiteSettings,
  Unit,
} from '../types/musa.ts';
import { exportInvoicePdf } from '../lib/exportUtils.ts';

export type PublicPageId =
  | 'accueil'
  | 'hotels'
  | 'appartements'
  | 'chambres'
  | 'details'
  | 'restaurant'
  | 'services'
  | 'galerie'
  | 'promotions'
  | 'apropos'
  | 'contact'
  | 'faq'
  | 'cgv'
  | 'confidentialite'
  | 'suivi';

const PAGE_LABELS: Record<PublicPageId, string> = {
  accueil: 'Accueil',
  hotels: 'Nos hôtels',
  appartements: 'Nos appartements',
  chambres: 'Nos chambres',
  details: 'Détails hébergement',
  restaurant: 'Restaurant & gastronomie',
  services: 'Nos services',
  galerie: 'Galerie photos et vidéos',
  promotions: 'Promotions et offres',
  apropos: 'À propos de nous',
  contact: 'Contact',
  faq: 'FAQ',
  cgv: 'Conditions générales',
  confidentialite: 'Politique de confidentialité',
  suivi: 'Suivi de réservation',
};

const FAQ_ITEMS = [
  {
    q: 'Puis-je réserver une chambre ou un appartement sans créer de compte ?',
    a: 'Oui. Notre moteur de réservation public vous permet de réserver immédiatement avec vos coordonnées et de suivre votre séjour à tout moment grâce à votre référence unique.',
  },
  {
    q: 'Quelles devises et moyens de paiement acceptez-vous ?',
    a: 'MUSA APPARTE accepte les règlements en USD et en Francs Congolais (CDF) par carte bancaire, Mobile Money, virement bancaire ou espèces à la réception.',
  },
  {
    q: 'Les appartements meublés incluent-ils les services hôteliers ?',
    a: 'Oui, chaque appartement bénéficie du ménage régulier, de la conciergerie 24/7, du room service gastronomique et de l’accès aux infrastructures de la résidence.',
  },
  {
    q: 'Comment fonctionne la politique d’annulation et de prolongation ?',
    a: 'Vous pouvez annuler sans frais jusqu’à 48 heures avant votre arrivée et demander une prolongation directement auprès de la réception selon les disponibilités en temps réel.',
  },
];

interface PublicSiteProps {
  onOpenAdmin: () => void;
}

export function PublicSite({ onOpenAdmin }: PublicSiteProps) {
  const { theme, toggleTheme } = useTheme();
  const [page, setPage] = useState<PublicPageId>('accueil');
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [restaurantItems, setRestaurantItems] = useState<RestaurantItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 2);

  const [checkIn, setCheckIn] = useState(today.toISOString().slice(0, 10));
  const [checkOut, setCheckOut] = useState(tomorrow.toISOString().slice(0, 10));
  const [filterPropertyId, setFilterPropertyId] = useState<string>('all');
  const [filterKind, setFilterKind] = useState<string>('all');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [availableIds, setAvailableIds] = useState<number[] | null>(null);
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);

  const [selectedUnit, setSelectedUnit] = useState<Unit | null>(null);
  const [bookingUnit, setBookingUnit] = useState<Unit | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<Publication | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<PrintableInvoiceData | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Suivi de réservation
  const [trackRef, setTrackRef] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackedResults, setTrackedResults] = useState<
    Array<Reservation & { unit: Unit | null; property: Property | null; invoice: any }>
  >([]);
  const [trackSearched, setTrackSearched] = useState(false);

  // Formulaire de contact
  const [contactForm, setContactForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    fetch('/api/public/bootstrap')
      .then((r) => r.json())
      .then((data) => {
        setSettings(data.settings);
        setProperties(data.properties || []);
        setUnits(data.units || []);
        setPromotions(data.promotions || []);
        setPublications(data.publications || []);
        setRestaurantItems(data.restaurantItems || []);
        setReviews(data.reviews || []);
        if (data.units?.length > 0) setSelectedUnit(data.units[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  const navigate = (target: PublicPageId, unit?: Unit) => {
    if (unit) setSelectedUnit(unit);
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchAvailability = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAvailabilityMessage(null);
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      adults: String(adults),
      children: String(children),
    });
    if (filterPropertyId !== 'all') params.set('propertyId', filterPropertyId);
    if (filterKind !== 'all') params.set('unitKind', filterKind);

    const res = await fetch(`/api/public/availability?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) {
      setAvailabilityMessage(data.error || 'Vérification impossible.');
      return;
    }
    const ids = (data.availableUnits || []).map((u: Unit) => u.id);
    setAvailableIds(ids);
    setAvailabilityMessage(
      `${ids.length} hébergement(s) disponible(s) pour ${data.nights} nuit(s) du ${checkIn} au ${checkOut}.`
    );
    if (page === 'accueil') {
      navigate(filterKind === 'appartement' || filterKind === 'penthouse' ? 'appartements' : 'chambres');
    }
  };

  const handleTrackReservation = async (e?: React.FormEvent, overrideRef?: string, overrideEmail?: string) => {
    e?.preventDefault();
    const refVal = overrideRef ?? trackRef;
    const emailVal = overrideEmail ?? trackEmail;
    const params = new URLSearchParams();
    if (refVal) params.set('reference', refVal);
    if (emailVal) params.set('email', emailVal);
    const res = await fetch(`/api/public/reservations/track?${params.toString()}`);
    const data = await res.json();
    setTrackedResults(data.reservations || []);
    setTrackSearched(true);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/public/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(contactForm),
    });
    if (res.ok) {
      setContactSent(true);
      setContactForm({ name: '', email: '', phone: '', subject: '', message: '' });
    }
  };

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (page === 'appartements' && u.unitKind !== 'appartement' && u.unitKind !== 'penthouse') return false;
      if (page === 'chambres' && u.unitKind !== 'chambre' && u.unitKind !== 'suite') return false;
      if (filterPropertyId !== 'all' && u.propertyId !== Number(filterPropertyId)) return false;
      if (availableIds !== null && !availableIds.includes(u.id)) return false;
      return true;
    });
  }, [units, page, filterPropertyId, availableIds]);

  const exchangeRateCdf = Number(settings?.exchangeRateCdf ?? 2850);

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Bar Contract : 3 zones strictes, 1 ligne */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('accueil')}
            className="text-left focus-visible:outline-none"
          >
            <MusaLogo />
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-zinc-300">
            <button
              type="button"
              onClick={() => navigate('accueil')}
              className={`whitespace-nowrap shrink-0 hover:text-amber-700 dark:hover:text-amber-400 transition-colors ${
                page === 'accueil' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-amber-600' : ''
              }`}
            >
              Accueil
            </button>
            <button
              type="button"
              onClick={() => navigate('hotels')}
              className={`whitespace-nowrap shrink-0 hover:text-amber-700 dark:hover:text-amber-400 transition-colors ${
                page === 'hotels' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-amber-600' : ''
              }`}
            >
              Hôtels
            </button>
            <button
              type="button"
              onClick={() => navigate('appartements')}
              className={`whitespace-nowrap shrink-0 hover:text-amber-700 dark:hover:text-amber-400 transition-colors ${
                page === 'appartements' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-amber-600' : ''
              }`}
            >
              Appartements
            </button>
            <button
              type="button"
              onClick={() => navigate('restaurant')}
              className={`whitespace-nowrap shrink-0 hover:text-amber-700 dark:hover:text-amber-400 transition-colors ${
                page === 'restaurant' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-amber-600' : ''
              }`}
            >
              Gastronomie
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="whitespace-nowrap shrink-0 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
            >
              Espace Pro
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                if (units[0]) setBookingUnit(units[0]);
                else navigate('chambres');
              }}
              className="whitespace-nowrap shrink-0 rounded-lg bg-stone-900 dark:bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 dark:hover:bg-amber-700 transition-colors"
            >
              Réserver
            </button>
          </div>
        </div>
      </header>

      {/* Sous-barre éditoriale discrète pour accès rapide aux autres pages & thème */}
      <div className="border-b border-stone-200/70 dark:border-zinc-900 bg-stone-100/70 dark:bg-zinc-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex items-center justify-between gap-4 overflow-x-auto text-xs text-stone-600 dark:text-zinc-400">
          <div className="flex items-center gap-4 whitespace-nowrap">
            {(
              [
                ['chambres', 'Nos chambres'],
                ['services', 'Services'],
                ['galerie', 'Galerie'],
                ['promotions', 'Promotions'],
                ['suivi', 'Suivi réservation'],
                ['apropos', 'À propos'],
                ['contact', 'Contact'],
                ['faq', 'FAQ'],
              ] as Array<[PublicPageId, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`whitespace-nowrap shrink-0 hover:text-stone-900 dark:hover:text-zinc-100 transition-colors ${
                  page === id ? 'font-semibold text-amber-700 dark:text-amber-400' : ''
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-stone-300 dark:border-zinc-700 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === 'dark' ? 'Mode clair' : 'Mode sombre'}</span>
          </button>
        </div>
      </div>

      {/* Contenu Principal selon la page active */}
      <main className="flex-1">
        {loading ? (
          <div className="mx-auto max-w-7xl px-6 py-20 space-y-6">
            <div className="h-96 rounded-2xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />
            <div className="grid grid-cols-3 gap-6">
              <div className="h-48 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />
              <div className="h-48 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />
              <div className="h-48 rounded-xl bg-stone-200 dark:bg-zinc-900 animate-pulse" />
            </div>
          </div>
        ) : page === 'accueil' ? (
          <>
            {/* HERO IMMERSIF AVEC PARALLAX & PARTICULES */}
            <section className="relative min-h-[620px] flex items-center overflow-hidden bg-zinc-950 text-white">
              <div
                className="absolute inset-0 bg-cover bg-center scale-105 transition-transform duration-700"
                style={{
                  backgroundImage: `url(${settings?.heroImageUrl || '/src/assets/images/hero_musa_residence_1795730795673.jpg'})`,
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/60 to-zinc-950/35" />
              <ParticleField />

              <div className="relative z-10 mx-auto max-w-7xl w-full px-4 sm:px-6 py-20">
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="max-w-3xl"
                >
                  <p className="text-xs font-medium tracking-widest uppercase text-amber-300 mb-4">
                    Hôtellerie Internationale · Résidences Meublées · Conciergerie 24/7
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.08] text-balance text-white">
                    {settings?.slogan ||
                      "L'art de séjourner entre hôtellerie d'exception et résidences privées"}
                  </h1>
                  <p className="mt-5 text-base sm:text-lg text-stone-200 max-w-2xl leading-relaxed">
                    {settings?.description}
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => navigate('chambres')}
                      className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-semibold text-white transition-colors"
                    >
                      <span>Explorer nos hébergements</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 backdrop-blur-md hover:bg-white/20 px-5 py-3 text-sm font-medium text-white transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 text-amber-300" />
                      <span>Accéder au Back-Office</span>
                    </button>
                  </div>
                </motion.div>

                {/* MOTEUR DE RECHERCHE GLASSMORPHISM */}
                <form
                  onSubmit={handleSearchAvailability}
                  className="mt-12 rounded-2xl border border-white/15 bg-zinc-950/70 backdrop-blur-xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
                >
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Établissement</label>
                    <ComboSelect
                      allowCreate={false}
                      variant="dark-glass"
                      value={filterPropertyId}
                      onChange={(val) => setFilterPropertyId(val)}
                      placeholder="Tous les établissements"
                      options={[
                        { value: 'all', label: 'Tous les établissements' },
                        ...properties.map((p) => ({
                          value: String(p.id),
                          label: p.name.replace('MUSA APPARTE ', ''),
                        })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Type</label>
                    <ComboSelect
                      allowCreate={false}
                      variant="dark-glass"
                      value={filterKind}
                      onChange={(val) => setFilterKind(val)}
                      placeholder="Chambres & Apparts"
                      options={[
                        { value: 'all', label: 'Chambres & Apparts' },
                        { value: 'chambre', label: 'Chambres' },
                        { value: 'suite', label: 'Suites' },
                        { value: 'appartement', label: 'Appartements' },
                        { value: 'penthouse', label: 'Penthouses' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Arrivée</label>
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-zinc-900/90 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Départ</label>
                    <input
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-zinc-900/90 px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-300 mb-1">Voyageurs (Adultes / Enfants)</label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        aria-label="Nombre d'adultes"
                        min={1}
                        max={8}
                        value={adults}
                        onChange={(e) => setAdults(Number(e.target.value))}
                        title="Adultes"
                        className="w-1/2 rounded-lg border border-white/15 bg-zinc-900/90 px-2.5 py-2 text-sm text-white"
                      />
                      <input
                        type="number"
                        aria-label="Nombre d'enfants"
                        min={0}
                        max={6}
                        value={children}
                        onChange={(e) => setChildren(Number(e.target.value))}
                        title="Enfants"
                        className="w-1/2 rounded-lg border border-white/15 bg-zinc-900/90 px-2.5 py-2 text-sm text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                  >
                    <Search className="h-4 w-4" />
                    <span>Disponibilités</span>
                  </button>
                </form>
              </div>
            </section>

            {/* COMPTEURS STATISTIQUES ANIMÉS */}
            <section className="border-b border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
                <div>
                  <p className="text-3xl font-semibold text-stone-900 dark:text-zinc-100">
                    <AnimatedCounter value={properties.length} />
                  </p>
                  <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
                    Établissements & Résidences
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-semibold text-stone-900 dark:text-zinc-100">
                    <AnimatedCounter value={units.length} />
                  </p>
                  <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
                    Suites & Appartements Meublés
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-semibold text-stone-900 dark:text-zinc-100">
                    <AnimatedCounter value={99} suffix=".9%" />
                  </p>
                  <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
                    Disponibilité & Conciergerie 24/7
                  </p>
                </div>
                <div>
                  <p className="text-3xl font-semibold text-stone-900 dark:text-zinc-100">
                    <AnimatedCounter value={reviews.length > 0 ? 4 : 5} suffix=".9 / 5" />
                  </p>
                  <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
                    Satisfaction clients vérifiés
                  </p>
                </div>
              </div>
            </section>

            {/* HÉBERGEMENTS & CHAMBRES DISPONIBLES */}
            <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    01. Collection Hôtelière
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1 text-balance">
                    Suites & Chambres d’Exception
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('chambres')}
                  className="text-sm font-medium text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                >
                  Tout voir <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {units
                  .filter((u) => u.unitKind === 'suite' || u.unitKind === 'chambre')
                  .slice(0, 3)
                  .map((unit) => (
                    <UnitCard
                      key={unit.id}
                      unit={unit}
                      exchangeRateCdf={exchangeRateCdf}
                      onInspect={() => navigate('details', unit)}
                      onBook={() => setBookingUnit(unit)}
                    />
                  ))}
              </div>
            </section>

            {/* APPARTEMENTS MEUBLÉS & PENTHOUSES */}
            <section className="border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                  <div>
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      02. Résidences Privées
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1 text-balance">
                      Appartements Meublés & Penthouses
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('appartements')}
                    className="text-sm font-medium text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1"
                  >
                    Explorer les appartements <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {units
                    .filter((u) => u.unitKind === 'appartement' || u.unitKind === 'penthouse')
                    .slice(0, 2)
                    .map((unit) => (
                      <UnitCard
                        key={unit.id}
                        unit={unit}
                        exchangeRateCdf={exchangeRateCdf}
                        onInspect={() => navigate('details', unit)}
                        onBook={() => setBookingUnit(unit)}
                      />
                    ))}
                </div>
              </div>
            </section>

            {/* RESTAURANT & GASTRONOMIE */}
            <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
                <div className="relative min-h-[340px] rounded-2xl overflow-hidden border border-stone-200 dark:border-zinc-800">
                  <ImageWithFallback
                    src={settings?.restaurantImageUrl || '/src/assets/images/restaurant_gastronomie_1795730796443.jpg'}
                    alt="Restaurant gastronomique MUSA APPARTE"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    03. La Table de MUSA
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold mt-1">
                    Restaurant, Lounge & Room Service 24/7
                  </h2>
                  <p className="mt-4 text-stone-600 dark:text-zinc-300 leading-relaxed">
                    Dégustez une cuisine d’auteur mêlant classiques internationaux et produits frais locaux.
                    Les résidents peuvent imputer directement leurs additions sur leur facture de séjour.
                  </p>
                  <div className="mt-6 space-y-3 border-t border-stone-200 dark:border-zinc-800 pt-5">
                    {restaurantItems.slice(0, 3).map((dish) => (
                      <div key={dish.id} className="flex items-center justify-between text-sm">
                        <div>
                          <p className="font-medium text-stone-900 dark:text-zinc-100">{dish.name}</p>
                          <p className="text-xs text-stone-500 dark:text-zinc-400">{dish.description}</p>
                        </div>
                        <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400 ml-4">
                          ${Number(dish.priceUsd).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() => navigate('restaurant')}
                      className="inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-zinc-700 px-5 py-2.5 text-sm font-medium hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      <Utensils className="h-4 w-4 text-amber-600" />
                      <span>Découvrir toute la carte</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* PROMOTIONS & TÉMOIGNAGES */}
            <section className="border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div>
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    04. Privilèges & Offres
                  </p>
                  <h2 className="font-display text-3xl font-semibold mt-1 mb-6">
                    Promotions en cours
                  </h2>
                  <div className="space-y-4">
                    {promotions.map((promo) => (
                      <div
                        key={promo.id}
                        className="rounded-xl border border-stone-200 dark:border-zinc-800 p-5 bg-stone-50/70 dark:bg-zinc-950/60"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-stone-900 dark:text-zinc-100">{promo.title}</h3>
                          <span className="font-mono-num text-sm font-semibold text-amber-700 dark:text-amber-400">
                            -{promo.discountPct}% · {promo.code}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400">{promo.description}</p>
                        <p className="mt-2 text-xs text-stone-500">
                          Valable du {promo.validFrom} au {promo.validTo}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    05. Voix de nos hôtes
                  </p>
                  <h2 className="font-display text-3xl font-semibold mt-1 mb-6">
                    Témoignages & Avis clients
                  </h2>
                  <div className="space-y-4">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-stone-200 dark:border-zinc-800 p-5 bg-stone-50/70 dark:bg-zinc-950/60"
                      >
                        <div className="flex items-center gap-1 text-amber-500 mb-2">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                          ))}
                        </div>
                        <p className="text-sm text-stone-700 dark:text-zinc-300 leading-relaxed">
                          « {rev.comment} »
                        </p>
                        <p className="mt-3 text-xs font-medium text-stone-900 dark:text-zinc-100">
                          {rev.guestName} · <span className="text-stone-500">{rev.guestRole}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* LOCALISATION INTERACTIVE & FAQ */}
            <section className="mx-auto max-w-7xl px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12">
              <div>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  06. Localisation & Accès
                </p>
                <h2 className="font-display text-3xl font-semibold mt-1 mb-4">
                  Nos adresses stratégiques
                </h2>
                <p className="text-sm text-stone-600 dark:text-zinc-400 mb-5">
                  {settings?.address} · {settings?.openingHours}
                </p>
                <div className="overflow-hidden rounded-2xl border border-stone-200 dark:border-zinc-800 h-72 bg-stone-200 dark:bg-zinc-900">
                  <iframe
                    title="Carte MUSA APPARTE"
                    className="w-full h-full border-0"
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=15.27%2C-4.33%2C15.34%2C-4.28&layer=mapnik&marker=${
                      settings?.mapLat || '-4.3033'
                    }%2C${settings?.mapLng || '15.3082'}`}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  07. Questions Fréquentes
                </p>
                <h2 className="font-display text-3xl font-semibold mt-1 mb-4">
                  Informations pratiques
                </h2>
                <div className="divide-y divide-stone-200 dark:divide-zinc-800 border-y border-stone-200 dark:border-zinc-800">
                  {FAQ_ITEMS.map((item, idx) => (
                    <div key={item.q} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(openFaqIdx === idx ? null : idx)}
                        className="w-full flex items-center justify-between text-left text-sm font-semibold text-stone-900 dark:text-zinc-100"
                      >
                        <span>{item.q}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 transition-transform ${
                            openFaqIdx === idx ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {openFaqIdx === idx && (
                        <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400 leading-relaxed">
                          {item.a}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        ) : page === 'hotels' ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Établissements MUSA APPARTE</p>
              <h1 className="font-display text-4xl font-semibold mt-1">Nos Hôtels & Résidences</h1>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {properties.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <ImageWithFallback
                      src={p.imageUrl}
                      alt={p.name}
                      className="h-full w-full object-cover hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="text-xs text-stone-500 dark:text-zinc-400">
                      {p.city} · {p.stars} Étoiles · {p.floorsCount} Étages
                    </div>
                    <h3 className="font-display text-2xl font-semibold mt-1">{p.name}</h3>
                    <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400 flex-1">{p.description}</p>
                    <div className="mt-4 pt-4 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                      <span className="text-stone-500 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {p.address}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterPropertyId(String(p.id));
                          navigate('chambres');
                        }}
                        className="font-semibold text-amber-700 dark:text-amber-400 hover:underline whitespace-nowrap"
                      >
                        Voir les unités
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : page === 'appartements' || page === 'chambres' ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Catalogue en temps réel
                </p>
                <h1 className="font-display text-4xl font-semibold mt-1">
                  {page === 'appartements' ? 'Nos Appartements Meublés & Penthouses' : 'Nos Chambres & Suites'}
                </h1>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[240px]">
                  <label className="block text-xs font-medium text-stone-500 dark:text-zinc-400 mb-1">
                    Filtrer par établissement
                  </label>
                  <ComboSelect
                    allowCreate={false}
                    value={filterPropertyId}
                    onChange={(val) => setFilterPropertyId(val)}
                    placeholder="Tous les établissements"
                    options={[
                      { value: 'all', label: 'Tous les établissements' },
                      ...properties.map((p) => ({ value: String(p.id), label: p.name })),
                    ]}
                  />
                </div>
                {availableIds !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvailableIds(null);
                      setAvailabilityMessage(null);
                    }}
                    className="rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium"
                  >
                    Réinitialiser le filtre dates
                  </button>
                )}
              </div>
            </div>

            {availabilityMessage && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                {availabilityMessage}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredUnits.map((unit) => (
                <UnitCard
                  key={unit.id}
                  unit={unit}
                  exchangeRateCdf={exchangeRateCdf}
                  onInspect={() => navigate('details', unit)}
                  onBook={() => setBookingUnit(unit)}
                />
              ))}
              {filteredUnits.length === 0 && (
                <div className="col-span-full rounded-2xl border border-stone-200 dark:border-zinc-800 p-10 text-center text-stone-500">
                  Aucun hébergement ne correspond aux critères sélectionnés.
                </div>
              )}
            </div>
          </section>
        ) : page === 'details' && selectedUnit ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-10">
            <button
              type="button"
              onClick={() => navigate('chambres')}
              className="text-sm text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100"
            >
              ← Retour au catalogue
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              <div className="space-y-4">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-stone-200 dark:border-zinc-800">
                  <ImageWithFallback
                    src={selectedUnit.imageUrl}
                    alt={selectedUnit.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {selectedUnit.galleryUrls.map((url, idx) => (
                    <div
                      key={idx}
                      className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 dark:border-zinc-800"
                    >
                      <ImageWithFallback src={url} alt={`${selectedUnit.name} ${idx + 1}`} className="h-full w-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <p className="text-xs text-stone-500 dark:text-zinc-400">
                    {selectedUnit.code} · {selectedUnit.category} · {selectedUnit.building} (Étage {selectedUnit.floor})
                  </p>
                  <h1 className="font-display text-4xl font-semibold mt-1">{selectedUnit.name}</h1>
                  <p className="mt-3 text-stone-600 dark:text-zinc-300 leading-relaxed">
                    {selectedUnit.description}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
                  <div>
                    <p className="text-xs text-stone-500">Tarif / nuit</p>
                    <p className="font-mono-num text-xl font-semibold text-amber-700 dark:text-amber-400">
                      ${Number(selectedUnit.priceNightUsd).toFixed(0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Tarif / semaine</p>
                    <p className="font-mono-num text-xl font-semibold">
                      ${Number(selectedUnit.priceWeekUsd).toFixed(0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-stone-500">Tarif / mois</p>
                    <p className="font-mono-num text-xl font-semibold">
                      ${Number(selectedUnit.priceMonthUsd).toFixed(0)}
                    </p>
                  </div>
                </div>

                <div className="text-sm text-stone-600 dark:text-zinc-300 flex flex-wrap gap-6">
                  <span>Capacité : {selectedUnit.capacityAdults} adultes, {selectedUnit.capacityChildren} enfant(s)</span>
                  <span>Lits : {selectedUnit.bedsCount}</span>
                  <span>Surface : {selectedUnit.areaSqm} m²</span>
                </div>

                <div>
                  <h3 className="font-semibold text-sm mb-3">Équipements inclus</h3>
                  <div className="grid grid-cols-2 gap-2.5 text-sm">
                    {selectedUnit.amenities.map((a) => (
                      <div key={a} className="flex items-center gap-2 text-stone-700 dark:text-zinc-300">
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{a}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={selectedUnit.status === 'en_maintenance' || selectedUnit.status === 'indisponible'}
                    onClick={() => setBookingUnit(selectedUnit)}
                    className="rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white px-6 py-3 text-sm font-semibold"
                  >
                    {selectedUnit.status === 'en_maintenance' || selectedUnit.status === 'indisponible'
                      ? 'Temporairement indisponible'
                      : 'Réserver cet hébergement'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : page === 'restaurant' ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Gastronomie & Room Service</p>
              <h1 className="font-display text-4xl font-semibold mt-1">La Table de MUSA APPARTE</h1>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {restaurantItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex gap-4 items-center"
                >
                  <div className="h-24 w-24 rounded-xl overflow-hidden shrink-0">
                    <ImageWithFallback src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-stone-900 dark:text-zinc-100">{item.name}</h3>
                      <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                        ${Number(item.priceUsd).toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5 capitalize">{item.category.replace('_', ' ')}</p>
                    <p className="text-sm text-stone-600 dark:text-zinc-400 mt-1.5">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : page === 'services' ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Prestations sur mesure</p>
              <h1 className="font-display text-4xl font-semibold mt-1">Nos Services Hôteliers</h1>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { title: '01. Conciergerie & Sécurité 24/7', desc: 'Accueil personnalisé, contrôle d’accès biométrique, transfert aéroport en berline avec chauffeur.' },
                { title: '02. Room Service & Gastronomie', desc: 'Petits-déjeuners en suite, dîners privés, cave sélectionnée et facturation intégrée au séjour.' },
                { title: '03. Ménage & Blanchisserie', desc: 'Entretien quotidien ou hebdomadaire pour longs séjours, pressing express et contrôle qualité.' },
                { title: '04. Espaces Affaires & Fibre', desc: 'Bureaux exécutifs, salles de réunion privatives, Wi-Fi fibre redondant et impression sécurisée.' },
                { title: '05. Bien-être & Piscine', desc: 'Accès aux bassins, terrasse lounge, soins spa sur réservation et salle de remise en forme.' },
                { title: '06. Facturation Entreprise USD/CDF', desc: 'Devis rapides, factures conformes multi-devises et historique de règlements centralisé.' },
              ].map((srv) => (
                <div
                  key={srv.title}
                  className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6"
                >
                  <h3 className="font-semibold text-lg text-stone-900 dark:text-zinc-100">{srv.title}</h3>
                  <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400 leading-relaxed">{srv.desc}</p>
                </div>
              ))}
            </div>
          </section>
        ) : page === 'galerie' ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Médiathèque officielle</p>
              <h1 className="font-display text-4xl font-semibold mt-1">Galerie Photos & Vidéos</h1>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {publications.map((pub) => {
                const isVideo =
                  pub.mediaType === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(pub.mediaUrl);
                return (
                  <button
                    key={pub.id}
                    type="button"
                    onClick={() => setLightboxMedia(pub)}
                    className="group text-left rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-zinc-950">
                      {isVideo ? (
                        <video
                          src={pub.mediaUrl}
                          muted
                          playsInline
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <ImageWithFallback
                          src={pub.mediaUrl}
                          alt={pub.title}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      )}
                      {isVideo && (
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2 py-1 text-xs font-medium text-white">
                          <Film className="h-3.5 w-3.5" /> Vidéo
                        </span>
                      )}
                      <span className="absolute right-3 top-3 rounded-lg bg-black/60 p-2 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <Maximize2 className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-stone-500 capitalize">{pub.category}</p>
                      <h3 className="font-semibold mt-0.5">{pub.title}</h3>
                      <p className="text-xs text-stone-600 dark:text-zinc-400 mt-1">{pub.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : page === 'promotions' ? (
          <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 space-y-8">
            <h1 className="font-display text-4xl font-semibold">Promotions & Offres Spéciales</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
                >
                  <p className="font-mono-num text-sm font-semibold text-amber-700 dark:text-amber-400">
                    Code : {promo.code} · -{promo.discountPct}%
                  </p>
                  <h3 className="font-display text-2xl font-semibold">{promo.title}</h3>
                  <p className="text-sm text-stone-600 dark:text-zinc-400">{promo.description}</p>
                  <p className="text-xs text-stone-500">
                    Période : {promo.validFrom} au {promo.validTo}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : page === 'apropos' ? (
          <section className="mx-auto max-w-5xl px-4 sm:px-6 py-14 space-y-10">
            <div className="flex flex-col md:flex-row items-center gap-8 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8">
              <div className="h-48 w-48 rounded-2xl overflow-hidden shrink-0 border border-amber-500/30">
                <ImageWithFallback
                  src={settings?.logoUrl || '/src/assets/images/musa_apparte_logo_1795730793467.jpg'}
                  alt="Logo officiel MUSA APPARTE"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Identité Officielle</p>
                <h1 className="font-display text-4xl font-semibold mt-1">{settings?.companyName || 'MUSA APPARTE'}</h1>
                <p className="mt-3 text-stone-600 dark:text-zinc-300 leading-relaxed">
                  {settings?.description} Notre architecture numérique centralise l’accueil des voyageurs, la gestion
                  multi-établissements, la facturation multidevise (USD / CDF), la restauration et le contrôle qualité
                  selon les standards internationaux de sécurité et de conformité RGPD.
                </p>
              </div>
            </div>
          </section>
        ) : page === 'contact' ? (
          <section className="mx-auto max-w-5xl px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-4">
              <h1 className="font-display text-4xl font-semibold">Contact & Conciergerie</h1>
              <p className="text-sm text-stone-600 dark:text-zinc-400">{settings?.openingHours}</p>
              <div className="space-y-2 text-sm">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-amber-600" /> {settings?.address}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-amber-600" /> {settings?.contactPhone}
                </p>
                <p>E-mail : {settings?.contactEmail}</p>
              </div>
            </div>
            <form
              onSubmit={handleContactSubmit}
              className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4"
            >
              {contactSent && (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                  Votre message a bien été transmis à la réception.
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Nom complet
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: David Mukendi"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  required
                  placeholder="vous@exemple.com"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Téléphone / WhatsApp
                </label>
                <input
                  type="tel"
                  placeholder="+243 ..."
                  value={contactForm.phone}
                  onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Objet de la demande
                </label>
                <input
                  type="text"
                  placeholder="Devis, séjour longue durée, événement..."
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Votre message
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Décrivez votre besoin..."
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-amber-700 hover:bg-amber-800 text-white py-2.5 text-sm font-semibold"
              >
                Envoyer à la réception
              </button>
            </form>
          </section>
        ) : page === 'faq' ? (
          <section className="mx-auto max-w-4xl px-4 sm:px-6 py-14 space-y-6">
            <h1 className="font-display text-4xl font-semibold">Foire Aux Questions</h1>
            <div className="divide-y divide-stone-200 dark:divide-zinc-800 border-y border-stone-200 dark:border-zinc-800">
              {FAQ_ITEMS.map((item) => (
                <div key={item.q} className="py-5">
                  <h3 className="font-semibold text-base">{item.q}</h3>
                  <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        ) : page === 'cgv' ? (
          <section className="mx-auto max-w-4xl px-4 sm:px-6 py-14 space-y-5">
            <h1 className="font-display text-4xl font-semibold">Conditions Générales de Réservation</h1>
            <p className="text-sm text-stone-600 dark:text-zinc-300 leading-relaxed">{settings?.termsText}</p>
            <h2 className="font-display text-2xl font-semibold pt-4">Politique d’annulation</h2>
            <p className="text-sm text-stone-600 dark:text-zinc-300 leading-relaxed">{settings?.cancellationPolicy}</p>
          </section>
        ) : page === 'confidentialite' ? (
          <section className="mx-auto max-w-4xl px-4 sm:px-6 py-14 space-y-5">
            <h1 className="font-display text-4xl font-semibold">Politique de Confidentialité (RGPD)</h1>
            <p className="text-sm text-stone-600 dark:text-zinc-300 leading-relaxed">{settings?.privacyText}</p>
          </section>
        ) : (
          /* SUIVI DE RÉSERVATION */
          <section className="mx-auto max-w-4xl px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Espace Voyageur</p>
              <h1 className="font-display text-4xl font-semibold mt-1">Suivi & Historique de Réservation</h1>
            </div>

            <form
              onSubmit={(e) => handleTrackReservation(e)}
              className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Référence de réservation
                </label>
                <input
                  type="text"
                  placeholder="Ex: RES-MUSA-2026-..."
                  value={trackRef}
                  onChange={(e) => setTrackRef(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
                  Adresse e-mail utilisée
                </label>
                <input
                  type="email"
                  placeholder="client@exemple.com"
                  value={trackEmail}
                  onChange={(e) => setTrackEmail(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-sm font-semibold"
              >
                Rechercher
              </button>
            </form>

            {trackSearched && (
              <div className="space-y-4">
                {trackedResults.length === 0 ? (
                  <div className="rounded-xl border border-stone-200 dark:border-zinc-800 p-6 text-center text-sm text-stone-500">
                    Aucune réservation trouvée pour ces critères.
                  </div>
                ) : (
                  trackedResults.map((res) => (
                    <div
                      key={res.id}
                      className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono-num text-sm font-semibold text-amber-700 dark:text-amber-400">
                            {res.reference}
                          </p>
                          <h3 className="font-display text-2xl font-semibold">
                            {res.unit?.name || 'Hébergement'} · {res.property?.name}
                          </h3>
                        </div>
                        <span className="text-xs font-semibold uppercase tracking-wide text-stone-700 dark:text-zinc-300">
                          Statut : {res.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm pt-2 border-t border-stone-100 dark:border-zinc-800">
                        <div>
                          <p className="text-xs text-stone-500">Séjour</p>
                          <p className="font-medium">
                            {res.checkInDate} → {res.checkOutDate}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-stone-500">Voyageur</p>
                          <p className="font-medium">{res.guestName}</p>
                        </div>
                        <div>
                          <p className="text-xs text-stone-500">Total TTC</p>
                          <p className="font-mono-num font-semibold">${Number(res.totalUsd).toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-stone-500">Payé</p>
                          <p className="font-mono-num font-semibold text-emerald-600">
                            ${Number(res.paidUsd).toFixed(2)}
                          </p>
                        </div>
                      </div>
                      {res.invoice && (
                        <div className="pt-3 flex flex-wrap justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(res.invoice)}
                            className="rounded-lg bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 text-white px-3.5 py-2 text-xs font-semibold"
                          >
                            Visualiser & Imprimer la facture
                          </button>
                          <button
                            type="button"
                            onClick={() => void exportInvoicePdf(res.invoice, settings)}
                            className="rounded-lg border border-stone-300 dark:border-zinc-700 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-stone-50 dark:hover:bg-zinc-800"
                          >
                            Télécharger PDF ({res.invoice.invoiceNumber})
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {/* PIED DE PAGE PROFESSIONNEL */}
      <footer className="border-t border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <MusaLogo />
            <p className="text-xs text-stone-500 dark:text-zinc-400 leading-relaxed">
              {settings?.address}
              <br />
              {settings?.contactPhone} · {settings?.contactEmail}
            </p>
          </div>
          <div>
            <p className="font-semibold text-stone-900 dark:text-zinc-100 mb-3">Établissements</p>
            <ul className="space-y-2 text-xs text-stone-600 dark:text-zinc-400">
              <li>
                <button type="button" onClick={() => navigate('hotels')} className="hover:underline">
                  Nos hôtels
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('appartements')} className="hover:underline">
                  Nos appartements meublés
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('chambres')} className="hover:underline">
                  Nos chambres & suites
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('restaurant')} className="hover:underline">
                  Restaurant & gastronomie
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-stone-900 dark:text-zinc-100 mb-3">Informations</p>
            <ul className="space-y-2 text-xs text-stone-600 dark:text-zinc-400">
              <li>
                <button type="button" onClick={() => navigate('services')} className="hover:underline">
                  Nos services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('galerie')} className="hover:underline">
                  Galerie photos & vidéos
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('promotions')} className="hover:underline">
                  Promotions & offres
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('suivi')} className="hover:underline">
                  Suivi de réservation
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-stone-900 dark:text-zinc-100 mb-3">Conformité & Pro</p>
            <ul className="space-y-2 text-xs text-stone-600 dark:text-zinc-400">
              <li>
                <button type="button" onClick={() => navigate('cgv')} className="hover:underline">
                  Conditions générales
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('confidentialite')} className="hover:underline">
                  Politique de confidentialité (RGPD)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('apropos')} className="hover:underline">
                  À propos de MUSA APPARTE
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                >
                  Administration (Back-Office)
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-stone-200 dark:border-zinc-900 py-4 px-4 sm:px-6 text-center text-xs text-stone-500">
          © {new Date().getFullYear()} MUSA APPARTE — Tous droits réservés.
        </div>
      </footer>

      {/* LIGHTBOX GALERIE */}
      {lightboxMedia && (
        <div
          onClick={() => setLightboxMedia(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full rounded-2xl overflow-hidden bg-zinc-900 text-white border border-zinc-800"
          >
            <div className="relative aspect-[16/10] bg-black">
              {lightboxMedia.mediaType === 'video' ||
              /\.(mp4|webm|mov)(\?|$)/i.test(lightboxMedia.mediaUrl) ? (
                <video
                  src={lightboxMedia.mediaUrl}
                  controls
                  autoPlay
                  className="h-full w-full object-contain"
                />
              ) : (
                <ImageWithFallback
                  src={lightboxMedia.mediaUrl}
                  alt={lightboxMedia.title}
                  className="h-full w-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setLightboxMedia(null)}
                className="absolute top-3 right-3 rounded-lg bg-black/60 p-2 text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5">
              <h3 className="font-display text-2xl font-semibold">{lightboxMedia.title}</h3>
              <p className="mt-1 text-sm text-zinc-300">{lightboxMedia.description}</p>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE RÉSERVATION */}
      {bookingUnit && (
        <BookingModal
          unit={bookingUnit}
          settings={settings}
          promotions={promotions}
          initialCheckIn={checkIn}
          initialCheckOut={checkOut}
          initialAdults={adults}
          initialChildren={children}
          onClose={() => setBookingUnit(null)}
          onSuccessTrack={(ref, email) => {
            setTrackRef(ref);
            setTrackEmail(email);
            navigate('suivi');
            handleTrackReservation(undefined, ref, email);
          }}
        />
      )}

      {/* APERÇU & IMPRESSION FACTURE */}
      {previewInvoice && (
        <InvoicePreviewModal
          invoice={previewInvoice}
          settings={settings}
          onClose={() => setPreviewInvoice(null)}
        />
      )}

      {/* WIDGET WHATSAPP DYNAMIQUE */}
      <WhatsAppWidget
        settings={settings}
        currentPageLabel={PAGE_LABELS[page]}
        selectedUnitName={page === 'details' ? selectedUnit?.name : undefined}
      />
    </div>
  );
}

function UnitCard({
  unit,
  exchangeRateCdf,
  onInspect,
  onBook,
}: {
  unit: Unit;
  exchangeRateCdf: number;
  onInspect: () => void;
  onBook: () => void;
}) {
  const unavailable = unit.status === 'en_maintenance' || unit.status === 'indisponible';
  return (
    <div className="group rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
      <button type="button" onClick={onInspect} className="relative aspect-[4/3] overflow-hidden text-left">
        <ImageWithFallback
          src={unit.imageUrl}
          alt={unit.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </button>
      <div className="p-5 flex-1 flex flex-col">
        <div className="text-xs text-stone-500 dark:text-zinc-400">
          {unit.code} · {unit.category} · {unit.areaSqm} m²
        </div>
        <button
          type="button"
          onClick={onInspect}
          className="text-left font-display text-2xl font-semibold mt-1 text-stone-900 dark:text-zinc-100 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
        >
          {unit.name}
        </button>
        <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400 line-clamp-2 flex-1">
          {unit.description}
        </p>
        <div className="mt-4 pt-4 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-2">
          <div>
            <p className="font-mono-num text-lg font-semibold text-stone-900 dark:text-zinc-100">
              ${Number(unit.priceNightUsd).toFixed(0)} <span className="text-xs font-normal text-stone-500">/ nuit</span>
            </p>
            <p className="font-mono-num text-xs text-stone-500">
              {Math.round(Number(unit.priceNightUsd) * exchangeRateCdf).toLocaleString('fr-FR')} CDF
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onInspect}
              className="rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              Détails
            </button>
            <button
              type="button"
              disabled={unavailable}
              onClick={onBook}
              className="rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
            >
              {unavailable ? 'Indisponible' : 'Réserver'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
