import { Overlay } from '../content/overlay.ts';
import { DEFAULT_SETTINGS, EMPTY_DAY, getSettings, saveSettings, type Settings } from '../shared/storage.ts';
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
    maxSizePct: Math.min(100, num('maxSizePct', 15, DEFAULT_SETTINGS.maxSizePct)),
    audioCrackle: (field('audioCrackle') as HTMLInputElement).checked,
    units: field('units').value as Settings['units'],
    visibleOnly: (field('visibleOnly') as HTMLInputElement).checked,
  };
}

let savedTimer: number | undefined;
form.addEventListener('change', async () => {
  fill(await saveSettings(read()));
  renderPreview();
  saved.textContent = 'Saved';
  clearTimeout(savedTimer);
  savedTimer = window.setTimeout(() => (saved.textContent = ''), 1500);
});
form.addEventListener('submit', (e) => e.preventDefault());

// Preview: the real overlay, fed made-up watch time, so it looks exactly like it does on YouTube.
const previewButton = document.getElementById('preview') as HTMLButtonElement;
const previewRow = document.getElementById('preview-row')!;
const previewRatio = document.getElementById('preview-ratio') as HTMLInputElement;
let preview: Overlay | null = null;

function togglePreview() {
  if (preview) {
    preview.destroy();
    preview = null;
  } else {
    preview = new Overlay(togglePreview);
  }
  previewRow.hidden = !preview;
  previewButton.textContent = preview ? 'Stop preview' : 'Preview';
  previewButton.setAttribute('aria-pressed', String(!!preview));
  renderPreview();
}

async function renderPreview() {
  const ratio = Number(previewRatio.value);
  document.getElementById('preview-label')!.textContent = `${ratio}× your limit`;
  const settings = await getSettings();
  // With a limit of 0 there's nothing to multiply, so pretend to be going past 30 minutes.
  const watchMs = (settings.dailyLimitMin || 30) * 60_000 * ratio;
  preview?.update({ day: { ...EMPTY_DAY, watchMs }, settings, onWatchPage: true, onShortsPage: false });
}

previewButton.addEventListener('click', togglePreview);
previewRatio.addEventListener('input', renderPreview);
previewRatio.addEventListener('change', (e) => e.stopPropagation()); // not a setting, so don't trigger a save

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
