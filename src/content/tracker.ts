// Decides whether the user is actually watching something right now.

/** Hover previews on the home page and in search autoplay muted. They aren't "watching". */
const PREVIEW_SELECTOR = '#inline-preview-player, ytd-video-preview, #video-preview';

/** Pages where a playing video means the user chose to watch it. */
const WATCH_PATH = /^\/(watch|shorts|live)\b/;

export function isWatchPage(): boolean {
  return WATCH_PATH.test(location.pathname);
}

/** The video currently playing for real, if any. */
export function findPlayingVideo(): HTMLVideoElement | null {
  for (const video of document.querySelectorAll('video')) {
    if (video.paused || video.ended || video.readyState <= 2) continue;
    if (video.closest(PREVIEW_SELECTOR)) continue;
    // Off watch pages, only the miniplayer counts (e.g. browsing while a video keeps playing).
    if (!isWatchPage() && !video.closest('ytd-miniplayer')) continue;
    return video;
  }
  return null;
}
