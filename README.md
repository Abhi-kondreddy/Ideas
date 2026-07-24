# Creator OS — Career Studio

Creator OS is a full-stack creator planning app for content, trips, calendar,
reflection journaling, and analytics.

Built for a modern workflow where planning, execution, and review live in one place.

## Tech Stack
- **Frontend:** Vite, React 18, TypeScript, Tailwind CSS, Framer Motion
- **State:** Zustand + persist middleware
- **Backend:** Netlify Functions
- **Database:** PostgreSQL (Neon) with per-user JSON state
- **Maps:** Leaflet + React-Leaflet + OSRM route API
- **Charts/UI:** Recharts + lucide-react
- **Testing:** Vitest + JSDOM

## Core Product Areas
- **Dashboard:** daily check-in, weekly check-in, reminders banner, progress cards
- **Content Pipeline:** stage-based workflow with advanced Studio tooling
- **Trips:** destination planning, route maps, budget, itinerary, planned videos
- **Calendar:** month/day scheduling with event management
- **Reflect:** journal-style entries, history view, and print-friendly layouts
- **Analytics & Goals:** performance charts and target tracking
- **Settings:** account controls, theme, and configurable stage fields

## Major Features Implemented

### Dashboard and Check-ins
- Daily check-in with completion tracking
- Weekly check-in with editable items in Settings
- Top reminders flow:
  - Reminders button in top bar
  - "Today" reminder strip shown only when reminders are due
  - Click to mark reminders complete

### Theme Experience
- Random theme selection support
- "Surprise me" button in Settings
- Theme load behavior tuned to apply correctly after state restore

### Content Pipeline + AI Assist
- Local AI Assist for content items (no premium API required)
- Generates hooks, title/caption direction, hashtags, CTAs, and 3 idea angles
- Content Details modal includes:
  - Basics
  - Current Stage fields
  - Stage History (all past stage data)
  - Studio section
- Stage-specific custom fields configurable in Settings

### Studio Toolkit
- Shot planner
- Script blocks
- Thumbnail lab
- Hashtag and SEO pack
- Publishing checklist
- Asset links and attachments
- Collaboration fields
- Repurpose planner
- Version history
- Completeness score (modal + content cards)
- Performance Feedback UI removed

### Trip Planning and Maps
- Route map in trip planning
- Route mode toggle:
  - Direct line
  - Road route (OSRM with distance/time estimate)
- Improved route visuals (solid line + glow)
- Destination controls:
  - Drag reorder
  - Shuffle
  - Up/down move buttons
- Always-visible destination section with empty state message
- Full-screen destination planner modal with draft/edit/save flow
- Destination intel modal with importance, facts, and nearby spots
- Real location search in itinerary editor

### Trips: Budget, Strip, Planned Videos
- Planned budget calculation corrected
- Trip dashboard strip with key metrics
- Planned Videos tab added in Trip Details:
  - Positioned after Budget
  - Platform and format nested filtering
  - Quick add + open content detail modal directly

### Print/PDF Improvements
- Smaller, cleaner print headers for Trip and Reflect exports
- Car icon aligned inline with trip title
- Trip map included in print export
- Trip metrics strip included in PDF
- Nearby spots included in destination intel print output
- Reflect diary has dedicated print layout

### Calendar UX
- Month view:
  - Single click opens New Event
  - Double click goes to Day view for that date
- Unused DayPanel code removed

### Templates Removal
- Templates tab removed from app
- Template data/actions removed from store and UI
- Migration strips legacy template state safely
- Old page references redirected safely

### Reliability Improvements
- Cloud sync defaults and migrations hardened
- Local dev cloud bypass for easier frontend testing
- External API calls wrapped with timeouts (AbortController)
- Nearby place fetch has layered fallback behavior

## Data and Persistence
- App data is managed as typed `AppState`
- Persisted locally with Zustand
- Synced to PostgreSQL as per-user JSON blob in production
- Includes new entities:
  - Weekly check-ins
  - Reminders
  - Reflections (draft + saved entries)
  - Destination nearby spots
  - Expanded content studio fields

See `schema.sql` and `LAUNCH.md` for backend and deployment setup.

## Local Development

Install:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

Build + preview:

```bash
npm run build
npm run preview
```

## Test Commands

```bash
npm run typecheck
npm run test
npm run test:watch
```

## Deployment
- Netlify config: `netlify.toml`
- Functions dir: `netlify/functions`
- Full launch/deploy checklist: `LAUNCH.md`

CLI deploy:

```bash
npx netlify deploy --prod --dir=dist
```

Make sure Netlify auth is configured (`netlify login` or `NETLIFY_AUTH_TOKEN`).
