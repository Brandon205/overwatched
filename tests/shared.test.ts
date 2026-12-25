import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, formatDuration, recentDayKeys } from '../src/shared/time.ts';
import { factsFor, shortsLine, nagsFor, messageFor, dismissLabel } from '../src/shared/facts.ts';
import { growScale, pulseSeconds, crackleLevel, migrateSettings } from '../src/shared/storage.ts';

test('dayKey: before the reset hour counts as the previous day', () => {
  assert.equal(dayKey(new Date(2026, 11, 3, 3, 59), 4), '2026-12-02');
  assert.equal(dayKey(new Date(2026, 11, 3, 4, 0), 4), '2026-12-03');
  assert.equal(dayKey(new Date(2026, 11, 3, 0, 30), 0), '2026-12-03');
});

test('dayKey: crosses month and year boundaries', () => {
  assert.equal(dayKey(new Date(2027, 0, 1, 2, 0), 4), '2026-12-31');
});

test('recentDayKeys returns oldest first, ending today', () => {
  const keys = recentDayKeys(new Date(2026, 11, 3, 12), 4, 3);
  assert.deepEqual(keys, ['2026-12-01', '2026-12-02', '2026-12-03']);
});

test('formatDuration', () => {
  assert.equal(formatDuration(20_000), '20s');
  assert.equal(formatDuration(5 * 60_000), '5m');
  assert.equal(formatDuration(72 * 60_000), '1h 12m');
  assert.equal(formatDuration(120 * 60_000), '2h');
});

test('factsFor only includes facts whose numbers make sense', () => {
  assert.equal(factsFor(3).length, 1); // only the yearly projection
  const many = factsFor(180);
  assert.ok(many.length >= 8);
  assert.ok(many.some((f) => f.includes('15.0 km')));
  assert.ok(factsFor(180, 'imperial').some((f) => f.includes('9.0 miles')));
  assert.ok(factsFor(180, 'imperial').every((f) => !f.includes(' km')));
  assert.ok(many.every((f) => !f.includes('NaN') && !f.includes(' 0 ')));
});

test('growScale: from 1x at the limit to full size at 3x', () => {
  assert.equal(growScale(1, 5), 1);
  assert.equal(growScale(2, 5), 3);
  assert.equal(growScale(3, 5), 5);
  assert.equal(growScale(Infinity, 5), 5);
  assert.equal(growScale(3, 0.5), 1);
});

test('nags unlock at their multiple of the limit and alternate with facts', () => {
  assert.equal(nagsFor(40, 1.4).length, 0);
  assert.ok(nagsFor(45, 1.5).every((n) => !n.includes('in your way')));
  assert.ok(nagsFor(95, 2).includes('Wow... 95 minutes is a lot of time.'));
  const nags = nagsFor(95, 2);
  const shown = Array.from({ length: 100 }, (_, slot) => messageFor(95, 2, 'imperial', slot));
  assert.equal(shown.filter((m) => nags.includes(m)).length, 50);
  assert.ok(nags.every((n) => shown.includes(n)));
  assert.ok(factsFor(95, 'imperial').every((f) => shown.includes(f)));
});

test('dismissLabel talks back from 1.5x', () => {
  assert.equal(dismissLabel(1.49, 3), 'Dismiss');
  assert.equal(dismissLabel(1.5, 0), 'I have no self-control');
});

test('pulse speeds up and crackle worsens the longer you are in the red', () => {
  assert.equal(pulseSeconds(2, 2), 2.4);
  assert.equal(pulseSeconds(3, 2), 1.8);
  assert.equal(pulseSeconds(10, 2), 1);
  assert.equal(crackleLevel(5, { audioCrackle: false, redAt: 2 }), 0);
  assert.equal(crackleLevel(1.9, { audioCrackle: true, redAt: 2 }), 0);
  assert.equal(crackleLevel(2, { audioCrackle: true, redAt: 2 }), 0.25);
  assert.equal(crackleLevel(Infinity, { audioCrackle: true, redAt: 2 }), 1);
});

test('migrateSettings moves old defaults only, once', () => {
  const old = { orangeAt: 1.5, redAt: 2, shortsLimit: 20, position: 'top-right' as const };
  assert.deepEqual(migrateSettings(old, '0.3.0'), { orangeAt: 1.25, redAt: 2, shortsLimit: 15, position: 'top-center' });
  assert.deepEqual(migrateSettings({ shortsLimit: 50 }, '0.3.0'), { shortsLimit: 50 });
  assert.deepEqual(migrateSettings(old, '0.4.0'), old);
});

test('shortsLine escalates with the ratio over the limit', () => {
  assert.match(shortsLine(21, 20, 10 * 60_000), /10 minutes/);
  assert.match(shortsLine(50, 20, 0), /50 videos scrolled past/);
  assert.match(shortsLine(100, 20, 0), /algorithm/);
});
