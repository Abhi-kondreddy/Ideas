# PWA Enablement Notes (Zero-Impact Path)

Use these steps only when you explicitly want to activate PWA behavior.

1. Add/confirm final branding PNGs in `public/branding`:
   - `icon-192.png`
   - `icon-512.png`
   - `icon-maskable-512.png`
   - `apple-touch-icon.png`

2. Wire the template manifest into build config.

3. Register service worker in app bootstrap.

4. Verify:
   - Install prompt appears on supported browsers.
   - `/.netlify/functions/*` stays uncached.
   - Auth/sync continue working live.

5. Test matrix:
   - Desktop Chrome install/uninstall/update
   - Android install/open from home screen
   - Safari iOS add-to-home-screen behavior
