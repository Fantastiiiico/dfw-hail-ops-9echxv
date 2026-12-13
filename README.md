# DFW hail ops

Phone map for Varro Restoration: hail areas, canvassing, a roof ballpark, and service agreements. The site is static. Leads and keys stay on the phone.

## Google Solar API key

Measure ballparks a roof with the Google Solar API. The page loads `solar-config.js` from the site root before the app. That file sets `window.VARRO_SOLAR_KEY`. It is not included in this change, so the key stays out of the pull request. A key saved in Settings (`localStorage` key `varro_solar_api_key`) overrides it on that phone. With neither key, Measure says: **Add a Google Solar key in Settings to ballpark real roofs.** Preview sample roof still opens a full sample report with no key.

Building Insights calls stop at 300 per Chicago calendar day. A Data Layers request stops at 50 per day. The GeoTIFF files from that request are part of the same pull and are not counted again. At the cap, Measure says **Daily roof-measure limit reached, resets tomorrow** and does not call Google. The count stays on the phone.

In Google Cloud, lock the key down before you paste it into a phone:

- Application restriction: HTTP referrers.
- Allowed referrer: `https://fantastiiiico.github.io/*` (this repo’s GitHub Pages domain). Add a localhost referrer only on a machine you use for testing.
- API restriction: Solar API only.
- Set a daily quota so a shared phone cannot run the bill up.
