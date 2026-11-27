import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type { AdminModule, UserRole } from '../lib/rbac.ts';

export interface AppProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: string;
  mfaEnabled: boolean;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: AppProfile | null;
  permissions: AdminModule[];
  loading: boolean;
  authError: string | null;
  mfaVerified: boolean;
  setMfaVerified: (v: boolean) => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, init?: RequestInit) => Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<AppProfile | null>(null);
  const [permissions, setPermissions] = useState<AdminModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mfaVerified, setMfaVerified] = useState(false);

  const fetchBackendProfile = useCallback(async (user: FirebaseUser) => {
    try {
      setAuthError(null);
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Accès administratif non autorisé.');
      }
      const data = await res.json();
      setProfile(data.user);
      setPermissions(data.permissions || []);
      if (!data.user?.mfaEnabled) {
        setMfaVerified(true);
      }
    } catch (err) {
      setProfile(null);
      setPermissions([]);
      setAuthError(err instanceof Error ? err.message : 'Erreur d’authentification.');
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await fetchBackendProfile(user);
      } else {
        setProfile(null);
        setPermissions([]);
        setMfaVerified(false);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [fetchBackendProfile]);

  const loginWithGoogle = async () => {
    setAuthError(null);
    const cred = await signInWithPopup(auth, googleAuthProvider);
    setMfaVerified(false);
    await fetchBackendProfile(cred.user);
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setPermissions([]);
    setMfaVerified(false);
  };

  const refreshProfile = async () => {
    if (firebaseUser) {
      await fetchBackendProfile(firebaseUser);
    }
  };

  const apiFetch = useCallback(
    async <T = unknown>(url: string, init?: RequestInit): Promise<T> => {
      if (!firebaseUser) throw new Error('Session expirée. Veuillez vous reconnecter.');
      const token = await firebaseUser.getIdToken();
      const res = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Erreur serveur (${res.status})`);
      }
      return data as T;
    },
    [firebaseUser]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        permissions,
        loading,
        authError,
        mfaVerified,
        setMfaVerified,
        loginWithGoogle,
        logout,
        refreshProfile,
        apiFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
