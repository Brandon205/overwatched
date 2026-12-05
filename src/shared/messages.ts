import type { DayStats, Settings } from './storage.ts';

export type Message =
  /** Sent about once a second from a tab while a video is playing. */
  | { type: 'heartbeat'; elapsedMs: number; shortId: string | null }
  /** Sent while nothing is playing, to keep the overlay's numbers fresh. */
  | { type: 'getToday' };

export interface TodayResponse {
  day: DayStats;
  settings: Settings;
}
