import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useDocumentTitle } from '@/app/useDocumentTitle';
import { cn } from '@/ui/cn';
import { BuddyHost } from './BuddyHost';
import { useBuddySettings } from './settings';

/**
 * The buddy page (design 8.2). Close goes back to the screen that the writer came from. In the small window
 * of the extension and of Safari (`?window=1`), Close closes the window.
 */
export function BuddyPage() {
  const { name } = useBuddySettings();
  const small = useSearchParams()[0].get('window') === '1';
  const navigate = useNavigate();
  // The first page of a tab has no page before it.
  const first = useLocation().key === 'default';
  useDocumentTitle(name === '' ? 'Your writing buddy' : `${name}, your writing buddy`);

  const close = useCallback(() => {
    if (small) window.close();
    else if (first) void navigate('/');
    else void navigate(-1);
  }, [small, first, navigate]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) close();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [close]);

  return (
    <main
      className={cn(
        'mx-auto grid min-h-dvh w-full max-w-xl content-start',
        small ? 'gap-2 px-2 py-2' : 'gap-6 px-4 py-6',
      )}
    >
      <BuddyHost where={small ? 'window' : 'page'} onClose={close} />
    </main>
  );
}
