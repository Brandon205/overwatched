import { DEFAULT_SETTINGS, getSettings, saveSettings, type Settings } from '../shared/storage.ts';
import { formatHour } from '../shared/time.ts';

const form = document.getElementById('form') as HTMLFormElement;
const saved = document.getElementById('saved')!;
const field = (name: keyof Settings) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;

const resetSelect = field('resetHour') as HTMLSelectElement;
for (let h = 0; h < 24; h++) resetSelect.add(new Option(formatHour(h), String(h)));

function fill(s: Settings) {
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const el = field(key);
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(s[key]);
    else el.value = String(s[key]);
  }
}

function read(): Partial<Settings> {
  const num = (k: keyof Settings, min: number, fallback: number) => {
    const raw = field(k).value;
    const n = raw === '' ? NaN : Number(raw); // Number('') is 0, which would turn a cleared box into a 0 limit
    return Number.isFinite(n) && n >= min ? n : fallback;
  };
  const orangeAt = num('orangeAt', 1, DEFAULT_SETTINGS.orangeAt);
  return {
    dailyLimitMin: num('dailyLimitMin', 0, DEFAULT_SETTINGS.dailyLimitMin),
    shortsLimit: Math.floor(num('shortsLimit', 0, DEFAULT_SETTINGS.shortsLimit)),
    resetHour: Number(resetSelect.value),
    position: field('position').value as Settings['position'],
    orangeAt,
    redAt: Math.max(orangeAt, num('redAt', 1, DEFAULT_SETTINGS.redAt)),
    showFacts: (field('showFacts') as HTMLInputElement).checked,
    maxGrow: num('maxGrow', 1, DEFAULT_SETTINGS.maxGrow),
    units: field('units').value as Settings['units'],
    visibleOnly: (field('visibleOnly') as HTMLInputElement).checked,
  };
}

let savedTimer: number | undefined;
form.addEventListener('change', async () => {
  fill(await saveSettings(read()));
  saved.textContent = 'Saved';
  clearTimeout(savedTimer);
  savedTimer = window.setTimeout(() => (saved.textContent = ''), 1500);
});
form.addEventListener('submit', (e) => e.preventDefault());

document.getElementById('export')!.addEventListener('click', async () => {
  const data = await chrome.storage.local.get(['settings', 'days']);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `overwatched-${new Date().toISOString().slice(0, 10)}.json`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

document.getElementById('wipe')!.addEventListener('click', async () => {
  if (!confirm('Delete all watch history? Your settings are kept.')) return;
  await chrome.storage.local.remove(['days', 'shortIds']);
  saved.textContent = 'Watch history deleted';
});

getSettings().then(fill);
