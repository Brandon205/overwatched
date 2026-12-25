// Everything Overwatched stores lives in chrome.storage.local. Nothing leaves the browser.

export type Position =
  | 'top-left' | 'top-center' | 'top-right'
  | 'middle-left' | 'middle-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right';
export type Units = 'imperial' | 'metric';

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
  /** Widest the overlay can grow, as a percentage of the screen width. */
  maxSizePct: number;
  /** Make YouTube's audio crackle once you're in the red. */
  audioCrackle: boolean;
  /** Units for distance facts. */
  units: Units;
}

export const DEFAULT_SETTINGS: Settings = {
  dailyLimitMin: 30,
  shortsLimit: 15,
  resetHour: 4,
  visibleOnly: false,
  position: 'top-center',
  orangeAt: 1.25,
  redAt: 2,
  showFacts: true,
  maxSizePct: 80,
  audioCrackle: false,
  units: 'imperial',
};

/** The overlay reaches its largest size at this multiple of the limit. */
const FULL_SIZE_AT = 3;

/** Zoom for the overlay: 1x at the limit, growing steadily to maxScale at FULL_SIZE_AT. */
export function growScale(ratio: number, maxScale: number): number {
  const progress = Math.min(Math.max((ratio - 1) / (FULL_SIZE_AT - 1), 0), 1);
  return 1 + (Math.max(1, maxScale) - 1) * progress;
}

/** Seconds per red pulse: 2.4 when the overlay turns red, speeding up to 1 two limits later. */
export function pulseSeconds(ratio: number, redAt: number): number {
  const progress = Math.min(Math.max((ratio - redAt) / 2, 0), 1);
  return Math.round((2.4 - 1.4 * progress) * 5) / 5;
}

/** How badly to mangle the audio, 0 (untouched) to 1. Starts in the red, worst at twice that. */
export function crackleLevel(ratio: number, s: Pick<Settings, 'audioCrackle' | 'redAt'>): number {
  if (!s.audioCrackle || ratio < s.redAt) return 0;
  return Math.min(1, 0.25 + 0.75 * ((ratio - s.redAt) / s.redAt));
}

/**
 * Saved settings override defaults, so when defaults change, move anyone still on an old default
 * to the new one. Custom values are left alone.
 */
export function migrateSettings(saved: Partial<Settings>, previousVersion: string): Partial<Settings> {
  const next: Partial<Settings> & { maxGrow?: number } = { ...saved };
  if (!/^0\.[123]\./.test(previousVersion)) return next;
  if (next.orangeAt === 2 && next.redAt === 3) Object.assign(next, { orangeAt: 1.5, redAt: 2 });
  if (next.orangeAt === 1.5) next.orangeAt = DEFAULT_SETTINGS.orangeAt;
  if (next.shortsLimit === 20) next.shortsLimit = DEFAULT_SETTINGS.shortsLimit;
  if (next.position === 'top-right') next.position = DEFAULT_SETTINGS.position;
  delete next.maxGrow; // replaced by maxSizePct
  return next;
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
