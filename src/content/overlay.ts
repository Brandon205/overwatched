// The on-page overlay. It's rendered in a closed Shadow DOM so YouTube's styles can't touch it.
// It stays hidden until a limit is passed.

import { growScale, pulseSeconds, type DayStats, type Settings } from '../shared/storage.ts';
import { dismissLabel, messageFor, shortsLine } from '../shared/facts.ts';
import { formatDuration } from '../shared/time.ts';

const FACT_ROTATE_MS = 60_000;
/** Clicking Dismiss only buys this much peace. */
const DISMISS_MS = 5 * 60_000;
const CARD_WIDTH = 320;
/** Space kept clear around grown cards, so the Dismiss button never ends up off screen. */
const MARGIN_X = 32;
const MARGIN_Y = 96;

const CSS = `
  :host { all: initial; }
  .stack {
    position: fixed; z-index: 2147483647; display: flex; flex-direction: column; gap: 8px;
    pointer-events: none;
    font: 14px/1.35 Roboto, "Segoe UI", system-ui, sans-serif; color: #fff;
  }
  /* Positions are "<top|middle|bottom>-<left|center|right>". The stack spans the full width or height
     on a centered axis, which is safe because it ignores clicks itself; only the cards take them. */
  .stack[class*="top-"]    { top: 72px; }
  .stack[class*="middle-"] { top: 0; bottom: 0; justify-content: center; }
  .stack[class*="bottom-"] { bottom: 16px; }
  .stack[class*="-left"]   { left: 16px; align-items: flex-start; }
  .stack[class*="-center"] { left: 0; right: 0; align-items: center; }
  .stack[class*="-right"]  { right: 16px; align-items: flex-end; }
  .stack.fullscreen[class*="top-"] { top: 16px; }

  .card {
    pointer-events: auto; padding: 10px 12px; border-radius: 10px;
    box-sizing: border-box; width: ${CARD_WIDTH}px;
    transition: zoom 0.6s ease;
    background: rgba(15, 15, 15, 0.88); border-left: 4px solid var(--c);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45); backdrop-filter: blur(6px);
  }
  .card[hidden] { display: none; }
  .s1 { --c: #facc15; }
  .s2 { --c: #fb923c; animation: blink 1.2s steps(1, end) infinite; }
  @keyframes blink {
    0%, 100% { border-left-color: var(--c); }
    50%      { border-left-color: transparent; }
  }
  .s2 .big { animation: blink-text 1.2s steps(1, end) infinite; }
  @keyframes blink-text {
    0%, 100% { opacity: 1; }
    50%      { opacity: 0.45; }
  }
  .s3 { --c: #ef4444; animation: pulse var(--pulse, 2.4s) ease-in-out infinite; }
  @keyframes pulse {
    0%, 100% { box-shadow: 0 4px 16px rgba(0,0,0,.45), 0 0 0 0 rgba(239,68,68,0); }
    50%      { box-shadow: 0 4px 16px rgba(0,0,0,.45), 0 0 0 6px rgba(239,68,68,.35); }
  }
  @media (prefers-reduced-motion: reduce) { .s2, .s2 .big, .s3 { animation: none; } }

  .big { font-size: 20px; font-weight: 700; color: var(--c); font-variant-numeric: tabular-nums; }
  .big small { font-size: 13px; font-weight: 500; color: #ddd; margin-left: 6px; }
  .sub { color: #bbb; font-size: 12px; margin-top: 2px; }
  .fact { min-height: 2.7em; box-sizing: content-box; margin-top: 6px; padding-top: 6px; border-top: 1px solid rgba(255,255,255,.12); color: #eee; }
  .fact:empty, .fullscreen .fact { display: none; }

  .dismiss {
    display: block; width: 100%; margin-top: 8px; padding: 6px 8px; border-radius: 6px; cursor: pointer;
    border: 1px solid rgba(255,255,255,.2); background: rgba(255,255,255,.06); color: #ddd;
    font: inherit; font-size: 12px;
  }
  .dismiss:hover { background: rgba(255,255,255,.16); color: #fff; }
`;

const HTML = `
  <div class="stack">
    <div class="card watch" hidden>
      <div class="big"><span class="time"></span><small>watched today</small></div>
      <div class="sub"></div>
      <div class="fact"></div>
      <button class="dismiss" type="button" title="Hide for 5 minutes">Dismiss</button>
    </div>
    <div class="card shorts" hidden>
      <div class="big"><span class="count"></span><small>today</small></div>
      <div class="sub"></div>
      <button class="dismiss" type="button" title="Hide for 5 minutes">Dismiss</button>
    </div>
  </div>
`;

export interface OverlayState {
  day: DayStats;
  settings: Settings;
  onWatchPage: boolean;
  onShortsPage: boolean;
}

