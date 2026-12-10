import { EMPTY_DAY, getDays, getSettings, type DayStats, type Settings } from '../shared/storage.ts';
import { dayKey, formatDuration, formatHour, recentDayKeys } from '../shared/time.ts';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** With a limit of 0, any watching at all is over it. */
function ratioOf(ms: number, limitMs: number): number {
  if (limitMs > 0) return ms / limitMs;
  return ms > 0 ? Infinity : 0;
}

function stageColor(ratio: number, s: Settings): string {
  if (ratio <= 1) return 'var(--ok)';
  if (ratio < s.orangeAt) return 'var(--s1)';
  if (ratio < s.redAt) return 'var(--s2)';
  return 'var(--s3)';
}

function renderToday(day: DayStats, s: Settings) {
  const limitMs = s.dailyLimitMin * 60_000;
  const ratio = ratioOf(day.watchMs, limitMs);
  const color = stageColor(ratio, s);

  $('today-time').textContent = formatDuration(day.watchMs);
  $('today-time').style.color = color;
  const fill = $('today-fill');
  fill.style.width = `${Math.min(ratio, 1) * 100}%`;
  fill.style.background = color;

  $('today-hint').textContent =
    day.watchMs > limitMs
      ? `${formatDuration(day.watchMs - limitMs)} over your ${formatDuration(limitMs)} limit`
      : `${formatDuration(limitMs - day.watchMs)} left before the overlay shows up`;

  $('shorts-count').textContent = String(day.shortsCount);
  $('shorts-hint').textContent =
    day.shortsCount > s.shortsLimit
      ? `${day.shortsCount - s.shortsLimit} over your limit of ${s.shortsLimit}`
      : `Limit: ${s.shortsLimit}`;
}

function renderChart(days: Record<string, DayStats>, s: Settings) {
  const svg = $<SVGSVGElement>('chart');
  svg.replaceChildren();
  const keys = recentDayKeys(new Date(), s.resetHour, 7);
  const values = keys.map((k) => (days[k] ?? EMPTY_DAY).watchMs);
  const limitMs = s.dailyLimitMin * 60_000;
  const max = Math.max(limitMs * 1.25, ...values, 1);

  const W = 280, H = 110, top = 14, bottom = 18, gap = 8;
  const plotH = H - top - bottom;
  const barW = (W - gap * (keys.length - 1)) / keys.length;
  const y = (ms: number) => top + plotH - (ms / max) * plotH;

  const el = (tag: string, attrs: Record<string, string | number>, text?: string) => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text) node.textContent = text;
    svg.appendChild(node);
    return node;
  };

  keys.forEach((key, i) => {
    const ms = values[i];
    const x = i * (barW + gap);
    const h = Math.max((ms / max) * plotH, ms > 0 ? 2 : 0);
    const ratio = ratioOf(ms, limitMs);
    const bar = el('rect', { x, y: top + plotH - h, width: barW, height: h, rx: 3, fill: stageColor(ratio, s) });
    const tip = document.createElementNS(SVG_NS, 'title');
    tip.textContent = `${key}: ${formatDuration(ms)}`;
    bar.appendChild(tip);

    const weekday = new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' });
    el('text', { x: x + barW / 2, y: H - 4, 'text-anchor': 'middle', class: 'axis' }, weekday);
    if (ms > 0) el('text', { x: x + barW / 2, y: top + plotH - h - 3, 'text-anchor': 'middle', class: 'val' }, formatDuration(ms));
  });

  el('line', { x1: 0, x2: W, y1: y(limitMs), y2: y(limitMs), class: 'limit' });
}

async function render() {
  const [settings, days] = await Promise.all([getSettings(), getDays()]);
  const today = days[dayKey(new Date(), settings.resetHour)] ?? EMPTY_DAY;
  renderToday({ ...EMPTY_DAY, ...today }, settings);
  renderChart(days, settings);
  $('reset-note').textContent = `Your day resets at ${formatHour(settings.resetHour)}. Stored only on this device.`;
}

$('open-options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

chrome.storage.onChanged.addListener(render);
render();
