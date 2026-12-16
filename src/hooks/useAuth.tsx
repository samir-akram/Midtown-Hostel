import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOut, signInWithGoogle, testConnection } from '../lib/firebase.ts';
import { checkIsUserAdmin } from '../services/hotelRepository.ts';
import { describeSignInError, type SignInErrorText } from '../lib/authErrors.ts';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminChecked: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Set when the last sign-in attempt failed, cleared on the next attempt. */
  signInError: SignInErrorText | null;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  authReady: false,
  isAdmin: false,
  adminChecked: false,
  signIn: async () => {},
  signOut: async () => {},
  signInError: null,
});

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const [signInError, setSignInError] = useState<SignInErrorText | null>(null);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        const adminStatus = await checkIsUserAdmin(nextUser.uid, nextUser.email);
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }
      setAdminChecked(true);
    });
    return unsubscribe;
  }, []);

  const signIn = async () => {
    setSignInError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      // A failed sign-in used to reach only the console, so the button looked dead.
      setSignInError(describeSignInError(error));
    }
  };

  const signOut = async () => {
    await logOut();
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider
      value={{ user, authReady, isAdmin, adminChecked, signIn, signOut, signInError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
