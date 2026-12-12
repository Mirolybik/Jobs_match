import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import { community } from './community-api';
import { errorMessage } from './utils';
import { Icon, useToast } from './ui';

/** One request at a time; stop both timers and in-flight reads in hidden tabs. */
export function useLiveResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  keys: unknown[],
  interval = 0,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const load = useRef(loader);
  load.current = loader;
  const key = JSON.stringify(keys);
  const previous = useRef('');
  const retry = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let live = true,
      running = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    if (previous.current !== key) {
      setData(null);
      setLoading(true);
      previous.current = key;
    }
    const run = async () => {
      clearTimeout(timer);
      if (!live || running || document.hidden) return;
      running = true;
      controller = new AbortController();
      try {
        const value = await load.current(controller.signal);
        if (live && !controller.signal.aborted) {
          setData(value);
          setError(null);
        }
      } catch (e) {
        if (live && !controller.signal.aborted) setError(e);
      } finally {
        running = false;
        if (live) {
          setLoading(false);
          if (!document.hidden && (interval || controller.signal.aborted))
            timer = setTimeout(run, controller.signal.aborted ? 0 : interval);
        }
      }
    };
    const visibility = () => {
      if (document.hidden) {
        clearTimeout(timer);
        controller?.abort();
      } else void run();
    };
    void run();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      live = false;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [key, interval, version]);
  return { data, error, loading, retry };
}

interface Counts {
  notifications: number;
  messages: number;
  applications: number;
  verifications: number;
  disputes: number;
}
const zero: Counts = {
  notifications: 0,
  messages: 0,
  applications: 0,
  verifications: 0,
  disputes: 0,
};
const Context = createContext({
  counts: zero,
  refreshCounts: () => {},
  favorites: new Set<string>(),
  favoritesReady: false,
  favoritesError: null as unknown,
  retryFavorites: () => {},
  favoriteBusy: new Set<string>(),
  toggleFavorite: async (_id: string) => {},
});
export function CommunityProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const identity = useRef(user?.id);
  identity.current = user?.id;
  const [favorites, setFavorites] = useState(new Set<string>());
  const [favoriteBusy, setFavoriteBusy] = useState(new Set<string>());
  const pending = useRef(new Set<string>());
  const favoriteResult = useLiveResource(
    (signal) =>
      user?.role === 'CANDIDATE'
        ? community.favoriteIds(signal)
        : Promise.resolve({ vacancyIds: [] }),
    [user?.id],
  );
  useEffect(() => {
    setFavorites(new Set());
    setFavoriteBusy(new Set());
    pending.current.clear();
  }, [user?.id]);
  useEffect(() => {
    if (favoriteResult.data) setFavorites(new Set(favoriteResult.data.vacancyIds));
  }, [favoriteResult.data]);
  const counters = useLiveResource(
    async (signal) => {
      if (!user) return zero;
      const endpoints = [
        ['notifications', '/notifications/unread-count'],
        ...(user.role === 'ADMIN'
          ? [
              ['verifications', '/admin/verifications?status=PENDING&limit=1'],
              ['disputes', '/admin/disputes?status=OPEN&limit=1'],
            ]
          : [
              ['messages', '/conversations/unread-count'],
              ...(user.role === 'EMPLOYER'
                ? [['applications', '/applications/inbox?status=PENDING&limit=1']]
                : []),
            ]),
      ];
      const values = await Promise.allSettled(
        endpoints.map(async ([name, path]) => {
          const d = await api<{
            unreadCount?: number;
            meta?: { total: number };
          }>(path, { signal });
          return [name, d.unreadCount ?? d.meta?.total ?? 0] as const;
        }),
      );
      return {
        ...zero,
        ...Object.fromEntries(values.flatMap((v) => (v.status === 'fulfilled' ? [v.value] : []))),
      };
    },
    [user?.id],
    20000,
  );
  async function toggleFavorite(id: string) {
    if (pending.current.has(id) || !favoriteResult.data) return;
    const owner = user?.id,
      was = favorites.has(id);
    pending.current.add(id);
    setFavoriteBusy(new Set(pending.current));
    setFavorites((prev) => {
      const next = new Set(prev);
      was ? next.delete(id) : next.add(id);
      return next;
    });
    try {
      await community.favorite(id, !was);
    } catch (e) {
      if (identity.current === owner) {
        setFavorites((prev) => {
          const next = new Set(prev);
          was ? next.add(id) : next.delete(id);
          return next;
        });
        toast(errorMessage(e), 'error');
      }
    } finally {
      if (identity.current === owner) {
        pending.current.delete(id);
        setFavoriteBusy(new Set(pending.current));
      }
    }
  }
  return (
    <Context.Provider
      value={{
        counts: counters.data || zero,
        refreshCounts: counters.retry,
        favorites,
        favoritesReady: !!favoriteResult.data,
        favoritesError: favoriteResult.error,
        retryFavorites: favoriteResult.retry,
        favoriteBusy,
        toggleFavorite,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useCommunity = () => useContext(Context);
export function Count({ value }: { value: number }) {
  return value > 0 ? <span className="nav-count">{value > 99 ? '99+' : value}</span> : null;
}
export function Verified({ company }: { company: { isVerified?: boolean } }) {
  return company.isVerified ? (
    <span className="verified-mark" title="Компания проверена администратором">
      <Icon name="shield" size={15} />
      Проверена
    </span>
  ) : null;
}
export function FavoriteButton({ id }: { id: string }) {
  const { favorites, favoriteBusy, favoritesReady, toggleFavorite } = useCommunity();
  const value = favorites.has(id);
  return (
    <button
      className={`icon-button favorite-button ${value ? 'is-favorite' : ''}`}
      aria-label={value ? 'Убрать из избранного' : 'Сохранить вакансию'}
      aria-pressed={value}
      disabled={!favoritesReady || favoriteBusy.has(id)}
      onClick={() => void toggleFavorite(id)}
    >
      <Icon name="heart" />
    </button>
  );
}
