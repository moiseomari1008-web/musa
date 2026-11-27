import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { hasModulePermission } from '../lib/rbac.ts';
import type { AdminModule, UserRole } from '../lib/rbac.ts';

export interface AppUserRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: string;
  mfaEnabled: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: AppUserRecord;
}

const OWNER_EMAIL = 'moiseomari1008@gmail.com';

export async function getOrSyncAppUser(decoded: DecodedIdToken): Promise<AppUserRecord> {
  const email = (decoded.email || '').toLowerCase();
  const displayName = decoded.name || email.split('@')[0] || 'Administrateur';

  const existingByUid = await db.select().from(users).where(eq(users.uid, decoded.uid));
  if (existingByUid.length > 0) {
    const [updated] = await db
      .update(users)
      .set({ email, lastLoginAt: new Date() })
      .where(eq(users.id, existingByUid[0].id))
      .returning();
    return updated as AppUserRecord;
  }

  const existingByEmail = await db.select().from(users).where(eq(users.email, email));
  if (existingByEmail.length > 0) {
    const [updated] = await db
      .update(users)
      .set({
        uid: decoded.uid,
        fullName: existingByEmail[0].fullName || displayName,
        lastLoginAt: new Date(),
      })
      .where(eq(users.id, existingByEmail[0].id))
      .returning();
    return updated as AppUserRecord;
  }

  const countRows = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  const totalUsers = countRows[0]?.count ?? 0;
  const isOwner = email === OWNER_EMAIL || totalUsers === 0;

  const [created] = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      fullName: displayName,
      role: isOwner ? 'super_admin' : 'receptionniste',
      status: 'active',
      mfaEnabled: false,
      lastLoginAt: new Date(),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email, lastLoginAt: new Date() },
    })
    .returning();

  return created as AppUserRecord;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentification requise : jeton manquant.' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decodedToken;
    const appUser = await getOrSyncAppUser(decodedToken);

    if (appUser.status === 'blocked') {
      return res.status(403).json({
        error: 'Votre compte a été suspendu par un administrateur. Contactez la direction.',
      });
    }

    req.appUser = appUser;
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
  }
};

export const requireModule = (module: AdminModule) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.appUser) {
      return res.status(401).json({ error: 'Authentification requise.' });
    }
    if (!hasModulePermission(req.appUser.role, module)) {
      return res.status(403).json({
        error: `Accès refusé : votre rôle (${req.appUser.role}) ne permet pas d'accéder au module ${module}.`,
      });
    }
    next();
  };
};

export const requireAnyModule = (...modules: AdminModule[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.appUser) {
      return res.status(401).json({ error: 'Authentification requise.' });
    }
    if (!modules.some((m) => hasModulePermission(req.appUser!.role, m))) {
      return res.status(403).json({
        error: `Accès refusé : votre rôle (${req.appUser.role}) ne permet pas d'accéder à cette ressource.`,
      });
    }
    next();
  };
};