export class Overlay {
  private host = document.createElement('div');
  private root = this.host.attachShadow({ mode: 'closed' });
  private stack: HTMLElement;
  private watchCard: HTMLElement;
  private shortsCard: HTMLElement;
  /** After the user clicks Dismiss, the overlay stays hidden until this time. */
  private dismissedUntil = 0;
  private factSeed = Math.floor(Math.random() * 1000);
  /** Advances on each dismissal, so the button says something new next time. */
  private dismissSeed = Math.floor(Math.random() * 1000);

  /** `onDismiss` runs when the user clicks Dismiss. */
  constructor(onDismiss?: () => void) {
    this.host.id = 'overwatched-overlay';
    this.root.innerHTML = `<style>${CSS}</style>${HTML}`;
    this.stack = this.root.querySelector('.stack')!;
    this.watchCard = this.root.querySelector('.watch')!;
    this.shortsCard = this.root.querySelector('.shorts')!;
    for (const btn of this.root.querySelectorAll('.dismiss')) {
      btn.addEventListener('click', () => {
        this.dismissedUntil = Date.now() + DISMISS_MS;
        this.dismissSeed++;
        this.hide();
        onDismiss?.();
      });
    }
    // YouTube fullscreens the player element, which hides everything outside it, so move in and out with it.
    document.addEventListener('fullscreenchange', () => this.mount());
    this.mount();
  }

  private mount() {
    const parent = document.fullscreenElement ?? document.body;
    if (this.host.parentNode !== parent) parent.appendChild(this.host);
    this.stack.classList.toggle('fullscreen', !!document.fullscreenElement);
  }

  update({ day, settings, onWatchPage, onShortsPage }: OverlayState) {
    this.mount();
    this.stack.className = `stack ${settings.position}${document.fullscreenElement ? ' fullscreen' : ''}`;
    const dismissed = Date.now() < this.dismissedUntil;

    // Watch-time card: only after the daily limit is passed.
    const limitMs = settings.dailyLimitMin * 60_000;
    const overTime = day.watchMs > limitMs;
    this.watchCard.hidden = dismissed || !onWatchPage || !overTime;
    if (!this.watchCard.hidden) {
      const ratio = limitMs > 0 ? day.watchMs / limitMs : Infinity;
      this.text(this.watchCard, '.time', formatDuration(day.watchMs));
      this.text(
        this.watchCard,
        '.sub',
        `${formatDuration(day.watchMs - limitMs)} over your ${formatDuration(limitMs)} limit`,
      );
      const slot = Math.floor(Date.now() / FACT_ROTATE_MS) + this.factSeed;
      const message = settings.showFacts ? messageFor(day.watchMs / 60_000, ratio, settings.units, slot) : '';
      this.text(this.watchCard, '.fact', message);
      this.setStage(this.watchCard, ratio, settings);
    }

    // Shorts card: only on Shorts pages, after the Shorts limit is passed.
    const overShorts = day.shortsCount > settings.shortsLimit;
    this.shortsCard.hidden = dismissed || !onShortsPage || !overShorts;
    if (!this.shortsCard.hidden) {
      const ratio = settings.shortsLimit > 0 ? day.shortsCount / settings.shortsLimit : Infinity;
      this.text(this.shortsCard, '.count', `Short #${day.shortsCount}`);
      this.text(this.shortsCard, '.sub', shortsLine(day.shortsCount, settings.shortsLimit, day.shortsMs));
      this.setStage(this.shortsCard, ratio, settings);
    }
  }

  hide() {
    this.watchCard.hidden = this.shortsCard.hidden = true;
  }

  destroy() {
    this.host.remove();
  }

  private setStage(card: HTMLElement, ratio: number, s: Settings) {
    this.text(card, '.dismiss', dismissLabel(ratio, this.dismissSeed + (card === this.shortsCard ? 1 : 0)));
    card.style.setProperty('--pulse', `${pulseSeconds(ratio, s.redAt)}s`);

    // Grow with how far past the limit you are, but always fit on screen (both cards, if both show).
    const cardHeight = card.getBoundingClientRect().height / (Number(card.style.zoom) || 1) || 180;
    const cards = [this.watchCard, this.shortsCard].filter((c) => !c.hidden).length || 1;
    const maxScale = Math.min(
      Math.min((innerWidth * s.maxSizePct) / 100, innerWidth - MARGIN_X) / CARD_WIDTH,
      (innerHeight - MARGIN_Y) / (cards * cardHeight),
    );
    const zoom = growScale(ratio, maxScale).toFixed(2);
    if (card.style.zoom !== zoom) card.style.zoom = zoom;

    const stage = ratio >= s.redAt ? 's3' : ratio >= s.orangeAt ? 's2' : 's1';
    if (!card.classList.contains(stage)) {
      card.classList.remove('s1', 's2', 's3');
      card.classList.add(stage);
    }
  }

  private text(card: HTMLElement, selector: string, value: string) {
    const el = card.querySelector(selector)!;
    if (el.textContent !== value) el.textContent = value;
  }
}
