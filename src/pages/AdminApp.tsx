import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  Bell,
  Building2,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  FileText,
  Globe,
  HardDriveDownload,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { AdminModule, ROLE_LABELS } from '../lib/rbac.ts';
import { MusaLogo } from '../components/MusaLogo.tsx';
import { DashboardView } from '../components/admin/DashboardView.tsx';
import { PropertiesUnitsView } from '../components/admin/PropertiesUnitsView.tsx';
import { ReservationsClientsView } from '../components/admin/ReservationsClientsView.tsx';
import { BillingPaymentsView } from '../components/admin/BillingPaymentsView.tsx';
import { OperationsView } from '../components/admin/OperationsView.tsx';
import { GovernanceView } from '../components/admin/GovernanceView.tsx';
import type { AppNotification } from '../types/musa.ts';

const NAV_ITEMS: Array<{ id: AdminModule; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'properties', label: 'Établissements', icon: Building2 },
  { id: 'units', label: 'Hébergements', icon: BedDouble },
  { id: 'reservations', label: 'Réservations', icon: CalendarCheck2 },
  { id: 'clients', label: 'Clients (CRM)', icon: Users },
  { id: 'billing', label: 'Facturation & Caisse', icon: CreditCard },
  { id: 'payments', label: 'Historique Paiements', icon: History },
  { id: 'housekeeping', label: 'Ménage & Entretien', icon: Sparkles },
  { id: 'maintenance', label: 'Maintenance & Pannes', icon: Wrench },
  { id: 'restaurant', label: 'Restaurant & Services', icon: Utensils },
  { id: 'stocks', label: 'Stocks & Achats', icon: Package },
  { id: 'hr', label: 'Personnel & RH', icon: UserCheck },
  { id: 'publications', label: 'Publications & Promos', icon: Globe },
  { id: 'reports', label: 'Rapports & Exports', icon: BarChart3 },
  { id: 'audit', label: 'Journal d’Audit', icon: ClipboardList },
  { id: 'users', label: 'Utilisateurs & MFA', icon: ShieldCheck },
  { id: 'backups', label: 'Sauvegardes Chiffrées', icon: HardDriveDownload },
  { id: 'settings', label: 'Paramètres', icon: Settings },
];

