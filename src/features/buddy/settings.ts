import { localStore, useLocalStore } from '@/app/localStore';
import { readFrame, SMALL_START, type Frame } from './movable';
import { BUDDIES, cleanName, type BuddyId } from './buddies';

/** The buddy's choices on this device (design 8.2a). Vlo gives no buddy a name: the writer does. */
export interface BuddySettings {
  /** Null until the first meeting ends. */
  buddy: BuddyId | null;
  name: string;
  /** When the writer chose the buddy and its name (ADR 0027). Zero for a choice from before Phase 23. */
  namedAt: number;
  /** The writer saw the introduction and chose "Not now", so Vlo does not open it again. */
  introduced: boolean;
  /** The zoom of the buddy panel in percent, 75 to 200. */
  zoom: number;
  size: 'compact' | 'expanded';
  panel: BuddyPanelId;
  /** The project that takes the notes, the sprints and the words from writing pages. */
  homeProjectId: string | null;
  /** The small buddy in the editor. When it is off, a button with its face brings it back. */
  showInEditor: boolean;
  /** The place and the size of the small buddy, and of the buddy window in the page (ADR 0026). */
  small: Frame;
  open: Frame;
  /** Hide the buddy keeps the counts and the panels, and removes the picture. */
  hidden: boolean;
}

export type BuddyPanelId = 'today' | 'note' | 'sprint' | 'ideas' | 'works';
const PANELS: readonly BuddyPanelId[] = ['today', 'note', 'sprint', 'ideas', 'works'];

const ZOOM_MIN = 75;
const ZOOM_MAX = 200;
const ZOOM_STEP = 25;

const DEFAULTS: BuddySettings = {
  buddy: null,
  name: '',
  namedAt: 0,
  introduced: false,
  zoom: 100,
  size: 'expanded',
  panel: 'today',
  homeProjectId: null,
  showInEditor: true,
  small: SMALL_START,
  open: { x: 1, y: 1, w: 400, h: 680 },
  hidden: false,
};

const clampZoom = (zoom: number) =>
  Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom / ZOOM_STEP) * ZOOM_STEP));

/** One zoom step out (-1) or in (1), or back to 100% (0). */
export function stepZoom(zoom: number, by: -1 | 0 | 1): number {
  return by === 0 ? 100 : clampZoom(zoom + by * ZOOM_STEP);
}

/** The new buddy of a writer who chose one of the first six. The name stays. */
const OLD_BUDDIES: Partial<Record<string, BuddyId>> = {
  poet: 'ghost',
  student: 'penguin',
  diarist: 'bunny',
  cat: 'kitten',
  robot: 'penguin',
  author: 'bear',
};

export function cleanBuddySettings(raw: unknown): BuddySettings {
  if (!raw || typeof raw !== 'object') return DEFAULTS;
  const value = raw as Partial<Record<keyof BuddySettings, unknown>>;
  const id = OLD_BUDDIES[String(value.buddy)] ?? value.buddy;
  return {
    buddy: BUDDIES.find((b) => b.id === id)?.id ?? null,
    name: typeof value.name === 'string' ? (cleanName(value.name) ?? '') : '',
    namedAt:
      typeof value.namedAt === 'number' && Number.isSafeInteger(value.namedAt) && value.namedAt > 0
        ? value.namedAt
        : 0,
    introduced: value.introduced === true,
    zoom:
      typeof value.zoom === 'number' && Number.isFinite(value.zoom) ? clampZoom(value.zoom) : DEFAULTS.zoom,
    size: value.size === 'compact' ? 'compact' : 'expanded',
    panel: PANELS.includes(value.panel as BuddyPanelId) ? (value.panel as BuddyPanelId) : DEFAULTS.panel,
    homeProjectId: typeof value.homeProjectId === 'string' ? value.homeProjectId : null,
    showInEditor: value.showInEditor !== false,
    small: readFrame(value.small, DEFAULTS.small),
    open: readFrame(value.open, DEFAULTS.open),
    hidden: value.hidden === true,
  };
}

/** The working copy on this device. The keeper (`keeper.ts`) copies its buddy and name to the library. */
export const buddyStore = localStore('vlo:buddy', cleanBuddySettings);

export function setBuddySettings(change: Partial<BuddySettings>): void {
  buddyStore.set({ ...buddyStore.get(), ...change });
}

/** True until the writer picks a buddy or chooses "Not now". */
export function needsIntroduction(): boolean {
  const { buddy, introduced } = buddyStore.get();
  return buddy === null && !introduced;
}

export function useBuddySettings(): BuddySettings {
  return useLocalStore(buddyStore);
}
