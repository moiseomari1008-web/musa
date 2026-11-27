import React, { useEffect, useState } from 'react';
import { Download, Info, Lock, Plus, Printer, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { exportTableToPdf, exportToExcel } from '../../lib/exportUtils.ts';
import { ROLE_LABELS, UserRole } from '../../lib/rbac.ts';
import type {
  AuditLog,
  EncryptedBackup,
  SiteSettings,
} from '../../types/musa.ts';
import { PublicationsCatalogView } from './PublicationsCatalogView.tsx';
import { ReportPrintPreviewModal, type PrintableReportData } from '../InvoicePreview.tsx';

type GovernanceModule = 'publications' | 'reports' | 'audit' | 'users' | 'backups' | 'settings';

export function GovernanceView({ module }: { module: GovernanceModule }) {
  const { apiFetch, profile, refreshProfile } = useAuth();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Audit
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Users & MFA
  const [usersList, setUsersList] = useState<
    Array<{
      id: number;
      uid: string;
      email: string;
      fullName: string;
      role: UserRole;
      status: string;
      mfaEnabled: boolean;
      lastLoginAt: string | null;
    }>
  >([]);
  const [newUser, setNewUser] = useState({ email: '', fullName: '', role: 'receptionniste' as UserRole });
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  // Backups
  const [backups, setBackups] = useState<EncryptedBackup[]>([]);

  // Settings
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // Reports
  const [reportsData, setReportsData] = useState<any>(null);
  const [printableReport, setPrintableReport] = useState<PrintableReportData | null>(null);

  const load = async () => {
    setError(null);
    try {
      if (module === 'publications') {
        return;
      } else if (module === 'audit') {
        setAuditLogs(await apiFetch<AuditLog[]>('/api/admin/audit-logs'));
      } else if (module === 'users') {
        setUsersList(await apiFetch('/api/admin/users'));
      } else if (module === 'backups') {
        setBackups(await apiFetch<EncryptedBackup[]>('/api/admin/backups'));
      } else if (module === 'settings') {
        const d = await apiFetch<{ settings: SiteSettings }>('/api/admin/settings');
        setSettings(d.settings);
      } else if (module === 'reports') {
        setReportsData(await apiFetch('/api/admin/reports'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement module.');
    }
  };

  useEffect(() => {
    load();
  }, [module]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">
          {module === 'publications'
            ? 'Publications Site Public & Promotions'
            : module === 'reports'
            ? 'Centre de Rapports & Exports (PDF / Excel)'
            : module === 'audit'
            ? 'Journal d’Audit & Traçabilité Sécurité'
            : module === 'users'
            ? 'Utilisateurs, 12 Rôles & Authentification MFA'
            : module === 'backups'
            ? 'Sauvegardes Cloud Chiffrées (AES-256-GCM)'
            : 'Paramètres Généraux, Devises & WhatsApp'}
        </h1>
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

      {module === 'publications' && <PublicationsCatalogView />}

      {module === 'reports' && reportsData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'Rapport des Réservations & Occupation',
              count: reportsData.reservations.length,
              onExcel: () => exportToExcel('rapport_reservations', 'Reservations', reportsData.reservations),
              pdfArgs: [
                'Rapport des Réservations',
                'MUSA APPARTE — Synthèse globale',
                ['Référence', 'Client', 'Arrivée', 'Départ', 'Total $', 'Statut'],
                reportsData.reservations.map((r: any) => [
                  r.reference,
                  r.guestName,
                  r.checkInDate,
                  r.checkOutDate,
                  r.totalUsd,
                  r.status,
                ]),
                'rapport_reservations_musa',
              ] as const,
            },
            {
              title: 'Rapport Financier & Paiements',
              count: reportsData.payments.length,
              onExcel: () => exportToExcel('rapport_financier_paiements', 'Paiements', reportsData.payments),
              pdfArgs: [
                'Rapport Financier & Caisse',
                'Encaissements USD / CDF',
                ['Réf', 'Client', 'Montant', 'Devise', 'Éq. USD', 'Méthode'],
                reportsData.payments.map((p: any) => [
                  p.transactionRef,
                  p.clientName,
                  p.amount,
                  p.currency,
                  p.amountUsdEquivalent,
                  p.method,
                ]),
                'rapport_financier_musa',
              ] as const,
            },
            {
              title: 'Rapport Restaurant & Room Service',
              count: reportsData.restaurantOrders.length,
              onExcel: () => exportToExcel('rapport_restaurant', 'Restaurant', reportsData.restaurantOrders),
              pdfArgs: [
                'Rapport Restaurant',
                'Ventes salle & room service',
                ['Commande', 'Type', 'Serveur', 'Total $', 'Statut'],
                reportsData.restaurantOrders.map((o: any) => [
                  o.orderRef,
                  o.orderType,
                  o.serverName,
                  o.totalUsd,
                  o.status,
                ]),
                'rapport_restaurant_musa',
              ] as const,
            },
            {
              title: 'Rapport des Stocks & Inventaires',
              count: reportsData.stockItems.length,
              onExcel: () => exportToExcel('rapport_stocks', 'Stocks', reportsData.stockItems),
              pdfArgs: [
                'État des Stocks',
                'Inventaire & seuils critiques',
                ['SKU', 'Article', 'Dépôt', 'Qté', 'Seuil', 'Coût $'],
                reportsData.stockItems.map((s: any) => [
                  s.sku,
                  s.name,
                  s.depot,
                  s.quantity,
                  s.minThreshold,
                  s.unitCostUsd,
                ]),
                'rapport_stocks_musa',
              ] as const,
            },
            {
              title: 'Rapport Personnel & Masse Salariale',
              count: reportsData.employees.length,
              onExcel: () => exportToExcel('rapport_rh_salaires', 'Personnel', reportsData.employees),
              pdfArgs: [
                'Rapport Ressources Humaines',
                'Effectifs et rémunérations',
                ['Nom', 'Poste', 'Service', 'Contrat', 'Salaire $'],
                reportsData.employees.map((e: any) => [
                  e.fullName,
                  e.roleTitle,
                  e.department,
                  e.contractType,
                  e.baseSalaryUsd,
                ]),
                'rapport_rh_musa',
              ] as const,
            },
            {
              title: 'Rapport Maintenance & Interventions',
              count: reportsData.maintenanceTickets.length,
              onExcel: () => exportToExcel('rapport_maintenance', 'Maintenance', reportsData.maintenanceTickets),
              pdfArgs: [
                'Rapport Maintenance',
                'Pannes signalées et résolutions',
                ['Titre', 'Équipement', 'Priorité', 'Coût Est. $', 'Statut'],
                reportsData.maintenanceTickets.map((m: any) => [
                  m.title,
                  m.equipment,
                  m.priority,
                  m.estimatedCostUsd,
                  m.status,
                ]),
                'rapport_maintenance_musa',
              ] as const,
            },
          ].map((rep) => (
            <div
              key={rep.title}
              className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <h3 className="font-semibold text-sm">{rep.title}</h3>
                <p className="font-mono-num text-xs text-stone-500 mt-1">{rep.count} enregistrement(s)</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void exportTableToPdf(
                      rep.pdfArgs[0],
                      rep.pdfArgs[1],
                      [...rep.pdfArgs[2]],
                      rep.pdfArgs[3],
                      rep.pdfArgs[4],
                      reportsData.settings
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
                <button
                  type="button"
                  onClick={rep.onExcel}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium"
                >
                  <Download className="h-3.5 w-3.5" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPrintableReport({
                      title: rep.pdfArgs[0],
                      subtitle: rep.pdfArgs[1],
                      headers: [...rep.pdfArgs[2]],
                      rows: rep.pdfArgs[3],
                      filename: rep.pdfArgs[4],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium"
                >
                  <Printer className="h-3.5 w-3.5" /> Imprimer
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {printableReport && (
        <ReportPrintPreviewModal
          report={printableReport}
          settings={reportsData?.settings}
          onClose={() => setPrintableReport(null)}
        />
      )}

      {module === 'audit' && (
        <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
              <tr>
                <th className="px-4 py-3">Date & Heure</th>
                <th className="px-4 py-3">Utilisateur & Rôle</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Détails immuables</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono-num whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('fr-FR')}
                  </td>
                  <td className="px-4 py-3">
                    <div>{log.actorEmail}</div>
                    <div className="text-stone-500">{log.actorRole}</div>
                  </td>
                  <td className="px-4 py-3 font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                    {log.action}
                  </td>
                  <td className="px-4 py-3">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {module === 'users' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 text-xs text-stone-700 dark:text-zinc-300 space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5 text-amber-900 dark:text-amber-300">
              <Info className="h-4 w-4 shrink-0" />
              Comment vos collaborateurs accèdent à leurs espaces respectifs :
            </p>
            <p>
              1. Ajoutez ci-dessous l’adresse <strong>e-mail Google</strong> du collaborateur (réceptionniste, technicien maintenance, gouvernante, caissier...) et choisissez son rôle.
            </p>
            <p>
              2. Le collaborateur ouvre le lien de la plateforme MUSA APPARTE, clique sur <strong>Espace Pro → Se connecter avec Google</strong> avec cette adresse e-mail.
            </p>
            <p>
              3. Le système reconnaît son compte et n’affiche dans sa barre latérale que les modules autorisés par son rôle.
            </p>
          </div>

          {/* CONFIGURATION MFA PERSONNELLE */}
          <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Authentification Multifacteur (MFA TOTP) — {profile?.email}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Statut actuel : {profile?.mfaEnabled ? 'Activée (Protection renforcée)' : 'Désactivée'}
                </p>
              </div>
              {profile?.mfaEnabled ? (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/api/admin/mfa/disable', { method: 'POST' });
                    await refreshProfile();
                    setFeedback('MFA désactivée.');
                  }}
                  className="rounded-lg border border-red-300 text-red-600 px-3 py-1.5 text-xs font-semibold"
                >
                  Désactiver MFA
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch<{ secret: string; qrDataUrl: string }>('/api/admin/mfa/setup', { method: 'POST' });
                    setMfaSetup(res);
                  }}
                  className="rounded-lg bg-amber-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  Configurer MFA (QR Code)
                </button>
              )}
            </div>

            {mfaSetup && (
              <div className="flex flex-wrap items-center gap-6 border-t border-stone-200 dark:border-zinc-800 pt-4">
                <img src={mfaSetup.qrDataUrl} alt="QR Code MFA TOTP" className="h-36 w-36 rounded-lg border" />
                <div className="space-y-2 text-xs">
                  <p>1. Scannez ce QR Code avec Google Authenticator ou Authy.</p>
                  <p className="font-mono-num">Clé secrète : {mfaSetup.secret}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <div>
                      <label className="block text-stone-500 mb-1">Code à 6 chiffres</label>
                      <input
                        type="text"
                        placeholder="000000"
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value)}
                        className="rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-1.5 font-mono-num"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch('/api/admin/mfa/enable', {
                          method: 'POST',
                          body: JSON.stringify({ code: mfaCode }),
                        });
                        setMfaSetup(null);
                        setMfaCode('');
                        await refreshProfile();
                        setFeedback('MFA TOTP activée avec succès.');
                      }}
                      className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 font-semibold self-end"
                    >
                      Valider & Activer
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(newUser) });
              setNewUser({ email: '', fullName: '', role: 'receptionniste' });
              setFeedback('Compte collaborateur enregistré avec rôle assigné.');
              load();
            }}
            className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end text-xs"
          >
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Adresse e-mail Google du membre
              </label>
              <input
                type="email"
                required
                placeholder="ex: reception@gmail.com"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Nom complet du collaborateur
              </label>
              <input
                type="text"
                required
                placeholder="Ex: David Kiala"
                value={newUser.fullName}
                onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">
                Rôle & permissions d’accès
              </label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2"
              >
                {Object.entries(ROLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-amber-700 text-white py-2 font-semibold inline-flex items-center justify-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Attribuer accès
            </button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">Collaborateur</th>
                  <th className="px-4 py-3">Rôle</th>
                  <th className="px-4 py-3">Connexion</th>
                  <th className="px-4 py-3">MFA</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{u.fullName}</div>
                      <div className="text-stone-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Rôle de ${u.fullName}`}
                        value={u.role}
                        onChange={async (e) => {
                          await apiFetch(`/api/admin/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ role: e.target.value }),
                          });
                          load();
                        }}
                        className="rounded border border-stone-300 dark:border-zinc-700 bg-transparent px-2 py-1"
                      >
                        {Object.entries(ROLE_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {u.uid.startsWith('pending-') ? 'En attente 1ère connexion' : 'Connecté Google'}
                    </td>
                    <td className="px-4 py-3">{u.mfaEnabled ? 'Activée' : 'Non'}</td>
                    <td className="px-4 py-3 uppercase font-semibold">{u.status}</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: u.status === 'active' ? 'blocked' : 'active' }),
                          });
                          load();
                        }}
                        className="text-amber-700 dark:text-amber-400 hover:underline"
                      >
                        {u.status === 'active' ? 'Bloquer' : 'Activer'}
                      </button>
                      {u.mfaEnabled && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/users/${u.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ resetMfa: true }),
                            });
                            load();
                          }}
                          className="text-stone-600 hover:underline"
                        >
                          Réinit. MFA
                        </button>
                      )}
                      {profile?.id !== u.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Supprimer le compte de ${u.email} ?`)) return;
                            await apiFetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
                            setFeedback('Compte supprimé.');
                            load();
                          }}
                          className="text-red-600 hover:underline"
                        >
                          Supprimer
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {module === 'backups' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
            <div>
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-600" />
                Instantané Cloud Chiffré AES-256-GCM
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Chiffre l’ensemble des établissements, hébergements, clients, réservations, factures, paiements et stocks avec empreinte SHA-256.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/api/admin/backups', { method: 'POST' });
                setFeedback('Sauvegarde cloud chiffrée créée et horodatée.');
                load();
              }}
              className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              Créer une sauvegarde chiffrée
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-500">
                <tr>
                  <th className="px-4 py-3">Référence</th>
                  <th className="px-4 py-3">Algorithme & Checksum</th>
                  <th className="px-4 py-3 text-right">Enregistrements</th>
                  <th className="px-4 py-3">Créée par</th>
                  <th className="px-4 py-3 text-right">Vérification / Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800">
                {backups.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono-num font-semibold">{b.backupRef}</td>
                    <td className="px-4 py-3 font-mono-num">
                      <div>{b.algorithm}</div>
                      <div className="text-stone-500 truncate max-w-xs">{b.checksumSha256}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">{b.recordCount}</td>
                    <td className="px-4 py-3">{b.createdBy}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          const verified = await apiFetch<any>(`/api/admin/backups/${b.id}/verify`);
                          const blob = new Blob([JSON.stringify(verified.snapshot, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${b.backupRef}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          setFeedback(`Intégrité vérifiée et archive ${b.backupRef} déchiffrée.`);
                        }}
                        className="text-amber-700 dark:text-amber-400 font-semibold hover:underline"
                      >
                        Vérifier & Télécharger JSON
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {module === 'settings' && settings && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
            setFeedback('Paramètres globaux mis à jour (WhatsApp, taux USD/CDF, taxes, textes publics).');
            load();
          }}
          className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Nom officiel de l’entreprise</label>
              <input
                type="text"
                value={settings.companyName}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Numéro WhatsApp public (sans +)</label>
              <input
                type="text"
                value={settings.whatsappNumber}
                onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Taux de change (1 USD en CDF)</label>
              <input
                type="number"
                step="0.01"
                value={settings.exchangeRateCdf}
                onChange={(e) => setSettings({ ...settings, exchangeRateCdf: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">TVA / Taxes (%)</label>
              <input
                type="number"
                step="0.01"
                value={settings.taxRatePct}
                onChange={(e) => setSettings({ ...settings, taxRatePct: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">E-mail de contact public</label>
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Téléphone réception</label>
              <input
                type="text"
                value={settings.contactPhone}
                onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Slogan d’accueil</label>
            <input
              type="text"
              value={settings.slogan}
              onChange={(e) => setSettings({ ...settings, slogan: e.target.value })}
              className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-stone-600 dark:text-zinc-400 font-medium mb-1">Adresse principale</label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="w-full rounded-lg border border-stone-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" className="rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-5 py-2.5 text-xs font-semibold">
              Enregistrer la configuration
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
