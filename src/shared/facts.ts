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
  { minMinutes: 45, text: (m) => `You could have cooked ${whole(m / 45)} home-made ${plural(m / 45, 'dinner', 'dinners')}.` },
  { minMinutes: 10, text: (m) => `You could have meditated for 10 minutes, ${whole(m / 10)} ${plural(m / 10, 'time', 'times')} over.` },
  { minMinutes: 20, text: (m) => `You could have called ${whole(m / 20)} ${plural(m / 20, 'friend', 'friends')} for a proper catch-up.` },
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

/** Escalating Shorts line for the overlay, based on how far past the limit you are. */
export function shortsLine(count: number, limit: number, shortsMs: number): string {
  const min = Math.round(shortsMs / 60_000);
  const ratio = limit > 0 ? count / limit : Infinity;
  if (ratio >= 5) return `The algorithm probably knows you better than your friends do by now.`;
  if (ratio >= 2.5) return `${count} videos scrolled past today. Could you name three of them?`;
  if (min >= 1) return `That's ${min} ${min === 1 ? 'minute' : 'minutes'} of short clips. You said ${limit}.`;
  return `You said ${limit}.`;
}
