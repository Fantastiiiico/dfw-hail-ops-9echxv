# DFW hail ops

Phone map for Varro Restoration: hail areas, canvassing, a roof ballpark, and service agreements. The site is static. Leads and keys stay on the phone.

## Google Solar API key

Measure ballparks a roof with the Google Solar API. The key is saved only in this device’s `localStorage` under `varro_solar_api_key`. It is not written into the site files and it is not committed.

Until a key is saved, Measure says: **Add a Google Solar key in Settings to ballpark real roofs.** Preview sample roof still opens a full sample report with no key.

In Google Cloud, lock the key down before you paste it into a phone:

- Application restriction: HTTP referrers.
- Allowed referrer: `https://fantastiiiico.github.io/*` (this repo’s GitHub Pages domain). Add a localhost referrer only on a machine you use for testing.
- API restriction: Solar API only.
- Set a daily quota so a shared phone cannot run the bill up.
