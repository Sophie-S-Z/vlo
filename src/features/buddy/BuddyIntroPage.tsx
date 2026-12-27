import { useLocation, useNavigate } from 'react-router';
import { useDocumentTitle } from '@/app/useDocumentTitle';
import { MotionViewTransition } from '@/ui/MotionViewTransition';
import { MeetBuddy } from './MeetBuddy';
import { useBuddySettings } from './settings';

/**
 * The introduction (ADR 0025): each writer meets a buddy once, on a page of its own. A new writer gets it after
 * the first tap of the welcome, and then goes on to the first page. Any other writer gets it before the Library.
 */
export function BuddyIntroPage() {
  useDocumentTitle('Meet your writing buddy');
  const navigate = useNavigate();
  const settings = useBuddySettings();
  // The browser keeps this state with the page, so a reload still leads to the new project.
  const { next = '/' } = (useLocation().state ?? {}) as { next?: string };
  const goOn = () => void navigate(next, { replace: true });

  return (
    <MotionViewTransition exit="vlo-zoom-through">
      <div className="grain flex min-h-dvh flex-col">
        <header className="mx-auto w-full max-w-4xl px-4 py-3 sm:px-6">
          <span className="font-display text-2xl font-semibold">Vlo</span>
        </header>
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-12">
          <MeetBuddy settings={settings} onDone={goOn} onLater={goOn} />
        </main>
      </div>
    </MotionViewTransition>
  );
}
