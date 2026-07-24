# Creator OS Branding Assets

This folder contains default branding assets for app packaging (PWA/mobile/desktop).

## Files

- `icon.svg` - Primary square icon source
- `icon-maskable.svg` - Safe-area icon source for maskable usage
- `apple-touch-icon.svg` - Apple home screen icon source
- `manifest-assets.json` - Recommended icon mapping for PWA manifest

## Required export sizes

Export PNG files from the SVG sources with these exact names:

- `icon-192.png` (192x192)
- `icon-512.png` (512x512)
- `icon-maskable-512.png` (512x512)
- `apple-touch-icon.png` (180x180)

Keep transparent backgrounds only where intentionally needed. For app icons,
full-bleed square backgrounds are recommended.

## Notes

- These are starter branding files and are safe to replace with your final design.
- Keep the same filenames so manifest/config references do not break.
