# Overwatched – Watch Time Tracker for YouTube

A Chrome extension that doesn't block YouTube. It makes your watch time visible instead. Once you pass the daily limit you set, a timer appears over YouTube (fullscreen too) showing how long you've watched today. It grows and changes color the further past the limit you go, and the Dismiss button starts talking back. Outside fullscreen it also rotates "you could have…" facts and passive-aggressive messages. Optionally, the audio starts to crackle once you're in the red. A separate counter appears once you scroll past your daily Shorts limit.

## Privacy
- Permissions: `storage`, plus a content script on `www.youtube.com`.
- All data is kept in `chrome.storage.local`: your settings, daily totals (last 60 days) and the Shorts IDs from the last day you watched any, used only to avoid counting a Short twice.
- Regular videos are never recorded. The extension makes no network requests and has no analytics.

YouTube doesn't expose its "Time watched" stat to extensions, so Overwatched measures playback itself. It only counts YouTube watched in this Chrome profile.

See [PRIVACY.md](PRIVACY.md) for the full policy.

## Develop
```sh
npm install
npm run build      # typecheck + build into dist/
npm test           # unit tests for time/fact helpers
npm run package    # test + build + zip for the Chrome Web Store
npm run icons      # regenerate public/icons/*.png
```
Load it in Chrome: `chrome://extensions` → enable Developer mode → **Load unpacked** → choose `dist/`.
After rebuilding, click the reload icon on the extension card and refresh any YouTube tabs.

## How counting works
- A content script checks once a second for a real playing `<video>`. It skips hover previews and only counts on `/watch`, `/shorts`, `/live` or in the miniplayer.
- The background service worker is the only writer to storage. It credits wall-clock time, capped so that two tabs playing at once still count as one.
- The day rolls over at a configurable hour (default 4 AM).
