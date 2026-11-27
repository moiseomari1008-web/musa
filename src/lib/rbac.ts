export type UserRole =
  | 'super_admin'
  | 'admin_general'
  | 'directeur'
  | 'gestionnaire_hotelier'
  | 'receptionniste'
  | 'caissier'
  | 'responsable_menage'
  | 'responsable_maintenance'
  | 'responsable_restaurant'
  | 'gestionnaire_stock'
  | 'responsable_rh'
  | 'comptable';

export type AdminModule =
  | 'dashboard'
  | 'properties'
  | 'units'
  | 'reservations'
  | 'clients'
  | 'billing'
  | 'payments'
  | 'housekeeping'
  | 'maintenance'
  | 'restaurant'
  | 'stocks'
  | 'hr'
  | 'reports'
  | 'audit'
  | 'publications'
  | 'settings'
  | 'users'
  | 'backups';

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Administrateur',
  admin_general: 'Administrateur Général',
  directeur: 'Directeur',
  gestionnaire_hotelier: 'Gestionnaire Hôtelier',
  receptionniste: 'Réceptionniste',
  caissier: 'Caissier',
  responsable_menage: 'Responsable de Ménage',
  responsable_maintenance: 'Responsable de Maintenance',
  responsable_restaurant: 'Responsable Restaurant',
  gestionnaire_stock: 'Gestionnaire de Stock',
  responsable_rh: 'Responsable Ressources Humaines',
  comptable: 'Comptable',
};

const ALL_MODULES: AdminModule[] = [
  'dashboard',
  'properties',
  'units',
  'reservations',
  'clients',
  'billing',
  'payments',
  'housekeeping',
  'maintenance',
  'restaurant',
  'stocks',
  'hr',
  'reports',
  'audit',
  'publications',
  'settings',
  'users',
  'backups',
];

export const ROLE_PERMISSIONS: Record<UserRole, AdminModule[]> = {
  super_admin: ALL_MODULES,
  admin_general: ALL_MODULES.filter((m) => m !== 'backups'),
  directeur: [
    'dashboard',
    'properties',
    'units',
    'reservations',
    'clients',
    'billing',
    'payments',
    'housekeeping',
    'maintenance',
    'restaurant',
    'stocks',
    'hr',
    'reports',
    'audit',
    'publications',
    'settings',
  ],
  gestionnaire_hotelier: [
    'dashboard',
    'properties',
    'units',
    'reservations',
    'clients',
    'housekeeping',
    'maintenance',
    'restaurant',
    'stocks',
    'publications',
    'reports',
  ],
  receptionniste: ['dashboard', 'units', 'reservations', 'clients', 'billing', 'housekeeping', 'maintenance'],
  caissier: ['dashboard', 'reservations', 'clients', 'billing', 'payments', 'reports'],
  responsable_menage: ['dashboard', 'units', 'housekeeping', 'stocks'],
  responsable_maintenance: ['dashboard', 'units', 'maintenance', 'stocks'],
  responsable_restaurant: ['dashboard', 'restaurant', 'stocks', 'billing', 'reports'],
  gestionnaire_stock: ['dashboard', 'stocks', 'reports'],
  responsable_rh: ['dashboard', 'hr', 'reports'],
  comptable: ['dashboard', 'billing', 'payments', 'reports', 'audit', 'hr'],
};

export function hasModulePermission(role: string, module: AdminModule): boolean {
  const perms = ROLE_PERMISSIONS[role as UserRole];
  if (!perms) return false;
  return perms.includes(module);
}
