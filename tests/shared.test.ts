import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, formatDuration, recentDayKeys } from '../src/shared/time.ts';
import { factsFor, shortsLine } from '../src/shared/facts.ts';
import { growScale } from '../src/shared/storage.ts';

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
  assert.ok(many.length >= 10);
  assert.ok(many.some((f) => f.includes('15.0 km')));
  assert.ok(factsFor(180, 'imperial').some((f) => f.includes('9.0 miles')));
  assert.ok(factsFor(180, 'imperial').every((f) => !f.includes(' km')));
  assert.ok(many.every((f) => !f.includes('NaN') && !f.includes(' 0 ')));
});

test('growScale: grows 50% per extra limit, capped', () => {
  assert.equal(growScale(1, 2.5), 1);
  assert.equal(growScale(2, 2.5), 1.5);
  assert.equal(growScale(3, 2.5), 2);
  assert.equal(growScale(21, 2.5), 2.5);
  assert.equal(growScale(21, 1), 1);
  assert.equal(growScale(Infinity, 2.5), 2.5);
});

test('shortsLine escalates with the ratio over the limit', () => {
  assert.match(shortsLine(21, 20, 10 * 60_000), /10 minutes/);
  assert.match(shortsLine(50, 20, 0), /50 videos scrolled past/);
  assert.match(shortsLine(100, 20, 0), /algorithm/);
});
