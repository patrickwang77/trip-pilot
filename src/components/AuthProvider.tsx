"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import {
  getFirebaseClient,
  isFirebaseConfigured,
} from "@/lib/firebase/client";

export interface AppUser {
  uid: string;
  displayName: string;
  email?: string | null;
  photoURL?: string | null;
  isDemo: boolean;
}

export type AccessRole = "admin" | "allowlisted" | "denied" | null;

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  accessLoading: boolean;
  role: AccessRole;
  isAdmin: boolean;
  isAllowlisted: boolean;
  isFirebaseMode: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshAccess: () => Promise<void>;
  authError: string | null;
}

const DEMO_USER: AppUser = {
  uid: "demo-user",
  displayName: "旅人示範帳號",
  email: "demo@trippilot.local",
  isDemo: true,
};

const AuthContext = createContext<AuthContextValue>({
  user: DEMO_USER,
  loading: false,
  accessLoading: false,
  role: "admin",
  isAdmin: true,
  isAllowlisted: true,
  isFirebaseMode: false,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  getIdToken: async () => null,
  refreshAccess: async () => {},
  authError: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [accessLoading, setAccessLoading] = useState<boolean>(isFirebaseConfigured);
  const [role, setRole] = useState<AccessRole>(isFirebaseConfigured ? null : "admin");
  const [authError, setAuthError] = useState<string | null>(null);

  const checkServerAccess = useCallback(async (fbUser: User | null) => {
    if (!isFirebaseConfigured) {
      setRole("admin");
      setAccessLoading(false);
      return;
    }
    if (!fbUser) {
      setRole(null);
      setAccessLoading(false);
      return;
    }

    setAccessLoading(true);
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setRole("denied");
        return;
      }
      const data = (await res.json()) as { role?: AccessRole };
      setRole(data.role ?? "denied");
    } catch {
      setRole("denied");
    } finally {
      setAccessLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      setAccessLoading(false);
      setRole("admin");
      return;
    }

    const { auth } = getFirebaseClient();
    if (!auth) {
      setLoading(false);
      setAccessLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      setLoading(false);
      void checkServerAccess(nextUser);
    });
    return () => unsub();
  }, [checkServerAccess]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    if (!isFirebaseConfigured) return;
    const { auth, googleProvider } = getFirebaseClient();
    if (!auth || !googleProvider) return;
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Google 登入失敗，請稍後再試";
      setAuthError(msg);
    }
  };

  const signOut = async () => {
    if (!isFirebaseConfigured) return;
    const { auth } = getFirebaseClient();
    if (!auth) return;
    await firebaseSignOut(auth);
    setRole(null);
  };

  const getIdToken = async (): Promise<string | null> => {
    if (!isFirebaseConfigured || !firebaseUser) return null;
    try {
      return await firebaseUser.getIdToken();
    } catch {
      return null;
    }
  };

  const refreshAccess = async () => {
    await checkServerAccess(firebaseUser);
  };

  const user: AppUser | null = !isFirebaseConfigured
    ? DEMO_USER
    : firebaseUser
      ? {
          uid: firebaseUser.uid,
          displayName:
            firebaseUser.displayName || firebaseUser.email || "旅人",
          email: firebaseUser.email,
          photoURL: firebaseUser.photoURL,
          isDemo: false,
        }
      : null;

  const isAdmin = role === "admin";
  const isAllowlisted = role === "admin" || role === "allowlisted";

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        accessLoading,
        role,
        isAdmin,
        isAllowlisted,
        isFirebaseMode: isFirebaseConfigured,
        signInWithGoogle,
        signOut,
        getIdToken,
        refreshAccess,
        authError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