export function AdminApp({ onBackToPublic }: { onBackToPublic: () => void }) {
  const {
    profile,
    permissions,
    loading,
    authError,
    mfaVerified,
    setMfaVerified,
    loginWithGoogle,
    logout,
    apiFetch,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [activeModule, setActiveModule] = useState<AdminModule>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);

  // MFA challenge state
  const [mfaInput, setMfaInput] = useState('');
  const [mfaChallengeError, setMfaChallengeError] = useState<string | null>(null);

  useEffect(() => {
    if (profile && (!profile.mfaEnabled || mfaVerified)) {
      apiFetch<AppNotification[]>('/api/admin/notifications')
        .then(setNotifications)
        .catch(() => {});
    }
  }, [profile, mfaVerified, apiFetch]);

  useEffect(() => {
    if (permissions.length > 0 && !permissions.includes(activeModule)) {
      setActiveModule(permissions[0]);
    }
  }, [permissions, activeModule]);

  const allowedNav = NAV_ITEMS.filter((item) => permissions.includes(item.id));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 dark:bg-zinc-950">
        <div className="space-y-3 text-center">
          <MusaLogo variant="crest" />
          <p className="text-xs text-stone-500">Vérification de session sécurisée...</p>
        </div>
      </div>
    );
  }

  // Écran de connexion sécurisée
  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-100 dark:bg-zinc-950 p-4">
        <div className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-xl space-y-6 text-center">
          <MusaLogo variant="crest" />
          <div>
            <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-zinc-100">
              Espace Administratif
            </h1>
            <p className="mt-1.5 text-sm text-stone-500 dark:text-zinc-400">
              Back-office sécurisé par authentification Google, contrôle d’accès à 12 rôles et MFA TOTP.
            </p>
          </div>

          {authError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full rounded-xl bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 text-white py-3 px-4 text-sm font-semibold transition-colors"
          >
            Se connecter avec Google
          </button>

          <button
            type="button"
            onClick={onBackToPublic}
            className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100 underline"
          >
            ← Retourner sur le site vitrine public
          </button>
        </div>
      </div>
    );
  }

  // Écran challenge MFA si activé sur le compte
  if (profile.mfaEnabled && !mfaVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-100 dark:bg-zinc-950 p-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setMfaChallengeError(null);
            try {
              await apiFetch('/api/admin/mfa/verify', {
                method: 'POST',
                body: JSON.stringify({ code: mfaInput }),
              });
              setMfaVerified(true);
            } catch (err) {
              setMfaChallengeError(err instanceof Error ? err.message : 'Code invalide');
            }
          }}
          className="w-full max-w-sm rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-7 space-y-4 text-center"
        >
          <ShieldAlert className="h-10 w-10 text-amber-600 mx-auto" />
          <h2 className="font-display text-2xl font-semibold">Vérification Multifacteur</h2>
          <p className="text-xs text-stone-500">
            Saisissez le code à 6 chiffres généré par votre application d’authentification pour {profile.email}.
          </p>
          {mfaChallengeError && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/30 p-2 text-xs text-red-600">
              {mfaChallengeError}
            </div>
          )}
          <div className="text-left">
            <label htmlFor="mfa-totp-code" className="block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1">
              Code de vérification à 6 chiffres
            </label>
            <input
              id="mfa-totp-code"
              type="text"
              required
              maxLength={6}
              placeholder="000000"
              value={mfaInput}
              onChange={(e) => setMfaInput(e.target.value)}
              className="w-full text-center font-mono-num text-xl tracking-widest rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent py-2.5"
            />
          </div>
          <button type="submit" className="w-full rounded-lg bg-amber-700 text-white py-2.5 text-sm font-semibold">
            Valider la session
          </button>
          <button type="button" onClick={logout} className="text-xs text-stone-500 underline">
            Changer de compte
          </button>
        </form>
      </div>
    );
  }

  const filteredQuickJump = globalQuery.trim()
    ? allowedNav.filter((n) => n.label.toLowerCase().includes(globalQuery.toLowerCase()))
    : [];

  return (
    <div className="min-h-screen flex bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100">
      {/* SIDEBAR NAVIGATION */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col transition-transform lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
          <MusaLogo />
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveModule(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-700 text-white'
                    : 'text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 dark:border-zinc-800 p-3 space-y-2 text-xs">
          <div className="px-2">
            <p className="font-semibold truncate">{profile.fullName}</p>
            <p className="text-stone-500 dark:text-zinc-400 truncate">{ROLE_LABELS[profile.role] || profile.role}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
          >
            <LogOut className="h-4 w-4" /> Déconnexion
          </button>
        </div>
      </aside>

      {/* CONTENU PRINCIPAL */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg border border-stone-200 dark:border-zinc-700">
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs text-stone-500 truncate">
              MUSA APPARTE / <strong className="text-stone-900 dark:text-zinc-100">{NAV_ITEMS.find((n) => n.id === activeModule)?.label}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5 relative">
            <div className="hidden md:block relative">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-stone-400" />
              <input
                type="text"
                aria-label="Accès rapide aux modules"
                placeholder="Accès rapide module..."
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                className="w-48 rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent pl-8 pr-3 py-1.5 text-xs"
              />
              {filteredQuickJump.length > 0 && (
                <div className="absolute right-0 mt-1 w-56 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg z-30 py-1">
                  {filteredQuickJump.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setActiveModule(m.id);
                        setGlobalQuery('');
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative rounded-lg border border-stone-300 dark:border-zinc-700 p-2 hover:bg-stone-50 dark:hover:bg-zinc-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-amber-600 px-1 text-[10px] font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl z-40 p-3 space-y-2 max-h-80 overflow-y-auto">
                  <p className="text-xs font-semibold border-b border-stone-100 dark:border-zinc-800 pb-2">
                    Alertes & Notifications ({unreadCount} non lues)
                  </p>
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={async () => {
                        if (!n.isRead) {
                          await apiFetch(`/api/admin/notifications/${n.id}/read`, { method: 'PATCH' });
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
                        }
                      }}
                      className={`cursor-pointer rounded-lg p-2 text-xs ${
                        n.isRead ? 'opacity-60' : 'bg-amber-50/60 dark:bg-amber-950/20'
                      }`}
                    >
                      <p className="font-semibold">{n.title}</p>
                      <p className="text-stone-600 dark:text-zinc-400">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Changer de thème"
              className="rounded-lg border border-stone-300 dark:border-zinc-700 p-2 hover:bg-stone-50 dark:hover:bg-zinc-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onBackToPublic}
              className="rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium hover:bg-stone-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              Site Public
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <div className="hidden print:flex items-center justify-between border-b border-stone-300 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/musa_apparte_logo_1795730793467.jpg"
                alt="Logo officiel MUSA APPARTE"
                className="h-14 w-14 rounded-lg object-cover border border-amber-600/40"
              />
              <div>
                <p className="font-display text-xl font-bold text-amber-700">MUSA APPARTE</p>
                <p className="text-xs text-stone-600">
                  Hôtels, Résidences & Appartements Meublés de Prestige
                </p>
              </div>
            </div>
            <p className="text-xs text-stone-500 font-mono-num">
              Document imprimé le {new Date().toLocaleString('fr-FR')}
            </p>
          </div>
          {activeModule === 'dashboard' && <DashboardView />}
          {(activeModule === 'properties' || activeModule === 'units') && (
            <PropertiesUnitsView mode={activeModule} />
          )}
          {(activeModule === 'reservations' || activeModule === 'clients') && (
            <ReservationsClientsView mode={activeModule} />
          )}
          {(activeModule === 'billing' || activeModule === 'payments') && (
            <BillingPaymentsView mode={activeModule} />
          )}
          {(activeModule === 'housekeeping' ||
            activeModule === 'maintenance' ||
            activeModule === 'restaurant' ||
            activeModule === 'stocks' ||
            activeModule === 'hr') && <OperationsView module={activeModule} />}
          {(activeModule === 'publications' ||
            activeModule === 'reports' ||
            activeModule === 'audit' ||
            activeModule === 'users' ||
            activeModule === 'backups' ||
            activeModule === 'settings') && <GovernanceView module={activeModule} />}
        </main>
      </div>
    </div>
  );
}
