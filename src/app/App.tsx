import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { readSession } from '@/features/account/session';
import { guessDeviceName } from '@/features/sync/deviceName';
import { readSpace } from '@/features/sync/space';
import { recordPersistence, renewPersistence } from '@/lib/storage';
import { PreferencesProvider } from './PreferencesProvider';
import { RootErrorBoundary } from './RootErrorBoundary';
import { routes } from './routes';
import { UpdateProvider } from './UpdateProvider';

export function App() {
  const [router] = useState(() => createBrowserRouter(routes));
  // The sync engine loads only on a device that syncs (F49), and stops when sync stops.
  const syncing = useLiveQuery(async () => (await readSpace().catch(() => null))?.spaceId ?? null);
  useEffect(() => {
    if (!syncing) return;
    let stop: (() => void) | undefined;
    let ended = false;
    void import('@/features/sync/engine').then(({ startSync }) => {
      if (!ended) stop = startSync();
    });
    return () => {
      ended = true;
      stop?.();
    };
  }, [syncing]);
  // The buddy goes into the library, so the backup and sync carry it (ADR 0027).
  useEffect(() => {
    let stop: (() => void) | undefined;
    let ended = false;
    void import('@/features/buddy/keeper').then(({ startKeeper }) => {
      if (!ended) stop = startKeeper();
    });
    return () => {
      ended = true;
      stop?.();
    };
  }, []);
  // A signed-in device with no sync turns on the account's sync (decision A1), as after a sign-in. The
  // check stops at once when the writer paused sync here or syncs with a pairing link.
  const signedIn = useLiveQuery(async () => (await readSession().catch(() => null)) !== null);
  useEffect(() => {
    if (!signedIn || syncing !== null) return;
    void import('@/features/account/accountSync')
      .then(({ startAccountSync }) => startAccountSync(guessDeviceName()))
      .catch(() => undefined);
  }, [signedIn, syncing]);
  // The profile can change on another device, so the copy here follows the server as Vlo opens (ADR 0011).
  // The toolbar and the keys follow the account too (ADR 0013).
  useEffect(() => {
    if (!signedIn) return;
    void import('@/features/account/profileServer')
      .then(({ refreshProfile }) => refreshProfile())
      .catch(() => undefined);
    let stop: (() => void) | undefined;
    let ended = false;
    void import('@/features/account/writerToolsServer').then(({ followWriterTools }) => {
      if (!ended) stop = followWriterTools();
    });
    return () => {
      ended = true;
      stop?.();
    };
  }, [signedIn]);
  // Persistent storage: Vlo asks again at start, and at once after an install, because Chrome and Safari
  // often grant it to an installed app.
  useEffect(() => {
    void renewPersistence();
    const installed = () => void recordPersistence();
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  // The daily count (Phase 18, decision A3) and the weekly usage counts (plan Task E5): a few seconds after
  // Vlo opens, each minute while it is on the screen, and as it leaves the screen. The daily count goes only
  // on a new day or after the projects change, and the weekly report once a week, so most checks send
  // nothing. A visitor who is not signed in counts too. A share link's reader never counts.
  useEffect(() => {
    const count = () => {
      if (window.location.pathname.startsWith('/r/')) return;
      const leaving = document.visibilityState !== 'visible';
      void import('@/features/account/dailyCount').then(({ sendDailyCount }) => sendDailyCount(leaving));
      void import('@/features/usage/usage').then(({ sendWeeklyReport }) => sendWeeklyReport());
    };
    const timer = setTimeout(count, 5_000);
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') count();
    }, 60_000);
    document.addEventListener('visibilitychange', count);
    return () => {
      clearTimeout(timer);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', count);
    };
  }, []);
  return (
    <RootErrorBoundary>
      <UpdateProvider>
        <PreferencesProvider>
          <RouterProvider router={router} />
        </PreferencesProvider>
      </UpdateProvider>
    </RootErrorBoundary>
  );
}
