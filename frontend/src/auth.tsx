import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { User } from './types';
import { getUser, restoreSession, subscribeAuth, reloadUser, logout } from './api';

const AuthContext = createContext<{
  user: User | null;
  booting: boolean;
  reload: typeof reloadUser;
  signOut: typeof logout;
}>({ user: null, booting: true, reload: reloadUser, signOut: logout });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getUser());
  const [booting, setBooting] = useState(true);
  useEffect(() => subscribeAuth(setUser), []);
  useEffect(() => {
    let live = true;
    restoreSession()
      .catch(() => undefined)
      .finally(() => {
        if (live) setBooting(false);
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <AuthContext.Provider value={{ user, booting, reload: reloadUser, signOut: logout }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
export const homeForRole = (role?: string) =>
  role === 'EMPLOYER'
    ? '/employer'
    : role === 'ADMIN'
      ? '/admin/complaints'
      : role === 'CANDIDATE'
        ? '/vacancies'
        : '/';
