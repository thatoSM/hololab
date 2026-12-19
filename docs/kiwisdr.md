# KiwiSDR panel

The KIWISDR button (top bar) lists public KiwiSDR receivers near South Africa and links to live directories.

- Online only. The panel says so and notes when the browser is offline. It is not part of the offline cache.
- No scraping, no API calls, no embeds. HoloLab never contacts a receiver or directory; links open in the user's own tab. I could not read kiwisdr.com's terms from the build environment (host blocked), so the panel stays on the safe side of any terms.
- The receiver list in `src/kiwi/receivers.ts` is a hand-made snapshot from third-party map sites and is not verified live. Update it by hand and bump `checked`.
