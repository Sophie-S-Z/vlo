import { localStore, useLocalStore } from '@/app/localStore';
import { BUDDIES, type BuddyId } from './buddies';

/** The buddy's choices on this device (design 8.2a). Vlo gives no buddy a name: the writer does. */
export interface BuddySettings {
  /** Null until the first meeting ends. */
  buddy: BuddyId | null;
  /** The skin tone of a person, 0 to 3. */
  tone: number;
  name: string;
  /** The zoom of the buddy panel in percent, 75 to 200. */
  zoom: number;
  size: 'compact' | 'expanded';
  panel: BuddyPanelId;
  /** The project that takes the notes, the sprints and the words from writing pages. */
  homeProjectId: string | null;
  /** The small buddy in a corner of the editor. */
  showInEditor: boolean;
  /** Hide the buddy keeps the counts and the panels, and removes the picture. */
  hidden: boolean;
}

export type BuddyPanelId = 'today' | 'note' | 'sprint' | 'ideas';
export const PANELS: readonly BuddyPanelId[] = ['today', 'note', 'sprint', 'ideas'];

export const NAME_MAX = 24;
const ZOOM_MIN = 75;
const ZOOM_MAX = 200;
const ZOOM_STEP = 25;

const DEFAULTS: BuddySettings = {
  buddy: null,
  tone: 0,
  name: '',
  zoom: 100,
  size: 'expanded',
  panel: 'today',
  homeProjectId: null,
  showInEditor: true,
  hidden: false,
};

/** The name with no spaces at its ends, or null when it is empty or longer than 24 characters. */
export function cleanName(text: string): string | null {
  const name = text.trim();
  return name === '' || Array.from(name).length > NAME_MAX ? null : name;
}

const clampZoom = (zoom: number) =>
  Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom / ZOOM_STEP) * ZOOM_STEP));

/** One zoom step out (-1) or in (1), or back to 100% (0). */
export function stepZoom(zoom: number, by: -1 | 0 | 1): number {
  return by === 0 ? 100 : clampZoom(zoom + by * ZOOM_STEP);
}

export function cleanBuddySettings(raw: unknown): BuddySettings {
  if (!raw || typeof raw !== 'object') return DEFAULTS;
  const value = raw as Partial<Record<keyof BuddySettings, unknown>>;
  const buddy = BUDDIES.find((b) => b.id === value.buddy);
  const tone = typeof value.tone === 'number' && Number.isInteger(value.tone) ? value.tone : 0;
  return {
    buddy: buddy?.id ?? null,
    tone: buddy && tone >= 0 && tone < buddy.tones ? tone : 0,
    name: typeof value.name === 'string' ? (cleanName(value.name) ?? '') : '',
    zoom:
      typeof value.zoom === 'number' && Number.isFinite(value.zoom) ? clampZoom(value.zoom) : DEFAULTS.zoom,
    size: value.size === 'compact' ? 'compact' : 'expanded',
    panel: PANELS.includes(value.panel as BuddyPanelId) ? (value.panel as BuddyPanelId) : DEFAULTS.panel,
    homeProjectId: typeof value.homeProjectId === 'string' ? value.homeProjectId : null,
    showInEditor: value.showInEditor !== false,
    hidden: value.hidden === true,
  };
}

const store = localStore('vlo:buddy', cleanBuddySettings);

export const getBuddySettings = store.get;
/** For tests: read the stored value again. */
export const reloadBuddySettings = store.reload;

export function setBuddySettings(change: Partial<BuddySettings>): void {
  store.set({ ...store.get(), ...change });
}

export function useBuddySettings(): BuddySettings {
  return useLocalStore(store);
}
