const SHORTS_PATH = /^\/shorts\/([\w-]+)/;

/** The ID of the Short on screen, or null when not on a Shorts page. */
export function currentShortId(): string | null {
  return SHORTS_PATH.exec(location.pathname)?.[1] ?? null;
}
