# Creator OS — Complete Feature Reference

A detailed, self-contained guide to everything in the app: what each feature does,
how to use it, what data it stores, how it behaves at the edges, and how to
troubleshoot it. If you hit an issue, this document is the first place to look.

> Scope: this reflects the current build (React + Vite + TypeScript SPA, Zustand
> state, Netlify Functions + Postgres backend, installable PWA). Terms like
> "content item", "pillar", "platform", and "trip" are defined in
> [Concepts](#core-concepts).

---

## Table of contents

1. [Core concepts](#core-concepts)
2. [Accounts, sign-in & sessions](#accounts-sign-in--sessions)
3. [Data, storage & cloud sync](#data-storage--cloud-sync)
4. [Install as an app (PWA)](#install-as-an-app-pwa)
5. [Global UI: navigation, command palette, themes](#global-ui)
6. [Dashboard](#dashboard)
7. [Content Pipeline](#content-pipeline)
8. [Content Details modal (Studio + Production)](#content-details-modal)
8b. [Series view](#series-view)
9. [AI Assist (offline)](#ai-assist-offline)
10. [Calendar](#calendar)
11. [Posts](#posts)
12. [Analytics](#analytics)
13. [Monetization](#monetization)
14. [Collaborations](#collaborations)
15. [Goals](#goals)
16. [Reflect (journal)](#reflect-journal)
17. [Trips](#trips)
17b. [Production Studio](#production-studio)
17c. [Idea Corner](#idea-corner)
18. [Integrations (YouTube & Instagram)](#integrations)
19. [Settings](#settings)
20. [Printing & PDF exports](#printing--pdf-exports)
21. [Backup & restore](#backup--restore)
22. [Troubleshooting](#troubleshooting)
23. [Keyboard shortcuts](#keyboard-shortcuts)

---

## Core concepts

- **Pillar** — a content theme (e.g. Bodybuilding, Lifestyle, Travel). Each pillar
  has a name, color, icon, and a weekly target (how many posts you aim to publish
  for it per week). Pillars are used everywhere for grouping and color-coding.
- **Platform** — where you publish (YouTube, Instagram, TikTok, …). Each platform
  has one or more **formats** (e.g. YouTube → Long-form, Short, Live).
- **Content item** — a single planned video/post moving through your pipeline,
  identified as `CON-<number>`.
- **Post** — something already published, with KPIs (views, likes, etc.).
- **Trip** — a travel plan (`TRIP-<number>`) with destinations, itinerary, budget,
  bookings, packing, and linked "planned videos".
- **Collaboration** — a brand deal (`COL-<number>`) with deliverables and payments.
- **Production** — a full film/music-video/web-series project (`PRD-<number>`) with
  cast & crew, budget, payments, locations, script, shot list, and shoot days.
- **Idea** — a venture/concept (`IDEA-<number>`) in Idea Corner with pitch, market,
  SWOT, budget, risks, and a validation checklist; can convert into a Production
  or Content item.
- **Base currency** — the currency your money totals are shown in (derived from
  your first income/collab entry; see [Monetization](#monetization)).

---

## Accounts, sign-in & sessions

### Signing up / logging in
- Sign up with **email + password** (minimum 6 characters). Passwords are hashed
  on the server (scrypt + per-user salt); the server never stores your raw password.
- Logging in stores a session token in your browser so you stay signed in across
  visits.
- **Forgot password**: request a reset link by email; the link opens a reset screen
  (`/?reset=<token>`). Reset links expire after 1 hour.

### Change password
- Settings → Account → Change password. You must enter your **current password**
  to set a new one. Changing your password issues a fresh session so you stay
  logged in on this device, while invalidating the old token elsewhere.

### Sessions & security
- Session tokens last 30 days and are re-validated against your account on each
  sync. Changing or resetting your password invalidates previously-issued tokens
  (other devices will be signed out).
- Auth endpoints are rate-limited to slow down brute-force attempts. If you see
  "Too many attempts", wait a few minutes.

### Local dev note
- When running the app from `localhost` in development, sign-in/sync are mocked so
  you can test the UI without a backend. On a real deployed URL, the real backend
  is always used.

---

## Data, storage & cloud sync

### Where your data lives
- **Locally**: everything you enter is saved to your browser's `localStorage`
  immediately (per profile), so the app is fast and works offline for reads.
- **In the cloud**: when signed in, your entire app state is synced to your account
  in the database as one record.

### How sync works
- **On sign-in / reload**: the app pulls your cloud data. The cloud is treated as
  the source of truth **unless** you have unsynced local edits for the same
  account, in which case your local edits are preserved and pushed.
- **While you work**: changes are auto-saved to the cloud (debounced ~1.5s) when
  auto-sync is on. A status pill shows **Saving / Saved / Sync now / error**.
- **Auto-sync toggle**: Settings → Account. When off, changes accumulate locally
  until you press **Sync now**.
- **Safety**: a transient backend hiccup will never wipe your local data with an
  empty profile. If the cloud reports "no data" but you have real local data for
  the same account, your local data is kept and pushed up instead.
- **New accounts** start from a clean, empty profile (no sample data).
- **Different account on the same device**: after logout and signing in as a
  different account, your data does not leak between accounts — the new account
  loads its own cloud data (or starts empty).

### What's excluded from sync
- The active **page** and **theme** are cosmetic and do not count as "unsaved
  changes" (the theme is also randomized on each load).
- In-progress reflection draft text is device-local and not synced per keystroke.

### Multiple local profiles (advanced)
- The app supports local PIN-gated profiles (separate local datasets). Note: cloud
  sync is designed around one profile per cloud account. If you actively switch
  local profiles while signed into a cloud account, sync pauses rather than risk
  overwriting the wrong data.

### Cross-tab behavior
- If you edit in two tabs of the same profile, the app rehydrates from the latest
  write to reduce the chance of one tab clobbering the other. Prefer one active
  tab when doing heavy edits.

### Storage limits
- Browsers cap `localStorage` (~5 MB). If it fills up (often from large connected-
  account analytics), the app warns you that recent changes may not be saved. Free
  space or disconnect an integration if you see this.

---

## Install as an app (PWA)

- The app is an installable Progressive Web App.
  - **Desktop (Chrome/Edge)**: click the install icon in the address bar, or
    browser menu → Install.
  - **Android (Chrome)**: menu → Add to Home screen / Install app.
  - **iPhone/iPad (Safari)**: Share → Add to Home Screen.
- Requires HTTPS (works on the deployed URL and on `localhost`).
- The installed app keeps you signed in and pulls the latest cloud data on open,
  exactly like the browser version.
- **Updates**: a new version activates automatically; if a page ever looks stale
  or blank, a hard refresh loads the newest build.

---

## Global UI

### Apps & launcher
- The workspace is split into switchable "apps" that share one account and one
  synced data set: **Creator Studio** (dashboard, analytics, content, calendar,
  posts, monetization, collaborations, reflect, goals, trips, integrations),
  **Production Studio** (production + calendar), and **Idea Corner** (idea
  validation). Calendar and Settings appear where relevant in more than one app.
- After signing in you land on a **full-screen launcher** to pick an app. A
  launcher button (sidebar header, the grid icon in the top bar, and the mobile
  nav) reopens it any time to switch.
- Because data is shared, cross-app links keep working (a Production shoot day
  shows on the Calendar; an Idea can graduate into a Production or Content item).
  The active app is a local UI preference and is not part of cloud sync.

### Navigation
- **Sidebar** (desktop) and **bottom nav** (mobile) switch between pages within
  the active app. The active page is highlighted.

### Command Palette (⌘K / Ctrl+K)
- Press ⌘K to open a fast search/action bar.
- **Search**: jump to any page, or find content, posts, ideas, goals, and collabs
  by name.
- **Quick-capture**: type anything and instantly:
  - **Capture idea** — adds it to the Idea Backlog.
  - **Add reminder (today)** — creates a reminder due today.
  - **New content** — creates a content item titled with your text and opens the
    Content page.
- Arrow keys to move, Enter to run, Esc to close.

### Themes
- Three themes: **Aurora**, **Midnight**, **Sunset** (Settings → Appearance).
- A **Surprise me** option and automatic random theme selection on load keep the
  look fresh. Theme is cosmetic and not synced.

---

## Dashboard

Your daily home base.

- **Reminders (top)**: a strip appears only when you have reminders due today.
  Click a reminder to mark it complete. Manage all reminders from the Reminders
  button in the top bar.
- **Today's Check-in**: quick daily habit toggles (filmed, edited, posted, engaged,
  outreach) plus an optional note. Tracked per day.
- **Weekly Check-in**: a configurable weekly habit list (edit items in Settings).
  Progress is tracked per ISO week.
- **Audience growth chart**: follower/view trends from your logged KPIs / connected
  accounts.
- **Weekly cadence per pillar**: how many posts you've shipped this week vs each
  pillar's weekly target.
- **Goal pacing**: each goal's progress and predicted ETA (see [Goals](#goals) —
  the same calculation is used here and on the Goals page).
- **Content runway**: a card showing how much scheduled, unposted content you have
  queued ahead and how many days until the last scheduled item. It turns amber and
  warns you when you're about to run dry (fewer than ~7 days queued, or nothing
  scheduled). Click it to jump to the Content page.

> Note: "today" and "this week" use your **local** time.

---

## Content Pipeline

The kanban board for moving ideas to published.

### Idea Backlog
- Capture quick ideas with an optional pillar. Ideas can be:
  - **Promoted** to a full content item (Sparkles icon).
  - **AI Assisted** (wand icon) to generate a brief.
  - Deleted.

### The board
- **Stages**: Idea → Scripting → Filming → Editing → Scheduled → Posted.
- **Group by**: Status, Pillar, Platform, or Priority.
- **Drag & drop** cards between/within columns to set status and manual order.
  - Manual order is remembered **per grouping** — reordering while grouped by
    Status won't scramble the order when you switch to grouping by Pillar.
- **Card actions**: Advance to next stage, cycle Priority (High/Medium/Low),
  delete (with confirm). Each card shows a **Studio completeness** bar.
- **New Content**: title, hook, priority, pillar, platform, format, target date,
  tags.
- **Filters**: platform, content type/format, pillar, priority; plus text search
  by title, hook, `CON-#`, or tag.

### Series (auto-recurring content)
- Give a content item a **Series** name (in Content Details or the New Content
  form — it's a dropdown of your existing series plus "+ New series…"). The first
  time an item is marked **Posted** — via the Advance button, the modal, the
  Planned Videos status, or **dragging the card into the Posted column** — the app
  automatically creates the next episode (`Series #N`) as a new Idea, applying the
  series template (below) so a recurring series never needs manual re-entry.
- See the [Series view](#series-view) for the full graphical gallery and management.

### Duplicate a content item
- The **Duplicate** button in the Content Details footer clones an item (new ticket
  number, "(copy)" title). A copy does not inherit the series auto-spawn, so it
  won't create extra episodes. Handy as a lightweight template.

### Bulk actions (multi-select)
- Click **Select** in the board toolbar to enter selection mode: cards show
  checkboxes and dragging is disabled.
- Pick any number of cards; a floating action bar lets you **set stage**, **assign
  a series**, **set a target date**, or **delete** all selected at once. **Clear**
  deselects; **Done** exits selection mode.

### Experiments (test what works)
- In Content Details → **Studio → Experiment**, attach a **hypothesis** (e.g. "a
  shorter intro increases views"), choose the **metric** to judge (views /
  engagement / reach), and optionally a **baseline to beat**.
- **Evaluate result** compares the video's published metric (matched to a logged
  post by title) against your baseline — or, if none, the average of your posts in
  the same platform/format — and marks it **Win / Lose / Inconclusive**.
- Analytics shows an **Experiments** panel summarizing wins vs. losses.

---

## Content Details modal

Open any content item (click a card, or "Open details" from other pages). Tabs:

### Title / Hook / Series / basics
- **Title**, **Hook** (with an AI Assist button), **Series** (optional; see above),
  **Pillar**, **Target date**, **Platform**, **Format**, **Stage**, **Priority**,
  optional **Trip** link (+ trip destination and trip day when linked).
- **Studio completeness** meter at the top reflects how filled-out the item is.

### Current Stage
- A focused note field and any custom fields configured for the current stage
  (Settings → Content stage fields). Each stage has its own prompt.

### Stage History
- View/edit the notes and custom fields for **every** stage in one place, so you
  can see the whole journey.

### Production (pre-production planning)
Turn a video into a shootable plan:
- **Production readiness** meter + **estimated runtime** (summed from shot durations).
- **Shot List**: reorderable shots with type, angle, movement, location, duration,
  B-roll/done toggles, description, and notes.
- **Talking Points**: checkable "things I want to say".
- **To-Do / Action Items**: tasks with owner + due date.
- **Gear / Equipment** and **Wardrobe / Props**: checkable lists.
- **Locations**: name, time, notes.
- **Call Sheet**: shoot date, call/wrap times, location, address, notes, contacts.
- **Draft script**: generates a beat-by-beat script scaffold from your talking
  points and shots and drops it into Studio → Script Blocks.
- **Print shoot sheet**: a clean, on-set/mobile-friendly PDF of the whole plan.

### Studio (production toolkit)
- **Shot Planner** (legacy quick list), **Script Blocks** (hook/body/CTA with a
  word count), **Thumbnail Lab** (title/text options + style notes), **SEO &
  Hashtags** (keywords + per-platform hashtags + title checklist), **Publishing
  Checklist** (per stage), **Assets** (raw folder / project file / final export /
  reference links), **Collab** (brand, deliverables, approval + payment status),
  **Repurpose Planner** (target platform/format/status per repurpose output),
  **Version History** (created/updated + stage transitions).

### Travel destination (for travel content)
- For travel-pillar content, attach a destination with rich intel (summary, facts,
  nearby spots) via location search.

---

## Series view

Open **Content → Series** for a graphical gallery of your series (Office, Diet,
Travel Diaries, …).

### Create & manage
- **Create a series**: type a name in the "Create a series" box at the top — it's
  saved even before it has any videos.
- **Rename**: click a series' title in its detail view and type a new name (all its
  videos update).
- **Delete**: the **Delete series** button removes the grouping; the videos are
  kept (just un-tagged).

### The gallery (overview)
- Each series is a card with a unique gradient, an emoji from its dominant pillar,
  a **stage-mix bar** (Idea → Posted), a **completeness ring**, posted/in-progress
  counts, total views, and the next scheduled date.

### Series detail (click a card)
- **Summary**: videos, posted, avg views, avg completeness, total views.
- **Views by episode**: a mini bar chart of views per posted episode (matched to
  logged posts).
- **Series template**: define default pillar/platform/format plus default shot
  types and talking points — applied automatically to every new episode.
- **Episodes list**: each video shows its stage, pillar/platform/format, target
  date, and either a Studio completeness bar or (if posted) real views + engagement.
  - **Reorder** episodes with up/down arrows.
  - **Move** a video to another series (or remove it) from the per-row dropdown.
  - Click a video to open its full Content Details.

## AI Assist (offline)

- Works **without any paid AI** — it builds a creative brief locally from your
  title, idea/description, pillar, platform, and format.
- Generates: multiple **hook** options, **3 concept directions** (angle, premise,
  hook, outline, why it works), **hashtags**, **title variations**, a **caption**,
  **CTAs**, **thumbnail ideas**, and **posting tips**.
- Also produces a ready-to-paste **prompt** you can drop into any external AI tool.
- Apply a generated hook to the item, or save the brief into your scripting notes.
- **Draft script** (Production tab) is a related local generator that expands your
  talking points + shots into a script scaffold.

---

## Calendar

Plan, block time, and see what ships.

- **Views**: Month, Week, Day, Agenda.
- **Event kinds**: Event, Time block, Meeting, Task, Content (color-coded).
- **Month view**:
  - **Single-click a day** → opens the New Event form for that day.
  - **Double-click a day** → jumps to that day's Day view.
- **Week/Day views**: drag on empty space to block time; drag events to move; drag
  the bottom edge to resize; hold **Alt** while dragging to copy.
- **Recurrence**: daily/weekly/monthly with interval and an until-date.
- **Reminders**: choose minutes-before to get a browser notification (while the app
  is open; grant notification permission when prompted).
- **Auto-events**: published posts, scheduled content (target dates), trips (date
  range + itinerary items), and collaboration deadlines/payments automatically
  appear on the calendar. Auto-events are marked and can be **detached** to edit
  freely.
- **Import/Export**: JSON backup of the calendar, and **.ics** import/export for
  interop with other calendar apps.

---

## Posts

Log and review published posts.

- **Manual posts**: title, pillar, platform, format, URL, publish date, and KPIs
  (views, likes, comments, shares, saves, reach). Engagement rate is computed; if
  reach is 0/unknown it shows 0% (no nonsensical percentages).
- **Live posts**: when accounts are connected, real published posts appear here
  from YouTube/Instagram with actual metrics.
- **Sort** by recency, views, or engagement; delete manual posts (with confirm).

---

## Analytics

Understand performance across pillars and formats.

- **"What's working for you"**: once you have at least 3 posts, a panel surfaces
  plain-language takeaways from your own data — your top pillar by average views,
  your best-performing format, the weekday your posts tend to do best, and your
  average engagement rate.
- **Experiments**: a panel summarizing your content experiments (wins vs. losses)
  with each hypothesis and its result. See [Experiments](#experiments-test-what-works).
- **Per-pillar** views/reach/engagement, **views by format**, and **top posts**.
- **Weekly trend** chart of views and engagement (weeks are keyed by proper ISO
  week + year, so weeks that cross a year boundary don't collide).
- When connected accounts have little data yet, some sections stay hidden until
  there's enough to show.

---

## Monetization

Track every source of income.

- **Sources**: sponsorship, ad revenue, affiliate, UGC, product, fan support,
  other. Each entry has amount, currency, status (pending / invoiced / paid),
  dates, optional platform/pillar/brand/notes.
- **Unified ledger**: manual income + collaboration payments + (optional) YouTube
  ad-revenue **estimates** all appear together.
  - Estimates are clearly labeled "estimated" and are **never** counted as real
    received income (they don't inflate your totals).
- **KPI cards**: Total earned, Pending, This month, This year (all in your base
  currency).
- **Multi-currency**: if entries use different currencies, an **exchange-rate
  editor** appears. Set `1 <currency> = X <base>` and all totals/charts convert
  correctly. Unset rates default to 1:1 (with a visible warning) so nothing
  silently disappears.
- **Charts**: last 6 months earned, and earnings by source.
- **YouTube estimate RPM** is configurable; estimates can be toggled in/out of the
  view.
- **Sponsorship rate calculator**: enter your average views per video and a CPM
  range to get a suggested branded-content price range in your base currency — a
  defensible number to quote brands.

---

## Collaborations

Manage brand deals end-to-end.

- **Deal fields**: brand, campaign, status (lead → negotiating → confirmed →
  in progress → delivered → paid → archived), contact info, value, currency,
  start/due dates, tags, brief, contract URL, notes.
- **Deliverables**: title, platform/format, quantity, due date, status; can link
  to a content item or a published post.
- **Payments**: label, amount, currency, due date, status (pending/invoiced/paid),
  paid date. Payments feed Monetization; due dates and deliverable dates sync to
  the Calendar.
- **KPI cards**: active deals, pipeline value, collected, outstanding — converted
  to your base currency using the same FX rates as Monetization.

---

## Goals

Set growth targets and track pacing.

- **Metrics**: followers, views, or posts. Each goal has a baseline, current,
  target, and optional deadline.
- **Pacing / ETA**: the app estimates when you'll hit the target from your progress
  rate. Labels: a predicted date, "Reached", "Need momentum", or "Stalled".
  - "On track" respects your deadline; a stalled goal is never shown as on track.
  - The Dashboard and Goals page use the **same** calculation, so they always agree.
- **Update from connected accounts**: a one-tap button fills the current value from
  your live YouTube/Instagram totals (followers/views) or your post count.
- Deleting a goal asks for confirmation.

---

## Reflect (journal)

A private journaling space for creator reflection.

- **Write view**: answer your reflection prompts, optionally pick a **mood**, then
  **Save** to store the entry and clear the page for the next one.
- **Editable prompts**: add/reorder/remove questions. Your in-progress answers stay
  attached to their question even if you reorder or edit prompts.
- **Diary view** ("View previous reflects"): browse all saved entries as cards with
  date, mood, and Q&A; expand long answers.
- **Print journal**: export a clean, formatted PDF of your reflections.

---

## Trips

Full travel planning with content baked in.

### Trip overview
- Title, emoji, color, day count, start/end dates, status (planning/booked/
  ongoing/completed), travelers, tags.
- **Dashboard strip**: days left, destinations, planned videos, bookings, budget
  planned, budget spent.
- **Destinations**: search real locations; reorder (drag or up/down), shuffle,
  and open a destination for importance, facts, and **nearby spots** (with
  fallbacks so suggestions still appear if an external API is slow).
- **Date mismatch helper**: if your dates and day count disagree, the app suggests
  the correct end date.

### Map
- Plots destinations with a route. Toggle **Direct line** vs **Road route** (real
  driving distance + time via routing service).
- **Use my location**: shows your position and the **distance from you** to each
  stop — straight-line instantly, and **real road distance + drive time** to every
  stop when available; highlights the nearest stop. Falls back to straight-line if
  routing is unavailable.
- Full-screen **Destination Planner** modal: stops on the right, map on the left;
  changes only apply when you Save.

### Itinerary
- Per-day items with time, type (activity/food/transport/stay/other), location
  (real location search), cost, notes, and optional booking link.

### Bookings
- Flights/trains/buses/cars/hotels/other with provider, reference, cost, currency,
  dates, status (planned/booked/paid), URL, notes.

### Packing
- Checklist with categories and progress. Apply **presets**, **copy from another
  trip**, or **import Gear from shoots** (auto-adds gear from your planned videos'
  shot plans).

### Budget
- **Planned** (a total, or auto-summed from category lines), **Spent** (expenses +
  bookings), **Remaining**, and a **running budget bar** (green → amber → red).
- **Categories**: planned vs actual per category with progress bars.
- **Expenses**: quick add with label, category, amount, date.
- Over-budget banner shows the exact overage against your effective planned total.

### Planned Videos
- Content linked to this trip. **Group by** Destination, Day, or Platform.
- Link each video to a **destination** and **trip day**; see a production summary
  (readiness %, shots done/total, runtime) per video.
- **Quick-add** a video (title/platform/format + optional destination/day).
- **Shoot Schedule**: a trip-wide, day-by-day aggregation of every planned video's
  shots — shown on screen and included in the Trip PDF.

### Export
- **PDF**: a polished trip dossier (cover, dashboard strip, route + drive legs,
  destinations with nearby spots, itinerary, planned videos, shoot schedule,
  bookings, budget, packing, docs).
- **JSON**: export/import a single trip; duplicate a trip; delete (with confirm).

---

## Production Studio

A dedicated top-level **Production** section (sidebar & mobile nav) for planning
real shoots — from a music video to a Hollywood-scale film. Each project is a
**Production** (`PRD-<number>`) and everything you enter is stored and cloud-synced.

### Project types & list
- **Types**: Feature Film, Short Film, Web Series, Music Video, Commercial,
  Documentary, Other. The type controls which tabs appear (e.g. the **Song** tab
  only shows for music videos).
- **Status pipeline**: Development → Pre-production → In Production → Post →
  Released → Archived.
- The landing view shows summary stats (project count, in-production count, total
  planned budget across projects converted to a base currency) and a card grid.
  Each card shows type, status, logline, counts (people, scenes, shots done, shoot
  days) and a spent-vs-planned budget bar.
- **New production**: title, type, status, currency, start date, and logline.
- Each project can be **duplicated** or **deleted** (with confirm), and its meta
  edited (emoji, genre, dates, synopsis, tags) via **Edit**.

### Detail tabs
- **Overview** — key stats (budget planned/paid/pending, cast & crew count, shots
  captured, scenes), logline/synopsis, genre/dates/tags, and the next upcoming
  shoot day.
- **Cast & Crew** — add people as either on-screen **cast** (with character name)
  or **crew** (with department). Track role, fee + currency, phone and email.
  Listed in separate Cast and Crew groups; edit or remove any person.
- **Budget** — budget lines by category with planned amounts and a running
  spent-vs-planned bar (spend is drawn from paid payments, currency-converted).
- **Payments** — record payments (what for, optional link to a person, amount,
  date, method, pending/paid). Paid/Pending totals shown; toggle status inline.
- **Locations** — name, address, INT/EXT, permit status (none/needed/requested/
  secured), cost, contact and notes.
- **Script & Scenes** — scenes with number, INT/EXT, location (picked from your
  locations), time of day, description and page count. Each scene has **per-
  character dialogue** lines (choose a cast member or type a character, then the
  line).
- **Shot List** — cuts and angles: shot #, type (WS/MS/CU…), angle, camera
  movement, lens, description, duration, and a done checkbox. Each shot links to a
  scene (or, for music videos, to a song section).
- **Schedule** — day-by-day shoot days with date, call/wrap times, and multi-select
  of the locations, scenes and people planned for that day, plus meals and notes.
  Each day can print a **call sheet** (see below).
- **Song** (music videos only) — artist, song title, BPM, key, duration, and a
  **song breakdown** into sections (Intro/Verse/Chorus…) with start/end seconds
  and lyric notes. Shots can be mapped to these sections.
- **Documents** — track scripts, contracts, mood boards, releases… with an
  optional link, a kind label, and a done checkbox.

### Print / PDF
- **Production dossier** (Print button in the header): a light, polished document
  with cover, synopsis, budget summary + lines, cast & crew, locations, song
  breakdown (MV), full script with dialogue, shot list, and the shooting schedule.
- **Call sheet** (per shoot day): a one-day sheet with locations, scenes, the
  cast/crew call list (with phone), and meals/notes.

---

## Idea Corner

A dedicated launcher app for turning raw sparks into solid, validated concepts.
Each idea is `IDEA-<number>` and everything is stored and cloud-synced.

### Ideas list
- **Categories**: Business, Product, Service, Channel, Series, Event, Other.
- **Stages**: Spark, Exploring, Validating, Ready, Building, Shelved.
- Summary stats (idea count, validating/ready count, average readiness) and a
  card grid showing category, stage, one-liner, a **readiness bar**, and any
  conversion badges. Create via a quick modal (title, category, one-liner,
  currency).

### Detail tabs
- **Overview**: one-liner pitch, problem, solution, unique value/unfair
  advantage, tags, a live readiness meter, a "Draft with AI" button (offline;
  fills only empty sections), and buttons to graduate the idea.
- **Market**: target market, TAM/SAM/SOM (currency-aware), trends, and personas
  (name, description, pain points, where to reach them).
- **Competition**: competitor list with URL, strengths, weaknesses, notes.
- **SWOT**: a four-quadrant editor (strengths, weaknesses, opportunities, threats).
- **Advantages & Risks**: advantages plus hurdles/risks with severity, likelihood,
  and a mitigation plan.
- **Budget**: estimated startup budget lines with a total, plus a revenue model,
  pricing, projected monthly revenue/cost, and a computed monthly net.
- **Roadmap**: milestones (with due dates) and a task checklist.
- **Validation**: a checklist (with a one-click starter set) that feeds the
  **readiness score**.
- **Notes & Links**: freeform notes and a reference-link list.

### Readiness score
A 0-100 score (`ideaReadiness`) from how many sections are filled plus the
validation-checklist completion ratio; shown on cards and the Overview.

### Graduating an idea
- **Convert to Production** creates a Production project (title, logline from the
  one-liner, synopsis from problem+solution, budget lines, tags) and links it;
  the button then jumps to Production Studio.
- **Convert to Content** creates a Content item (in the Content pipeline) and
  records the link. Offline AI-assist (`buildIdeaBrief`) drafts starter framing,
  SWOT, risks, and validation steps from the title/category.

---

## Integrations

Connect real accounts for live data. (Requires the relevant developer app
credentials configured for your deployment.)

- **YouTube** (Google sign-in): channel stats, analytics (views, watch time, subs
  gained), and top videos.
- **Instagram** (Facebook login, Business/Creator accounts): follower/media stats,
  insights (reach, profile views, engaged accounts), and top media.
- **Range selector** (7/28/90 days) controls the analytics window; switching is
  debounced to avoid a burst of requests.
- Data is fetched client-side and refreshed when you open the app or press Sync;
  requests have timeouts so a hung call won't freeze the UI.
- Connected data powers the Dashboard chart, Analytics, live Posts, Goals
  auto-update, and Monetization estimates.

---

## Settings

- **Account**: change password, sign out, toggle auto-sync, (owners) export all
  accounts.
- **Appearance**: theme selection + "Surprise me".
- **Pillars**: add/edit (name, color, icon, weekly target) / remove (deleting a
  pillar asks first and will leave referencing items without a pillar badge).
- **Platforms & formats**: manage platforms and their formats.
- **Weekly check-in items**: configure the Dashboard's weekly habit list.
- **Content stage fields**: define custom fields captured per content stage.
- **Data**:
  - **Download backup** — save your entire app state as a single JSON file.
  - **Restore backup** — load a JSON backup (replaces current data, with a
    confirmation, and re-syncs to the cloud).
  - **Reset to Sample Data** — wipe local data back to the sample state (with
    confirmation).

---

## Printing & PDF exports

- Three print documents: **Trip dossier**, **Reflection journal**, and **Shoot
  sheet**. Each is a clean, light, print-optimized layout.
- Trigger from the relevant page/modal ("Export PDF" / "Print journal" / "Print
  shoot sheet"), then choose "Save as PDF" in the print dialog.
- Only the intended document prints — the rest of the app is hidden during export.
  A normal browser Print (⌘P) elsewhere prints the current page normally.

---

## Backup & restore

- **Cloud sync** is the primary backup (automatic when signed in).
- **Full backup file** (Settings → Data): **Download backup** exports your entire
  app state to a JSON file; **Restore backup** imports it (with confirmation) and
  re-syncs to the cloud.
- **Google Drive backup** (Integrations/Settings, if configured): back up and
  restore your full profile to your own Drive. A restore is treated as a change and
  re-synced to the cloud so it isn't lost on the next reload.
- **Per-feature JSON** export/import for Calendar and Trips.
- **Reset data** (Settings) clears local data — use with care.

---

## Troubleshooting

**A tab or the installed app opens blank.**
The app auto-recovers from a stale cached build; if it persists, hard refresh
(Cmd/Ctrl+Shift+R). This is usually a one-time event after an update.

**"Login/signup returns an error" on the deployed site.**
The backend needs `DATABASE_URL` and `JWT_SECRET` set, and the database schema
applied. See `LAUNCH.md`.

**Login/sync 404 in local development.**
Plain `vite dev` doesn't run backend functions; core UI is mocked on `localhost`.
Use `netlify dev` for full auth/sync locally.

**"Too many attempts" when signing in.**
Auth is rate-limited; wait a few minutes and retry.

**I changed my password and got signed out on another device.**
Expected — changing/resetting your password invalidates old sessions. Sign in again.

**My totals look wrong with multiple currencies.**
Set exchange rates in Monetization (the FX editor appears when currencies differ).
Unset rates default to 1:1.

**"Nearby spots" or road distances are empty.**
These use public external services that can rate-limit; the app falls back to
straight-line distance and curated suggestions. Try again later for live data.

**Reminders didn't fire.**
Browser reminders only fire while the app is open and require notification
permission. (Background push is not enabled in this build.)

**Recent changes didn't save / "storage full" warning.**
Your browser's local storage is full (often from large connected-account data).
Free space or disconnect an integration, then reload.

**Two tabs show different data.**
Prefer one active tab for heavy edits; the app rehydrates from the latest write to
reduce conflicts, but simultaneous edits in two tabs can still race.

**A trip's dates and day count disagree.**
Use the suggested end date shown in the Trip overview, or adjust the day count.

---

## Keyboard shortcuts

- **⌘K / Ctrl+K** — open the Command Palette (search + quick-capture).
- **Esc** — close the top-most open dialog / palette.
- **Enter** — run the highlighted command in the palette.
- **Arrow keys** — move the selection in the palette.
- **Alt + drag** (Week/Day calendar) — copy an event instead of moving it.

---

*This document describes current behavior. For setup, deployment, and environment
configuration, see `README.md` and `LAUNCH.md`.*
