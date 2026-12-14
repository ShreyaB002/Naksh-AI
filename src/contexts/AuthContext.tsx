import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ensureUserDocuments } from '../lib/firestoreService';
import type { UserProfile } from '../types/naksh';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  setProfile: (profile: UserProfile | null) => void;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  checkEmailVerified: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const syncProfileForUser = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      return;
    }
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      return;
    }
    const loaded = await ensureUserDocuments(firebaseUser);
    setProfile(loaded);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      try {
        await syncProfileForUser(firebaseUser);
      } catch (err) {
        console.error('Failed to sync user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [syncProfileForUser]);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await syncProfileForUser(auth.currentUser);
    }
  }, [syncProfileForUser]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await syncProfileForUser(cred.user);
  }, [syncProfileForUser]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await syncProfileForUser(cred.user);
    },
    [syncProfileForUser],
  );

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name.trim().slice(0, 100) });
    await sendEmailVerification(cred.user);
    setUser({ ...cred.user });
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const checkEmailVerified = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    setUser(auth.currentUser);
    if (auth.currentUser.emailVerified) {
      await syncProfileForUser(auth.currentUser);
      return true;
    }
    return false;
  }, [syncProfileForUser]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        setProfile,
        refreshProfile,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerification,
        checkEmailVerified,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
