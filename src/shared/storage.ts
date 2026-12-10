// Everything Overwatched stores lives in chrome.storage.local. Nothing leaves the browser.

export type Position =
  | 'top-left' | 'top-center' | 'top-right'
  | 'middle-left' | 'middle-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';
export type Units = 'imperial' | 'metric';

/** Miles for US/Liberia/Myanmar browsers, kilometers everywhere else. */
const LOCALE_UNITS: Units = /^en-(US|LR)$|^my\b/i.test(globalThis.navigator?.language ?? '') ? 'imperial' : 'metric';

export interface Settings {
  /** Overlay stays hidden until today's watch time passes this. */
  dailyLimitMin: number;
  /** Shorts overlay stays hidden until today's Shorts count passes this. */
  shortsLimit: number;
  /** Hour (0–23) when a new "day" starts, so late nights count toward the previous day. */
  resetHour: number;
  /** Only count playback while the YouTube tab is visible. */
  visibleOnly: boolean;
  position: Position;
  /** Overlay turns orange at this multiple of the limit... */
  orangeAt: number;
  /** ...and red (pulsing) at this multiple. */
  redAt: number;
  showFacts: boolean;
  /** How big the overlay can grow the further you go past your limit (1 = never grows). */
  maxGrow: number;
  /** Units for distance facts. */
  units: Units;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyLimitMin: 30,
  shortsLimit: 20,
  resetHour: 4,
  visibleOnly: false,
  position: 'top-right',
  orangeAt: 1.5,
  redAt: 2,
  showFacts: true,
  maxGrow: 2.5,
  units: LOCALE_UNITS,
};

/**
 * How much bigger the overlay is at a given multiple of the limit: 1x at the limit, then +50% per
 * extra limit's worth (2x limit → 1.5x size, 3x → 2x), up to maxGrow.
 */
export function growScale(ratio: number, maxGrow: number): number {
  if (!Number.isFinite(ratio)) return Math.max(1, maxGrow);
  return Math.min(Math.max(1, 1 + (ratio - 1) * 0.5), Math.max(1, maxGrow));
}

export interface DayStats {
  watchMs: number;
  shortsMs: number;
  shortsCount: number;
}

export const EMPTY_DAY: DayStats = { watchMs: 0, shortsMs: 0, shortsCount: 0 };

/** Days of history kept for the popup chart. Older days are pruned. */
export const HISTORY_DAYS = 60;

export interface StorageShape {
  settings?: Partial<Settings>;
  days?: Record<string, DayStats>;
  /** Shorts IDs seen today, only to avoid counting a re-watched Short twice. Replaced each day. */
  shortIds?: { day: string; ids: string[] };
}

export async function getSettings(): Promise<Settings> {
  const { settings } = (await chrome.storage.local.get('settings')) as StorageShape;
  return { ...DEFAULT_SETTINGS, ...settings };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ settings: next });
  return next;
}

export async function getDays(): Promise<Record<string, DayStats>> {
  const { days } = (await chrome.storage.local.get('days')) as StorageShape;
  return days ?? {};
}
