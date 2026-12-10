// Single writer for watch stats. Content scripts send heartbeats; we credit time here so that
// two tabs playing at once still only count as one person watching (wall-clock time, not video time).

import type { Message, TodayResponse } from '../shared/messages.ts';
import { EMPTY_DAY, HISTORY_DAYS, getSettings, type DayStats, type StorageShape } from '../shared/storage.ts';
import { dayKey } from '../shared/time.ts';

/** Max time credited for one heartbeat, in case a tab was frozen and then reports a huge gap. */
const MAX_CREDIT_MS = 5_000;

/** When we last credited any watch time, across all tabs. In memory: a worker restart just resets it. */
let lastCreditAt = 0;

// Storage writes are read-modify-write, so run them one at a time.
let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn);
  queue = run.catch(() => undefined);
  return run;
}

async function today(): Promise<TodayResponse> {
  const settings = await getSettings();
  const key = dayKey(new Date(), settings.resetHour);
  const { days } = (await chrome.storage.local.get('days')) as StorageShape;
  return { day: { ...EMPTY_DAY, ...days?.[key] }, settings };
}

async function heartbeat(elapsedMs: number, shortId: string | null): Promise<TodayResponse> {
  const settings = await getSettings();
  const now = Date.now();
  const key = dayKey(new Date(now), settings.resetHour);
  const { days = {}, shortIds } = (await chrome.storage.local.get(['days', 'shortIds'])) as StorageShape;
  const day: DayStats = { ...EMPTY_DAY, ...days[key] };

  // Credit no more than the time since the last credit from ANY tab, so overlapping tabs don't stack.
  const credit = Math.max(0, Math.min(elapsedMs, now - lastCreditAt, MAX_CREDIT_MS));
  lastCreditAt = now;
  day.watchMs += credit;

  const writes: StorageShape = {};
  if (shortId) {
    day.shortsMs += credit;
    const seen = shortIds?.day === key ? shortIds.ids : [];
    if (!seen.includes(shortId)) {
      day.shortsCount += 1;
      writes.shortIds = { day: key, ids: [...seen, shortId] };
    }
  }

  days[key] = day;
  writes.days = pruned(days);
  await chrome.storage.local.set(writes);
  return { day, settings };
}

function pruned(days: Record<string, DayStats>): Record<string, DayStats> {
  const keys = Object.keys(days).sort();
  if (keys.length <= HISTORY_DAYS) return days;
  return Object.fromEntries(keys.slice(-HISTORY_DAYS).map((k) => [k, days[k]]));
}

// Nothing shows on YouTube until a limit is passed, so open settings once to explain that and let people pick limits.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.runtime.openOptionsPage();
});

// v0.2 lowered the color thresholds from 2x/3x to 1.5x/2x. Saved settings override defaults,
// so move anyone still on the old defaults to the new ones (custom values are left alone).
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'update') return;
  const { settings } = (await chrome.storage.local.get('settings')) as StorageShape;
  if (settings?.orangeAt === 2 && settings?.redAt === 3) {
    await chrome.storage.local.set({ settings: { ...settings, orangeAt: 1.5, redAt: 2 } });
  }
});

chrome.runtime.onMessage.addListener((msg: Message, _sender, sendResponse) => {
  if (msg?.type === 'heartbeat') {
    serialized(() => heartbeat(msg.elapsedMs, msg.shortId)).then(sendResponse);
    return true; // async response
  }
  if (msg?.type === 'getToday') {
    serialized(today).then(sendResponse);
    return true;
  }
  return false;
});
