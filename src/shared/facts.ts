// "In the time you've watched today, you could have..." Everything is computed locally from minutes.

import type { Units } from './storage.ts';

interface Fact {
  /** Only show once at least this many minutes have been watched, so the numbers make sense. */
  minMinutes: number;
  text: (minutes: number, units: Units) => string;
}

/** Walking pace: 3 mph / 5 km/h. */
function walked(m: number, units: Units): string {
  return units === 'imperial' ? `${(m / 20).toFixed(1)} miles` : `${(m / 12).toFixed(1)} km`;
}

const whole = (n: number) => Math.floor(n).toLocaleString();
const plural = (n: number, one: string, many: string) => (Math.floor(n) === 1 ? one : many);

const FACTS: Fact[] = [
  { minMinutes: 20, text: (m, u) => `You could have walked ${walked(m, u)}.` },
  { minMinutes: 5, text: (m) => `You could have read ${whole(m * 0.8)} pages of a book.` },
  { minMinutes: 30, text: (m) => `You could have run ${whole(m / 30)} ${plural(m / 30, '5K', '5Ks')}.` },
  { minMinutes: 45, text: (m) => `You could have done ${whole(m / 45)} full ${plural(m / 45, 'workout', 'workouts')}.` },
  { minMinutes: 90, text: (m) => `That's ${whole(m / 90)} full ${plural(m / 90, 'sleep cycle', 'sleep cycles')}.` },
  { minMinutes: 120, text: (m) => `That's ${whole(m / 120)} feature-length ${plural(m / 120, 'movie', 'movies')}, in clips.` },
  { minMinutes: 10, text: (m) => `That's ${Math.round((m / (16 * 60)) * 100)}% of your waking hours today.` },
  {
    minMinutes: 1,
    text: (m) => {
      const hoursPerYear = (m * 365) / 60;
      return `At this pace: ${whole(hoursPerYear)} hours a year. That's ${whole(hoursPerYear / 24)} full days.`;
    },
  },
];

/** All facts that make sense for this many minutes watched. */
export function factsFor(minutes: number, units: Units = 'metric'): string[] {
  return FACTS.filter((f) => minutes >= f.minMinutes).map((f) => f.text(minutes, units));
}

/** Passive-aggressive messages, each unlocked at a multiple of the daily limit. */
const NAGS: { minRatio: number; text: (minutes: number) => string }[] = [
  { minRatio: 1.5, text: () => `Time's up, if you couldn't tell.` },
  { minRatio: 1.5, text: () => `Sure, just one more video.` },
  { minRatio: 1.5, text: () => `You've really earned a break from your break.` },
  { minRatio: 1.5, text: () => `The video will still be there tomorrow. Sadly, so will this habit.` },
  { minRatio: 1.5, text: () => `Still here? Bold.` },
  { minRatio: 2, text: () => `Am I in your way?` },
  { minRatio: 2, text: () => `Go ahead. Hit Dismiss. Like always.` },
  { minRatio: 2, text: () => `Don't worry, this next video will completely change your life.` },
  { minRatio: 2, text: (m) => `Wow... ${whole(m)} minutes is a lot of time.` },
  { minRatio: 2, text: () => `I'm not mad. I'm just counting.` },
  { minRatio: 3, text: () => `At this point I'm basically your roommate.` },
  { minRatio: 3, text: () => `Remember having a limit? Cute.` },
];

export function nagsFor(minutes: number, ratio: number): string[] {
  return NAGS.filter((n) => ratio >= n.minRatio).map((n) => n.text(minutes));
}

/**
 * The line under the timer for a given time slot. Once any nags are unlocked they take every other
 * slot, so they don't get lost among the facts.
 */
export function messageFor(minutes: number, ratio: number, units: Units, slot: number): string {
  const facts = factsFor(minutes, units);
  const nags = nagsFor(minutes, ratio);
  const pool = nags.length > 0 && (slot % 2 === 0 || facts.length === 0) ? nags : facts;
  if (pool.length === 0) return '';
  return pool[Math.floor(slot / (nags.length > 0 ? 2 : 1)) % pool.length];
}

/** From this multiple of the limit, the Dismiss button starts talking back. */
const GUILT_AT = 1.5;
const GUILT_LABELS = [
  'I have no self-control',
  'Ignore my own rules',
  'Just 5 more minutes (lie)',
  'I choose chaos',
  'Ruining my schedule is fine',
  'Future me can deal with it',
];

export function dismissLabel(ratio: number, seed: number): string {
  return ratio >= GUILT_AT ? GUILT_LABELS[seed % GUILT_LABELS.length] : 'Dismiss';
}

/** Escalating Shorts line for the overlay, based on how far past the limit you are. */
export function shortsLine(count: number, limit: number, shortsMs: number): string {
  const min = Math.round(shortsMs / 60_000);
  const ratio = limit > 0 ? count / limit : Infinity;
  if (ratio >= 5) return `The algorithm probably knows you better than your friends do by now.`;
  if (ratio >= 2.5) return `${count} videos scrolled past today. Could you name three of them?`;
  if (min >= 1) return `That's ${min} ${min === 1 ? 'minute' : 'minutes'} of short clips. You said ${limit}.`;
  return `You said ${limit}.`;
}
