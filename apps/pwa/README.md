# PWA Wrapper (Isolated)

This folder contains PWA-specific assets/config so the main website code can stay unchanged.

## Purpose

- Keep PWA work isolated from the current web app behavior.
- Prepare installable app settings before integrating into build/deploy.

## Files

- `manifest.webmanifest.template.json` - manifest draft for install metadata/icons
- `sw.template.js` - service worker strategy draft (not active)
- `setup-notes.md` - integration steps when you decide to enable PWA

## Current state

Nothing in this folder is wired into the current runtime yet.
Website behavior remains unchanged.
