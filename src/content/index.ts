// Content script on youtube.com: watches for playback, sends heartbeats, drives the overlay.

import type { Message, TodayResponse } from '../shared/messages.ts';
import { crackleLevel } from '../shared/storage.ts';
import { Crackle } from './audio.ts';
import { Overlay } from './overlay.ts';
import { currentShortId } from './shorts.ts';
import { findPlayingVideo, isWatchPage } from './tracker.ts';

const TICK_MS = 1_000;
/** While nothing plays, refresh numbers less often (e.g. another tab is adding time). */
const IDLE_REFRESH_MS = 10_000;

const overlay = new Overlay();
const crackle = new Crackle();
let latest: TodayResponse | null = null;
let lastTickAt = Date.now();
let lastRefreshAt = 0;
let timer: number | undefined;

async function send(msg: Message): Promise<TodayResponse | null> {
  try {
    return (await chrome.runtime.sendMessage(msg)) as TodayResponse;
  } catch (err) {
    // The extension was reloaded or removed: this copy of the script is orphaned, so shut it down.
    if (!chrome.runtime?.id || String(err).includes('Extension context invalidated')) {
      clearInterval(timer);
      overlay.destroy();
      crackle.stop();
    }
    return null;
  }
}

async function tick() {
  const now = Date.now();
  const elapsedMs = now - lastTickAt;
  lastTickAt = now;

  const playing = findPlayingVideo();
  const visibleOnly = latest?.settings.visibleOnly ?? false;
  const counting = !!playing && (!visibleOnly || document.visibilityState === 'visible');

  if (counting) {
    latest = (await send({ type: 'heartbeat', elapsedMs, shortId: currentShortId() })) ?? latest;
    lastRefreshAt = now;
  } else if (!latest || now - lastRefreshAt >= IDLE_REFRESH_MS) {
    latest = (await send({ type: 'getToday' })) ?? latest;
    lastRefreshAt = now;
  }

  if (latest) {
    overlay.update({
      ...latest,
      onWatchPage: isWatchPage(),
      onShortsPage: currentShortId() !== null,
    });
    const { day, settings } = latest;
    const limitMs = settings.dailyLimitMin * 60_000;
    const ratio = day.watchMs > limitMs ? (limitMs > 0 ? day.watchMs / limitMs : Infinity) : 0;
    crackle.update(playing, crackleLevel(ratio, settings));
  } else {
    overlay.hide();
  }
}

// Settings changed in the options page: refresh on the next tick instead of waiting.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) lastRefreshAt = 0;
});

timer = window.setInterval(tick, TICK_MS);
tick();
