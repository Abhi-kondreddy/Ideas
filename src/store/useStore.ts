import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { currentUser, setCurrentUser, stateKey } from "../auth";
import type {
  AppState,
  ContentItem,
  ContentStatus,
  ContentPriority,
  Goal,
  KpiSnapshot,
  Pillar,
  Post,
  CreatorCheckin,
  WeeklyCheckItem,
  Reminder,
  PageId,
  Idea,
  ReflectionEntry,
  PlatformDef,
  DestinationSnapshot,
  CalendarEvent,
  Trip,
  IntegrationsState,
  IntegrationRange,
  YtChannelData,
  YtStatSnapshot,
  IgAccountData,
  IgStatSnapshot,
  IncomeEntry,
  Collaboration,
  CollabDeliverable,
  CollabPayment,
  SeriesTemplate,
  Production,
  ProductionPost,
  IdeaProject,
  AppId,
} from "../types";
import { DEFAULT_APP, appById, appForPage } from "../apps";
import {
  seedState,
  emptyState,
  defaultWeeklyItems,
  defaultContentStageFields,
} from "../data/seed";

const uid = () => Math.random().toString(36).slice(2, 10);

// Build the next episode of a series, applying the series template (if any) so
// every episode starts from a consistent setup. Shared by all the spawn paths.
function seriesEpisode(
  base: ContentItem,
  seriesCount: number,
  seq: number,
  template?: SeriesTemplate
): ContentItem {
  const now = new Date().toISOString();
  const shots = (template?.shotTypes || []).map((t) => ({
    id: uid(),
    shotType: t,
    broll: false,
    done: false,
  }));
  const talkingPoints = (template?.talkingPoints || []).map((t) => ({
    id: uid(),
    text: t,
    done: false,
  }));
  const production =
    shots.length || talkingPoints.length ? { shots, talkingPoints } : undefined;
  return {
    id: uid(),
    number: seq,
    title: `${base.series} #${seriesCount + 1}`,
    series: base.series,
    pillarId: template?.pillarId || base.pillarId,
    secondaryPillarId: base.secondaryPillarId,
    platform: template?.platform || base.platform,
    format: template?.format || base.format,
    status: "idea",
    priority: base.priority ?? "medium",
    boardOrder: -Date.now(),
    production,
    createdAt: now,
    updatedAt: now,
  };
}

// Local-time date key (YYYY-MM-DD). Using toISOString() here would report the
// UTC day, which is off-by-one before the local day rolls over in +UTC zones.
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

interface Store extends AppState {
  setPage: (page: PageId) => void;
  setActiveApp: (id: AppId) => void;
  setTheme: (theme: AppState["theme"]) => void;

  addPillar: (p: Omit<Pillar, "id">) => void;
  updatePillar: (id: string, patch: Partial<Pillar>) => void;
  removePillar: (id: string) => void;

  addPlatform: (name: string, icon: string, color: string) => void;
  updatePlatform: (id: string, patch: Partial<PlatformDef>) => void;
  removePlatform: (id: string) => void;
  addFormat: (platformId: string, name: string) => void;
  removeFormat: (platformId: string, formatId: string) => void;

  addContent: (c: Omit<ContentItem, "id" | "createdAt" | "updatedAt">) => void;
  updateContent: (id: string, patch: Partial<ContentItem>) => void;
  setContentStatus: (id: string, status: ContentStatus) => void;
  setContentPriority: (id: string, priority: ContentPriority) => void;
  setContentStageFields: (stage: ContentStatus, fields: string[]) => void;
  addSeries: (name: string) => void;
  removeSeries: (name: string) => void;
  renameSeries: (oldName: string, newName: string) => void;
  setSeriesTemplate: (name: string, template: SeriesTemplate) => void;
  moveSeriesEpisode: (name: string, id: string, dir: -1 | 1) => void;
  // Apply a board drag: set the grouping field to `value` and re-number
  // boardOrder for every card in the target column.
  applyBoard: (
    field: "status" | "pillarId" | "platform" | "priority",
    value: string,
    orderedIds: string[]
  ) => void;
  removeContent: (id: string) => void;
  duplicateContent: (id: string) => string | undefined;

  addPost: (p: Omit<Post, "id">) => void;
  removePost: (id: string) => void;

  addKpi: (k: Omit<KpiSnapshot, "id">) => void;

  setCheckin: (date: string, patch: Partial<CreatorCheckin>) => void;

  addWeeklyItem: (label: string) => void;
  updateWeeklyItem: (id: string, label: string) => void;
  removeWeeklyItem: (id: string) => void;
  toggleWeeklyCheckin: (weekKey: string, itemId: string) => void;

  addReminder: (r: { text: string; date: string }) => void;
  updateReminder: (id: string, patch: Partial<Reminder>) => void;
  toggleReminder: (id: string) => void;
  removeReminder: (id: string) => void;

  addGoal: (g: Omit<Goal, "id" | "createdAt">) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  removeGoal: (id: string) => void;

  addIdea: (text: string, pillarId?: string) => void;
  removeIdea: (id: string) => void;
  promoteIdea: (id: string) => void;

  setReflectionQuestions: (qs: string[]) => void;
  setReflectionAnswer: (weekKey: string, idx: number, answer: string) => void;
  setReflectionDraft: (idx: number, answer: string) => void;
  clearReflectionDraft: () => void;
  saveReflection: (mood?: string) => boolean;
  removeReflection: (id: string) => void;

  addSavedPlace: (snap: DestinationSnapshot) => void;
  removeSavedPlace: (index: number) => void;

  addTrip: (t: { title: string } & Partial<Trip>) => string;
  updateTrip: (id: string, patch: Partial<Trip>) => void;
  removeTrip: (id: string) => void;
  duplicateTrip: (id: string) => string | undefined;
  exportTrip: (id: string) => void;
  importTrip: (data: unknown) => string | undefined;

  addEvent: (
    e: Omit<CalendarEvent, "id" | "number" | "createdAt" | "updatedAt" | "source"> & {
      source?: CalendarEvent["source"];
    }
  ) => string;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  removeEvent: (id: string) => void;
  moveEvent: (id: string, start: string, end: string) => void;
  detachEvent: (id: string) => void; // convert an auto event into a manual one
  duplicateEvent: (id: string) => string | undefined;
  syncAutoEvents: () => void;
  exportCalendar: () => void;
  importCalendar: (events: CalendarEvent[]) => void;

  // ---- Social integrations ----
  setIntegrationsRange: (rangeDays: IntegrationRange) => void;
  addYtChannel: (data: YtChannelData) => void;
  removeYtChannel: (channelId: string) => void;
  setYtChannelData: (channelId: string, patch: Partial<YtChannelData>) => void;
  pushYtSnapshot: (channelId: string, snap: YtStatSnapshot) => void;
  addIgAccount: (data: IgAccountData) => void;
  removeIgAccount: (igUserId: string) => void;
  setIgAccountData: (igUserId: string, patch: Partial<IgAccountData>) => void;
  pushIgSnapshot: (igUserId: string, snap: IgStatSnapshot) => void;

  // ---- Monetization ----
  addIncome: (e: Omit<IncomeEntry, "id" | "createdAt">) => void;
  updateIncome: (id: string, patch: Partial<IncomeEntry>) => void;
  removeIncome: (id: string) => void;
  setFxRate: (code: string, rate: number) => void;

  // ---- Collaborations ----
  addCollab: (c: { brand: string } & Partial<Collaboration>) => string;
  updateCollab: (id: string, patch: Partial<Collaboration>) => void;
  removeCollab: (id: string) => void;
  addDeliverable: (collabId: string, d: Omit<CollabDeliverable, "id">) => void;
  updateDeliverable: (collabId: string, deliverableId: string, patch: Partial<CollabDeliverable>) => void;
  removeDeliverable: (collabId: string, deliverableId: string) => void;
  addPayment: (collabId: string, p: Omit<CollabPayment, "id">) => void;
  updatePayment: (collabId: string, paymentId: string, patch: Partial<CollabPayment>) => void;
  removePayment: (collabId: string, paymentId: string) => void;

  // ---- Production Studio ----
  addProduction: (p: { title: string } & Partial<Production>) => string;
  updateProduction: (id: string, patch: Partial<Production>) => void;
  removeProduction: (id: string) => void;
  duplicateProduction: (id: string) => string | undefined;

  // Production Studio's own content pipeline + posts (separate from Creator).
  addProdContent: (c: { title: string } & Partial<ContentItem>) => string;
  updateProdContent: (id: string, patch: Partial<ContentItem>) => void;
  removeProdContent: (id: string) => void;
  duplicateProdContent: (id: string) => string | undefined;
  applyProdBoard: (status: ContentStatus, orderedIds: string[]) => void;
  addProdPost: (p: { title: string } & Partial<ProductionPost>) => string;
  updateProdPost: (id: string, patch: Partial<ProductionPost>) => void;
  removeProdPost: (id: string) => void;

  // ---- Idea Corner ----
  addIdeaProject: (p: { title: string } & Partial<IdeaProject>) => string;
  updateIdeaProject: (id: string, patch: Partial<IdeaProject>) => void;
  removeIdeaProject: (id: string) => void;
  duplicateIdeaProject: (id: string) => string | undefined;
  convertIdeaToProduction: (id: string) => string | undefined;
  convertIdeaToContent: (id: string) => string | undefined;

  switchUser: (userId: string) => void;
  importState: (incoming: Partial<AppState>, opts?: { markSynced?: boolean }) => void;
  exportState: () => AppState;
  markSynced: (hash?: string) => void;

  resetAll: () => void;
}

// Warn the user (once) when local persistence fails so silent data loss can't
// masquerade as "saved".
let storageWarned = false;
function notifyStorageFull(): void {
  if (storageWarned || typeof window === "undefined") return;
  storageWarned = true;
  try {
    window.dispatchEvent(new CustomEvent("creator-os-storage-full"));
  } catch {
    /* ignore */
  }
  // Best-effort visible warning; kept to one alert per session.
  try {
    window.alert(
      "Your device's local storage is full, so recent changes may not be saved. " +
        "Free up space (or disconnect a social integration) and re-open the app."
    );
  } catch {
    /* ignore */
  }
}

// Per-user namespaced storage: keyed by the active profile id.
const activeStorage = {
  getItem: (_name: string) => localStorage.getItem(stateKey(currentUser())),
  setItem: (_name: string, value: string) => {
    try {
      localStorage.setItem(stateKey(currentUser()), value);
    } catch {
      // QuotaExceededError / Safari private mode — don't let the throw abort
      // the app; surface it instead of silently losing data.
      notifyStorageFull();
    }
  },
  removeItem: (_name: string) =>
    localStorage.removeItem(stateKey(currentUser())),
};

const emptyCheckin: CreatorCheckin = {
  filmed: false,
  edited: false,
  posted: false,
  engaged: false,
  outreach: false,
};

// Backfill fields that older backups/profiles may be missing so the app never
// loads a partially-shaped state (content ticket numbers/priority, calendar).
function ensureDefaults<T extends Partial<AppState>>(state: T): T {
  let next: T = state;
  if (Array.isArray(state.content)) {
    let seq = typeof state.contentSeq === "number" ? state.contentSeq : 1;
    const content = state.content.map((c) => {
      const item = { ...c } as ContentItem;
      if (typeof item.number !== "number") item.number = seq++;
      if (!item.priority) item.priority = "medium";
      if (!item.phaseFieldValues || typeof item.phaseFieldValues !== "object") {
        item.phaseFieldValues = {};
      }
      return item;
    });
    next = { ...next, content, contentSeq: seq };
  }
  if (!Array.isArray(next.calendar)) {
    next = { ...next, calendar: [] };
  }
  if (typeof next.calendarSeq !== "number") {
    const maxNum = (next.calendar || []).reduce(
      (m, e) => Math.max(m, e.number || 0),
      0
    );
    next = { ...next, calendarSeq: maxNum + 1 };
  }
  // Fold the old Destinations feature into Trips' "Saved places" library.
  const legacyDestinations = (next as any).savedDestinations;
  if (!Array.isArray(next.savedPlaces)) {
    next = { ...next, savedPlaces: Array.isArray(legacyDestinations) ? legacyDestinations : [] };
  }
  if ((next as any).savedDestinations) {
    const clone = { ...next } as any;
    delete clone.savedDestinations;
    next = clone;
  }
  if (!Array.isArray(next.trips)) next = { ...next, trips: [] };
  // Itinerary items moved from absolute `date` to a 1-based `dayIndex` so they
  // can be planned by day count even when no calendar dates are set.
  if (Array.isArray(next.trips)) {
    const dayMs = 86400000;
    const trips = next.trips.map((t: any) => {
      const startMs = t.startDate ? new Date(`${t.startDate}T00:00:00`).getTime() : null;
      const itinerary = (t.itinerary || []).map((it: any) => {
        if (typeof it.dayIndex === "number" && it.dayIndex >= 1) {
          const { date: _drop, ...rest } = it;
          return rest;
        }
        let dayIndex = 1;
        if (it.date && startMs != null) {
          const diff = Math.round((new Date(`${it.date}T00:00:00`).getTime() - startMs) / dayMs);
          dayIndex = Math.max(1, diff + 1);
        }
        const { date: _drop, ...rest } = it;
        return { ...rest, dayIndex };
      });
      let days = t.days;
      if (typeof days !== "number") {
        const spanDays =
          t.startDate && t.endDate
            ? Math.max(
                1,
                Math.round(
                  (new Date(`${t.endDate}T00:00:00`).getTime() - startMs!) / dayMs
                ) + 1
              )
            : 0;
        const maxIdx = itinerary.reduce((m: number, it: any) => Math.max(m, it.dayIndex || 0), 0);
        const derived = Math.max(spanDays, maxIdx);
        if (derived > 0) days = derived;
      }
      return { ...t, itinerary, ...(typeof days === "number" ? { days } : {}) };
    });
    next = { ...next, trips };
  }
  if (typeof next.tripSeq !== "number") {
    const maxNum = (next.trips || []).reduce((m, t) => Math.max(m, t.number || 0), 0);
    next = { ...next, tripSeq: maxNum + 1 };
  }
  // The Destinations page was removed; redirect any persisted landing page.
  if ((next as any).page === "destinations") next = { ...next, page: "trips" };
  // Social integrations slice (added in v4).
  const integ = (next as any).integrations;
  if (!integ || typeof integ !== "object") {
    next = { ...next, integrations: { youtube: [], instagram: [], rangeDays: 28 } };
  } else {
    next = {
      ...next,
      integrations: {
        youtube: Array.isArray(integ.youtube) ? integ.youtube : [],
        instagram: Array.isArray(integ.instagram) ? integ.instagram : [],
        rangeDays: integ.rangeDays === 7 || integ.rangeDays === 90 ? integ.rangeDays : 28,
      },
    };
  }
  if (!next.syncMeta || typeof next.syncMeta !== "object") {
    next = { ...next, syncMeta: { lastSyncedHash: null, lastBackupAt: null } };
  }
  // Monetization + collaborations (added in v5).
  if (!Array.isArray(next.income)) next = { ...next, income: [] };
  if (!next.fxRates || typeof next.fxRates !== "object") next = { ...next, fxRates: {} };
  if (!Array.isArray(next.collaborations)) next = { ...next, collaborations: [] };
  if (typeof next.collabSeq !== "number") {
    const maxNum = (next.collaborations || []).reduce((m, c) => Math.max(m, c.number || 0), 0);
    next = { ...next, collabSeq: maxNum + 1 };
  }
  if (!Array.isArray(next.productions)) next = { ...next, productions: [] };
  if (typeof next.productionSeq !== "number") {
    const maxNum = (next.productions || []).reduce((m, p) => Math.max(m, p.number || 0), 0);
    next = { ...next, productionSeq: maxNum + 1 };
  }
  if (!Array.isArray(next.productionConcepts)) next = { ...next, productionConcepts: [] };
  if (!Array.isArray(next.productionContent)) next = { ...next, productionContent: [] };
  if (typeof next.productionContentSeq !== "number") {
    const maxNum = (next.productionContent || []).reduce((m, c) => Math.max(m, c.number || 0), 0);
    next = { ...next, productionContentSeq: maxNum + 1 };
  }
  if (!Array.isArray(next.productionPosts)) next = { ...next, productionPosts: [] };
  if (typeof next.productionPostSeq !== "number") {
    const maxNum = (next.productionPosts || []).reduce((m, p) => Math.max(m, p.number || 0), 0);
    next = { ...next, productionPostSeq: maxNum + 1 };
  }
  // Concept Lab: earlier builds stored lightweight concepts in their own slice.
  // Concepts are now full Productions flagged `isConcept`; fold any old ones in.
  if (Array.isArray(next.productionConcepts) && next.productionConcepts.length) {
    let seq = next.productionSeq ?? 1;
    const migrated = next.productionConcepts
      .filter((c) => !c.convertedProductionId)
      .map(
        (c) =>
          ({
            id: c.id,
            number: seq++,
            title: c.title,
            type: c.type || "other",
            status: "development",
            isConcept: true,
            currency: "USD",
            logline: c.note,
            tags: c.tags,
            crew: [],
            budgetLines: [],
            payments: [],
            locations: [],
            scenes: [],
            shots: [],
            shootDays: [],
            docs: [],
            createdAt: c.createdAt,
            updatedAt: c.updatedAt,
          }) as Production
      );
    next = {
      ...next,
      productions: [...migrated, ...(next.productions || [])],
      productionSeq: seq,
      productionConcepts: [],
    };
  }
  if (!Array.isArray(next.ideaProjects)) next = { ...next, ideaProjects: [] };
  if (typeof next.ideaSeq !== "number") {
    const maxNum = (next.ideaProjects || []).reduce((m, p) => Math.max(m, p.number || 0), 0);
    next = { ...next, ideaSeq: maxNum + 1 };
  }
  // The Sync (Google Drive) page was removed; redirect any persisted landing page.
  if ((next as any).page === "sync") next = { ...next, page: "dashboard" };
  // The Templates feature was removed; drop the legacy slice and redirect page.
  if ((next as any).templates !== undefined) {
    const clone = { ...next } as any;
    delete clone.templates;
    next = clone;
  }
  if ((next as any).page === "templates") next = { ...next, page: "content" };
  // Weekly check-in + reminders (added in v7).
  if (!Array.isArray(next.weeklyCheckItems)) {
    next = { ...next, weeklyCheckItems: defaultWeeklyItems() };
  }
  if (!next.weeklyCheckins || typeof next.weeklyCheckins !== "object") {
    next = { ...next, weeklyCheckins: {} };
  }
  if (!Array.isArray(next.reminders)) next = { ...next, reminders: [] };
  if (!next.contentStageFields || typeof next.contentStageFields !== "object") {
    next = { ...next, contentStageFields: defaultContentStageFields() };
  }
  if (!Array.isArray(next.seriesNames)) next = { ...next, seriesNames: [] };
  if (!next.seriesTemplates || typeof next.seriesTemplates !== "object") {
    next = { ...next, seriesTemplates: {} };
  }
  // Diary-style saved reflections + in-progress draft (added in v8).
  if (!Array.isArray(next.reflections)) next = { ...next, reflections: [] };
  if (!next.reflectionDraft || typeof next.reflectionDraft !== "object") {
    next = { ...next, reflectionDraft: {} };
  }
  // Launcher workspace (added with the app launcher).
  if (next.activeApp !== "creator" && next.activeApp !== "production") {
    next = { ...next, activeApp: DEFAULT_APP };
  }
  return next;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...seedState(),

      setPage: (page) =>
        set((s) => ({ page, activeApp: appForPage(page) ?? s.activeApp })),
      setActiveApp: (id) => set({ activeApp: id, page: appById(id).home }),
      setTheme: (theme) => set({ theme }),

      addPillar: (p) =>
        set((s) => ({ pillars: [...s.pillars, { ...p, id: uid() }] })),
      updatePillar: (id, patch) =>
        set((s) => ({
          pillars: s.pillars.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      removePillar: (id) =>
        set((s) => ({ pillars: s.pillars.filter((x) => x.id !== id) })),

      addPlatform: (name, icon, color) =>
        set((s) => ({
          platforms: [
            ...s.platforms,
            { id: uid(), name, icon, color, formats: [{ id: uid(), name: "Default" }] },
          ],
        })),
      updatePlatform: (id, patch) =>
        set((s) => ({
          platforms: s.platforms.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      removePlatform: (id) =>
        set((s) => ({ platforms: s.platforms.filter((x) => x.id !== id) })),
      addFormat: (platformId, name) =>
        set((s) => ({
          platforms: s.platforms.map((p) =>
            p.id === platformId
              ? { ...p, formats: [...p.formats, { id: uid(), name }] }
              : p
          ),
        })),
      removeFormat: (platformId, formatId) =>
        set((s) => ({
          platforms: s.platforms.map((p) =>
            p.id === platformId
              ? { ...p, formats: p.formats.filter((f) => f.id !== formatId) }
              : p
          ),
        })),

      addContent: (c) =>
        set((s) => ({
          contentSeq: (s.contentSeq ?? 1) + 1,
          content: [
            {
              priority: "medium" as ContentPriority,
              ...c,
              id: uid(),
              number: s.contentSeq ?? 1,
              boardOrder: -Date.now(), // newest sorts first until dragged
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...s.content,
          ],
        })),
      updateContent: (id, patch) =>
        set((s) => {
          const prev = s.content.find((x) => x.id === id);
          const content = s.content.map((x) =>
            x.id === id ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x
          );
          // Series items spawn their next episode the first time they're posted,
          // whether the transition comes from the board or an edited status here.
          const merged = prev ? { ...prev, ...patch } : undefined;
          if (
            merged &&
            merged.series &&
            patch.status === "posted" &&
            prev?.status !== "posted"
          ) {
            const seriesCount = s.content.filter((c) => c.series === merged.series).length;
            const next = seriesEpisode(
              merged,
              seriesCount,
              s.contentSeq ?? 1,
              s.seriesTemplates[merged.series]
            );
            return { content: [next, ...content], contentSeq: (s.contentSeq ?? 1) + 1 };
          }
          return { content };
        }),
      setContentStatus: (id, status) =>
        set((s) => {
          const item = s.content.find((x) => x.id === id);
          const content = s.content.map((x) =>
            x.id === id ? { ...x, status, updatedAt: new Date().toISOString() } : x
          );
          // When a series item is first posted, spawn the next episode so a
          // recurring series keeps rolling without manual re-entry.
          if (item && item.series && status === "posted" && item.status !== "posted") {
            const seriesCount = s.content.filter((c) => c.series === item.series).length;
            const next = seriesEpisode(
              item,
              seriesCount,
              s.contentSeq ?? 1,
              s.seriesTemplates[item.series]
            );
            return {
              content: [next, ...content],
              contentSeq: (s.contentSeq ?? 1) + 1,
            };
          }
          return { content };
        }),
      setContentPriority: (id, priority) =>
        set((s) => ({
          content: s.content.map((x) =>
            x.id === id
              ? { ...x, priority, updatedAt: new Date().toISOString() }
              : x
          ),
        })),
      setContentStageFields: (stage, fields) =>
        set((s) => ({
          contentStageFields: { ...s.contentStageFields, [stage]: fields },
        })),
      addSeries: (name) =>
        set((s) => {
          const n = name.trim();
          if (!n || s.seriesNames.includes(n)) return {};
          return { seriesNames: [...s.seriesNames, n] };
        }),
      removeSeries: (name) =>
        set((s) => {
          const { [name]: _drop, ...seriesTemplates } = s.seriesTemplates;
          return {
            seriesNames: s.seriesNames.filter((x) => x !== name),
            seriesTemplates,
            // Un-tag videos so the deleted series doesn't reappear from content;
            // the videos themselves are kept.
            content: s.content.map((c) =>
              c.series === name
                ? { ...c, series: undefined, updatedAt: new Date().toISOString() }
                : c
            ),
          };
        }),
      renameSeries: (oldName, newName) =>
        set((s) => {
          const to = newName.trim();
          if (!to || to === oldName) return {};
          const seriesNames = Array.from(
            new Set(s.seriesNames.map((n) => (n === oldName ? to : n)))
          );
          const seriesTemplates = { ...s.seriesTemplates };
          if (seriesTemplates[oldName]) {
            seriesTemplates[to] = seriesTemplates[oldName];
            delete seriesTemplates[oldName];
          }
          return {
            seriesNames,
            seriesTemplates,
            content: s.content.map((c) =>
              c.series === oldName
                ? { ...c, series: to, updatedAt: new Date().toISOString() }
                : c
            ),
          };
        }),
      setSeriesTemplate: (name, template) =>
        set((s) => ({
          seriesNames: s.seriesNames.includes(name) ? s.seriesNames : [...s.seriesNames, name],
          seriesTemplates: { ...s.seriesTemplates, [name]: template },
        })),
      moveSeriesEpisode: (name, id, dir) =>
        set((s) => {
          const eps = s.content
            .filter((c) => c.series === name)
            .sort(
              (a, b) =>
                (a.seriesOrder ?? Number.MAX_SAFE_INTEGER) -
                  (b.seriesOrder ?? Number.MAX_SAFE_INTEGER) ||
                (a.targetDate || a.createdAt).localeCompare(b.targetDate || b.createdAt)
            );
          const idx = eps.findIndex((e) => e.id === id);
          const j = idx + dir;
          if (idx < 0 || j < 0 || j >= eps.length) return {};
          const arr = [...eps];
          [arr[idx], arr[j]] = [arr[j], arr[idx]];
          const orderMap = new Map(arr.map((e, i) => [e.id, i]));
          return {
            content: s.content.map((c) =>
              orderMap.has(c.id) ? { ...c, seriesOrder: orderMap.get(c.id) } : c
            ),
          };
        }),
      applyBoard: (field, value, orderedIds) =>
        set((s) => {
          // Detect series items being dragged into the "Posted" column so the
          // next episode still spawns (same behavior as the Advance button).
          const newlyPosted =
            field === "status" && value === "posted"
              ? s.content.filter(
                  (x) =>
                    orderedIds.includes(x.id) && x.series && x.status !== "posted"
                )
              : [];

          const content = s.content.map((x) => {
            const idx = orderedIds.indexOf(x.id);
            if (idx === -1) return x;
            const changed = (x as any)[field] !== value || x.boardOrder !== idx;
            return changed
              ? {
                  ...x,
                  [field]: value,
                  boardOrder: idx,
                  updatedAt: new Date().toISOString(),
                }
              : x;
          });

          if (newlyPosted.length === 0) return { content };

          let seq = s.contentSeq ?? 1;
          const spawned: ContentItem[] = newlyPosted.map((item) => {
            const seriesCount = s.content.filter((c) => c.series === item.series).length;
            return seriesEpisode(item, seriesCount, seq++, s.seriesTemplates[item.series as string]);
          });
          return { content: [...spawned, ...content], contentSeq: seq };
        }),
      removeContent: (id) =>
        set((s) => ({ content: s.content.filter((x) => x.id !== id) })),
      duplicateContent: (id) => {
        const src = get().content.find((x) => x.id === id);
        if (!src) return undefined;
        const newId = uid();
        const now = new Date().toISOString();
        set((s) => ({
          contentSeq: (s.contentSeq ?? 1) + 1,
          content: [
            {
              ...src,
              id: newId,
              number: s.contentSeq ?? 1,
              title: `${src.title} (copy)`,
              series: undefined, // a copy shouldn't inherit series auto-spawning
              boardOrder: -Date.now(),
              createdAt: now,
              updatedAt: now,
            },
            ...s.content,
          ],
        }));
        return newId;
      },

      addPost: (p) => set((s) => ({ posts: [{ ...p, id: uid() }, ...s.posts] })),
      removePost: (id) =>
        set((s) => ({ posts: s.posts.filter((x) => x.id !== id) })),

      addKpi: (k) => set((s) => ({ kpiLog: [...s.kpiLog, { ...k, id: uid() }] })),

      setCheckin: (date, patch) =>
        set((s) => ({
          checkins: {
            ...s.checkins,
            [date]: { ...emptyCheckin, ...s.checkins[date], ...patch },
          },
        })),

      addWeeklyItem: (label) =>
        set((s) => ({
          weeklyCheckItems: [...s.weeklyCheckItems, { id: uid(), label }],
        })),
      updateWeeklyItem: (id, label) =>
        set((s) => ({
          weeklyCheckItems: s.weeklyCheckItems.map((x) =>
            x.id === id ? { ...x, label } : x
          ),
        })),
      removeWeeklyItem: (id) =>
        set((s) => {
          // Drop the item and clear its recorded progress across all weeks.
          const weeklyCheckins: Record<string, Record<string, boolean>> = {};
          for (const [week, map] of Object.entries(s.weeklyCheckins)) {
            const { [id]: _drop, ...rest } = map;
            weeklyCheckins[week] = rest;
          }
          return {
            weeklyCheckItems: s.weeklyCheckItems.filter((x) => x.id !== id),
            weeklyCheckins,
          };
        }),
      toggleWeeklyCheckin: (weekKey, itemId) =>
        set((s) => {
          const week = s.weeklyCheckins[weekKey] || {};
          return {
            weeklyCheckins: {
              ...s.weeklyCheckins,
              [weekKey]: { ...week, [itemId]: !week[itemId] },
            },
          };
        }),

      addReminder: (r) =>
        set((s) => ({
          reminders: [
            { id: uid(), text: r.text, date: r.date, done: false, createdAt: new Date().toISOString() },
            ...s.reminders,
          ],
        })),
      updateReminder: (id, patch) =>
        set((s) => ({
          reminders: s.reminders.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      toggleReminder: (id) =>
        set((s) => ({
          reminders: s.reminders.map((x) => (x.id === id ? { ...x, done: !x.done } : x)),
        })),
      removeReminder: (id) =>
        set((s) => ({ reminders: s.reminders.filter((x) => x.id !== id) })),

      addGoal: (g) =>
        set((s) => ({
          goals: [
            ...s.goals,
            { ...g, id: uid(), createdAt: new Date().toISOString() },
          ],
        })),
      updateGoal: (id, patch) =>
        set((s) => ({
          goals: s.goals.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      removeGoal: (id) =>
        set((s) => ({ goals: s.goals.filter((x) => x.id !== id) })),

      addIdea: (text, pillarId) =>
        set((s) => ({
          ideas: [
            { id: uid(), text, pillarId, createdAt: new Date().toISOString() },
            ...s.ideas,
          ],
        })),
      removeIdea: (id) =>
        set((s) => ({ ideas: s.ideas.filter((x) => x.id !== id) })),
      promoteIdea: (id) =>
        set((s) => {
          const idea = s.ideas.find((x) => x.id === id);
          if (!idea) return {};
          const pillarId = idea.pillarId || s.pillars[0]?.id || "";
          // Prefer Instagram/Reel when present, but fall back to whatever
          // platform/format actually exists so promoted ideas never carry a
          // dangling platform id (platforms are user-editable).
          const platformObj =
            s.platforms.find((p) => p.id === "instagram") || s.platforms[0];
          const platform = platformObj?.id || "";
          const format =
            platformObj?.formats.find((f) => f.id === "reel")?.id ||
            platformObj?.formats[0]?.id ||
            "";
          const item: ContentItem = {
            id: uid(),
            number: s.contentSeq ?? 1,
            title: idea.text,
            pillarId,
            platform,
            format,
            status: "idea",
            priority: "medium",
            boardOrder: -Date.now(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          return {
            contentSeq: (s.contentSeq ?? 1) + 1,
            content: [item, ...s.content],
            ideas: s.ideas.filter((x) => x.id !== id),
          };
        }),

      setReflectionQuestions: (qs) => set({ reflectionQuestions: qs }),
      setReflectionAnswer: (weekKey, idx, answer) =>
        set((s) => ({
          reflectionLog: {
            ...s.reflectionLog,
            [weekKey]: { ...s.reflectionLog[weekKey], [idx]: answer },
          },
        })),
      setReflectionDraft: (idx, answer) =>
        set((s) => ({
          reflectionDraft: { ...s.reflectionDraft, [idx]: answer },
        })),
      clearReflectionDraft: () => set({ reflectionDraft: {} }),
      saveReflection: (mood) => {
        const s = get();
        // Snapshot only answered prompts so the diary stays clean.
        const items = s.reflectionQuestions
          .map((question, i) => ({ question, answer: (s.reflectionDraft[i] || "").trim() }))
          .filter((it) => it.answer.length > 0);
        if (items.length === 0) return false;
        const entry: ReflectionEntry = {
          id: uid(),
          createdAt: new Date().toISOString(),
          mood,
          items,
        };
        set({ reflections: [entry, ...s.reflections], reflectionDraft: {} });
        return true;
      },
      removeReflection: (id) =>
        set((s) => ({ reflections: s.reflections.filter((r) => r.id !== id) })),

      addSavedPlace: (snap) =>
        set((s) => {
          const key = (d: DestinationSnapshot) =>
            `${d.location.name}|${d.location.countryCode}`;
          const without = s.savedPlaces.filter((d) => key(d) !== key(snap));
          return { savedPlaces: [snap, ...without] };
        }),
      removeSavedPlace: (index) =>
        set((s) => ({
          savedPlaces: s.savedPlaces.filter((_, i) => i !== index),
        })),

      addTrip: (t) => {
        const id = uid();
        set((s) => ({
          tripSeq: (s.tripSeq ?? 1) + 1,
          trips: [
            {
              status: "planning",
              travelers: [],
              currency: "USD",
              destinations: [],
              packing: [],
              bookings: [],
              itinerary: [],
              budget: { plannedTotal: 0, lines: [], expenses: [] },
              docs: [],
              tags: [],
              ...t,
              id,
              number: s.tripSeq ?? 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as Trip,
            ...s.trips,
          ],
        }));
        return id;
      },
      updateTrip: (id, patch) =>
        set((s) => ({
          trips: s.trips.map((t) =>
            t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
          ),
        })),
      removeTrip: (id) => set((s) => ({ trips: s.trips.filter((t) => t.id !== id) })),
      duplicateTrip: (id) => {
        const src = get().trips.find((t) => t.id === id);
        if (!src) return undefined;
        const newId = uid();
        set((s) => ({
          tripSeq: (s.tripSeq ?? 1) + 1,
          trips: [
            {
              ...src,
              id: newId,
              number: s.tripSeq ?? 1,
              title: `${src.title} (copy)`,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...s.trips,
          ],
        }));
        return newId;
      },
      exportTrip: (id) => {
        const trip = get().trips.find((t) => t.id === id);
        if (!trip) return;
        const payload = { type: "creator-os-trip", exportedAt: new Date().toISOString(), trip };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const safe = trip.title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "trip";
        a.download = `trip_${safe}.json`;
        a.click();
        URL.revokeObjectURL(url);
      },
      importTrip: (data) => {
        const raw: any = data && typeof data === "object" ? (data as any) : {};
        const trip: any = raw.trip && typeof raw.trip === "object" ? raw.trip : raw;
        if (!trip || typeof trip.title !== "string") return undefined;
        const newId = uid();
        let assignedNumber = 0;
        set((s) => {
          assignedNumber = s.tripSeq ?? 1;
          const normalized: Trip = {
            status: "planning",
            travelers: [],
            currency: "USD",
            destinations: [],
            packing: [],
            bookings: [],
            itinerary: [],
            budget: { plannedTotal: 0, lines: [], expenses: [] },
            docs: [],
            tags: [],
            ...trip,
            id: newId,
            number: assignedNumber,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          return { tripSeq: assignedNumber + 1, trips: [normalized, ...s.trips] };
        });
        return newId;
      },

      addEvent: (e) => {
        const id = uid();
        set((s) => ({
          calendarSeq: (s.calendarSeq ?? 1) + 1,
          calendar: [
            ...s.calendar,
            {
              source: "manual" as CalendarEvent["source"],
              ...e,
              id,
              number: s.calendarSeq ?? 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
        }));
        return id;
      },
      updateEvent: (id, patch) =>
        set((s) => ({
          calendar: s.calendar.map((x) =>
            x.id === id
              ? { ...x, ...patch, updatedAt: new Date().toISOString() }
              : x
          ),
        })),
      removeEvent: (id) =>
        set((s) => ({ calendar: s.calendar.filter((x) => x.id !== id) })),
      moveEvent: (id, start, end) =>
        set((s) => ({
          calendar: s.calendar.map((x) =>
            x.id === id
              ? { ...x, start, end, updatedAt: new Date().toISOString() }
              : x
          ),
        })),
      detachEvent: (id) =>
        set((s) => ({
          calendar: s.calendar.map((x) =>
            x.id === id
              ? { ...x, source: "manual", autoKey: undefined, updatedAt: new Date().toISOString() }
              : x
          ),
        })),
      duplicateEvent: (id) => {
        const src = get().calendar.find((x) => x.id === id);
        if (!src) return undefined;
        const newId = uid();
        set((s) => ({
          calendarSeq: (s.calendarSeq ?? 1) + 1,
          calendar: [
            ...s.calendar,
            {
              ...src,
              id: newId,
              number: s.calendarSeq ?? 1,
              title: `${src.title} (copy)`,
              source: "manual",
              autoKey: undefined,
              seriesId: undefined,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
        }));
        return newId;
      },
      // Idempotently reconcile auto-generated events from posts + content.
      // Manual events are never touched; orphaned auto events are removed.
      syncAutoEvents: () =>
        set((s) => {
          const desired = new Map<string, Omit<CalendarEvent, "id" | "number" | "createdAt" | "updatedAt">>();
          for (const p of s.posts) {
            if (!p.publishedAt) continue;
            const key = `post:${p.id}`;
            const start = `${p.publishedAt}T00:00:00`;
            desired.set(key, {
              title: p.title,
              kind: "content",
              start,
              end: start,
              allDay: true,
              source: "auto",
              autoKey: key,
              pillarId: p.pillarId,
              links: { postId: p.id },
            });
          }
          for (const c of s.content) {
            if (!c.targetDate) continue;
            const key = `content:${c.id}`;
            const start = `${c.targetDate}T00:00:00`;
            desired.set(key, {
              title: c.title,
              kind: c.status === "posted" ? "content" : "task",
              start,
              end: start,
              allDay: true,
              source: "auto",
              autoKey: key,
              pillarId: c.pillarId,
              links: { contentId: c.id },
            });
          }
          // Trips: the trip date range + each scheduled itinerary item.
          const pad2 = (n: number) => String(n).padStart(2, "0");
          for (const trip of s.trips) {
            if (trip.startDate) {
              const key = `trip:${trip.id}`;
              desired.set(key, {
                title: `${trip.emoji || "✈️"} ${trip.title}`,
                kind: "event",
                start: `${trip.startDate}T00:00:00`,
                end: `${trip.endDate || trip.startDate}T00:00:00`,
                allDay: true,
                source: "auto",
                autoKey: key,
                color: trip.color,
                links: { tripId: trip.id },
              });
            }
            // Itinerary items only surface on the calendar once the trip is
            // anchored to a start date (dayIndex 1 = the start date).
            if (!trip.startDate) continue;
            const tripStartMs = new Date(`${trip.startDate}T00:00:00`).getTime();
            for (const it of trip.itinerary) {
              if (typeof it.dayIndex !== "number" || it.dayIndex < 1) continue;
              const dayDate = new Date(tripStartMs + (it.dayIndex - 1) * 86400000)
                .toISOString()
                .slice(0, 10);
              const key = `itin:${it.id}`;
              let start = `${dayDate}T00:00:00`;
              let end = start;
              if (it.time) {
                const [hh, mm] = it.time.split(":").map(Number);
                const endMin = Math.min(23 * 60 + 59, hh * 60 + mm + 60);
                start = `${dayDate}T${it.time}:00`;
                end = `${dayDate}T${pad2(Math.floor(endMin / 60))}:${pad2(endMin % 60)}:00`;
              }
              desired.set(key, {
                title: it.title || "Itinerary item",
                kind: "event",
                start,
                end,
                allDay: !it.time,
                source: "auto",
                autoKey: key,
                links: { tripId: trip.id },
              });
            }
          }

          // Collaborations: overall deadline, each deliverable due date, and
          // each payment due date surface on the calendar as tasks.
          for (const collab of s.collaborations) {
            if (collab.status === "archived") continue;
            if (collab.dueDate) {
              const key = `collab:${collab.id}`;
              const start = `${collab.dueDate}T00:00:00`;
              desired.set(key, {
                title: `🤝 ${collab.brand}${collab.campaign ? ` — ${collab.campaign}` : ""} due`,
                kind: "task",
                start,
                end: start,
                allDay: true,
                source: "auto",
                autoKey: key,
                pillarId: collab.pillarId,
                links: { collabId: collab.id },
              });
            }
            for (const d of collab.deliverables) {
              if (!d.dueDate || d.status === "done") continue;
              const key = `collabdeli:${d.id}`;
              const start = `${d.dueDate}T00:00:00`;
              desired.set(key, {
                title: `🤝 ${collab.brand}: ${d.title}`,
                kind: "task",
                start,
                end: start,
                allDay: true,
                source: "auto",
                autoKey: key,
                pillarId: collab.pillarId,
                links: { collabId: collab.id },
              });
            }
            for (const p of collab.payments) {
              if (!p.dueDate || p.status === "paid") continue;
              const key = `collabpay:${p.id}`;
              const start = `${p.dueDate}T00:00:00`;
              desired.set(key, {
                title: `💰 ${collab.brand}: ${p.label} (${p.currency} ${p.amount})`,
                kind: "task",
                start,
                end: start,
                allDay: true,
                source: "auto",
                autoKey: key,
                pillarId: collab.pillarId,
                links: { collabId: collab.id },
              });
            }
          }

          // Productions: each shoot day surfaces on the calendar (main + the
          // project's own calendar), tagged with productionId so per-project and
          // overall production calendars can filter on it.
          for (const prod of s.productions) {
            if (prod.status === "archived" || prod.isConcept) continue;
            const daysSorted = [...prod.shootDays]
              .filter((d) => d.date)
              .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
            daysSorted.forEach((d, i) => {
              const key = `shoot:${d.id}`;
              const dateStr = d.date as string;
              let start = `${dateStr}T00:00:00`;
              let end = start;
              let allDay = true;
              if (d.callTime) {
                start = `${dateStr}T${d.callTime}:00`;
                end = `${dateStr}T${d.wrapTime || d.callTime}:00`;
                allDay = false;
              }
              desired.set(key, {
                title: `🎬 ${prod.title} — Day ${i + 1}`,
                kind: "content",
                start,
                end,
                allDay,
                source: "auto",
                autoKey: key,
                color: prod.color,
                productionId: prod.id,
                links: {},
              });
            });
          }

          const now = new Date().toISOString();
          let seq = s.calendarSeq ?? 1;
          const existingAuto = new Map(
            s.calendar
              .filter((e) => e.source === "auto" && e.autoKey)
              .map((e) => [e.autoKey as string, e])
          );
          const manual = s.calendar.filter((e) => e.source !== "auto");
          const nextAuto: CalendarEvent[] = [];

          desired.forEach((d, key) => {
            const ex = existingAuto.get(key);
            if (ex) {
              const changed =
                ex.title !== d.title ||
                ex.start !== d.start ||
                ex.end !== d.end ||
                ex.kind !== d.kind;
              nextAuto.push({
                ...ex,
                title: d.title,
                kind: d.kind,
                start: d.start,
                end: d.end,
                allDay: d.allDay,
                pillarId: d.pillarId,
                color: d.color,
                productionId: d.productionId,
                links: d.links,
                updatedAt: changed ? now : ex.updatedAt,
              });
            } else {
              nextAuto.push({
                ...d,
                id: uid(),
                number: seq++,
                createdAt: now,
                updatedAt: now,
              });
            }
          });

          return { calendar: [...manual, ...nextAuto], calendarSeq: seq };
        }),
      exportCalendar: () => {
        const s = get();
        const payload = {
          profile: currentUser(),
          exportedAt: new Date().toISOString(),
          calendar: s.calendar,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `calendar_${currentUser()}.json`;
        a.click();
        URL.revokeObjectURL(url);
      },
      importCalendar: (events) =>
        set((s) => {
          const maxNum = events.reduce((m, e) => Math.max(m, e.number || 0), 0);
          return {
            calendar: events,
            calendarSeq: Math.max(s.calendarSeq ?? 1, maxNum + 1),
          };
        }),

      // ---- Social integrations ----
      setIntegrationsRange: (rangeDays) =>
        set((s) => ({ integrations: { ...s.integrations, rangeDays } })),
      addYtChannel: (data) =>
        set((s) => {
          const without = s.integrations.youtube.filter(
            (c) => c.channel.channelId !== data.channel.channelId
          );
          return { integrations: { ...s.integrations, youtube: [...without, data] } };
        }),
      removeYtChannel: (channelId) =>
        set((s) => ({
          integrations: {
            ...s.integrations,
            youtube: s.integrations.youtube.filter((c) => c.channel.channelId !== channelId),
          },
        })),
      setYtChannelData: (channelId, patch) =>
        set((s) => ({
          integrations: {
            ...s.integrations,
            youtube: s.integrations.youtube.map((c) =>
              c.channel.channelId === channelId ? { ...c, ...patch } : c
            ),
          },
        })),
      pushYtSnapshot: (channelId, snap) =>
        set((s) => ({
          integrations: {
            ...s.integrations,
            youtube: s.integrations.youtube.map((c) =>
              c.channel.channelId === channelId
                ? {
                    ...c,
                    snapshots: [
                      ...c.snapshots.filter((x) => x.date !== snap.date),
                      snap,
                    ].sort((a, b) => a.date.localeCompare(b.date)),
                  }
                : c
            ),
          },
        })),
      addIgAccount: (data) =>
        set((s) => {
          const without = s.integrations.instagram.filter(
            (a) => a.account.igUserId !== data.account.igUserId
          );
          return { integrations: { ...s.integrations, instagram: [...without, data] } };
        }),
      removeIgAccount: (igUserId) =>
        set((s) => ({
          integrations: {
            ...s.integrations,
            instagram: s.integrations.instagram.filter((a) => a.account.igUserId !== igUserId),
          },
        })),
      setIgAccountData: (igUserId, patch) =>
        set((s) => ({
          integrations: {
            ...s.integrations,
            instagram: s.integrations.instagram.map((a) =>
              a.account.igUserId === igUserId ? { ...a, ...patch } : a
            ),
          },
        })),
      pushIgSnapshot: (igUserId, snap) =>
        set((s) => ({
          integrations: {
            ...s.integrations,
            instagram: s.integrations.instagram.map((a) =>
              a.account.igUserId === igUserId
                ? {
                    ...a,
                    snapshots: [
                      ...a.snapshots.filter((x) => x.date !== snap.date),
                      snap,
                    ].sort((x, y) => x.date.localeCompare(y.date)),
                  }
                : a
            ),
          },
        })),

      // ---- Monetization ----
      addIncome: (e) =>
        set((s) => ({
          income: [
            { ...e, id: uid(), createdAt: new Date().toISOString() },
            ...s.income,
          ],
        })),
      updateIncome: (id, patch) =>
        set((s) => ({
          income: s.income.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      removeIncome: (id) =>
        set((s) => ({ income: s.income.filter((x) => x.id !== id) })),
      setFxRate: (code, rate) =>
        set((s) => {
          const fxRates = { ...s.fxRates };
          if (!rate || rate <= 0) delete fxRates[code];
          else fxRates[code] = rate;
          return { fxRates };
        }),

      // ---- Collaborations ----
      addCollab: (c) => {
        const id = uid();
        set((s) => ({
          collabSeq: (s.collabSeq ?? 1) + 1,
          collaborations: [
            {
              status: "lead",
              value: 0,
              currency: "USD",
              deliverables: [],
              payments: [],
              tags: [],
              ...c,
              id,
              number: s.collabSeq ?? 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as Collaboration,
            ...s.collaborations,
          ],
        }));
        return id;
      },
      updateCollab: (id, patch) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
          ),
        })),
      removeCollab: (id) =>
        set((s) => ({ collaborations: s.collaborations.filter((c) => c.id !== id) })),
      addDeliverable: (collabId, d) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === collabId
              ? {
                  ...c,
                  deliverables: [...c.deliverables, { ...d, id: uid() }],
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        })),
      updateDeliverable: (collabId, deliverableId, patch) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === collabId
              ? {
                  ...c,
                  deliverables: c.deliverables.map((d) =>
                    d.id === deliverableId ? { ...d, ...patch } : d
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        })),
      removeDeliverable: (collabId, deliverableId) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === collabId
              ? {
                  ...c,
                  deliverables: c.deliverables.filter((d) => d.id !== deliverableId),
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        })),
      addPayment: (collabId, p) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === collabId
              ? {
                  ...c,
                  payments: [...c.payments, { ...p, id: uid() }],
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        })),
      updatePayment: (collabId, paymentId, patch) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === collabId
              ? {
                  ...c,
                  payments: c.payments.map((p) =>
                    p.id === paymentId ? { ...p, ...patch } : p
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        })),
      removePayment: (collabId, paymentId) =>
        set((s) => ({
          collaborations: s.collaborations.map((c) =>
            c.id === collabId
              ? {
                  ...c,
                  payments: c.payments.filter((p) => p.id !== paymentId),
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        })),

      // ---- Production Studio ----
      // Nested collections (crew, scenes, shots, days, …) are edited by passing
      // the whole updated array through updateProduction — keeps the store small.
      addProduction: (p) => {
        const id = uid();
        set((s) => ({
          productionSeq: (s.productionSeq ?? 1) + 1,
          productions: [
            {
              type: "film",
              status: "development",
              currency: "USD",
              crew: [],
              budgetLines: [],
              payments: [],
              locations: [],
              scenes: [],
              shots: [],
              shootDays: [],
              docs: [],
              tags: [],
              ...p,
              id,
              number: s.productionSeq ?? 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as Production,
            ...s.productions,
          ],
        }));
        return id;
      },
      updateProduction: (id, patch) =>
        set((s) => ({
          productions: s.productions.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
          ),
        })),
      removeProduction: (id) =>
        set((s) => ({ productions: s.productions.filter((p) => p.id !== id) })),
      duplicateProduction: (id) => {
        const src = get().productions.find((p) => p.id === id);
        if (!src) return undefined;
        const newId = uid();
        set((s) => ({
          productionSeq: (s.productionSeq ?? 1) + 1,
          productions: [
            {
              ...src,
              id: newId,
              number: s.productionSeq ?? 1,
              title: `${src.title} (copy)`,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...s.productions,
          ],
        }));
        return newId;
      },

      // ---- Production Studio: own content pipeline + posts ----
      addProdContent: (c) => {
        const id = uid();
        set((s) => ({
          productionContentSeq: (s.productionContentSeq ?? 1) + 1,
          productionContent: [
            {
              pillarId: "",
              status: "idea" as ContentStatus,
              priority: "medium" as ContentPriority,
              ...c,
              id,
              number: s.productionContentSeq ?? 1,
              boardOrder: -Date.now(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as ContentItem,
            ...s.productionContent,
          ],
        }));
        return id;
      },
      updateProdContent: (id, patch) =>
        set((s) => ({
          productionContent: s.productionContent.map((c) =>
            c.id === id ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
          ),
        })),
      removeProdContent: (id) =>
        set((s) => ({
          productionContent: s.productionContent.filter((c) => c.id !== id),
        })),
      duplicateProdContent: (id) => {
        const src = get().productionContent.find((c) => c.id === id);
        if (!src) return undefined;
        const newId = uid();
        set((s) => ({
          productionContentSeq: (s.productionContentSeq ?? 1) + 1,
          productionContent: [
            {
              ...src,
              id: newId,
              number: s.productionContentSeq ?? 1,
              title: `${src.title} (copy)`,
              boardOrder: -Date.now(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...s.productionContent,
          ],
        }));
        return newId;
      },
      applyProdBoard: (status, orderedIds) =>
        set((s) => {
          const order = new Map(orderedIds.map((cid, i) => [cid, i]));
          return {
            productionContent: s.productionContent.map((c) =>
              order.has(c.id)
                ? {
                    ...c,
                    status,
                    boardOrder: order.get(c.id),
                    updatedAt: new Date().toISOString(),
                  }
                : c
            ),
          };
        }),
      addProdPost: (p) => {
        const id = uid();
        set((s) => ({
          productionPostSeq: (s.productionPostSeq ?? 1) + 1,
          productionPosts: [
            {
              publishedAt: new Date().toISOString().slice(0, 10),
              kpis: { views: 0, likes: 0, comments: 0, shares: 0, saves: 0, reach: 0 },
              ...p,
              id,
              number: s.productionPostSeq ?? 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as ProductionPost,
            ...s.productionPosts,
          ],
        }));
        return id;
      },
      updateProdPost: (id, patch) =>
        set((s) => ({
          productionPosts: s.productionPosts.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
          ),
        })),
      removeProdPost: (id) =>
        set((s) => ({
          productionPosts: s.productionPosts.filter((p) => p.id !== id),
        })),

      // ---- Idea Corner ----
      // Nested collections are edited by passing whole arrays through
      // updateIdeaProject — same lightweight pattern as productions.
      addIdeaProject: (p) => {
        const id = uid();
        set((s) => ({
          ideaSeq: (s.ideaSeq ?? 1) + 1,
          ideaProjects: [
            {
              category: "business",
              stage: "spark",
              currency: "USD",
              tags: [],
              personas: [],
              market: {},
              competitors: [],
              swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
              advantages: [],
              risks: [],
              budgetLines: [],
              financials: {},
              milestones: [],
              validation: [],
              tasks: [],
              links: [],
              ...p,
              id,
              number: s.ideaSeq ?? 1,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            } as IdeaProject,
            ...s.ideaProjects,
          ],
        }));
        return id;
      },
      updateIdeaProject: (id, patch) =>
        set((s) => ({
          ideaProjects: s.ideaProjects.map((p) =>
            p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
          ),
        })),
      removeIdeaProject: (id) =>
        set((s) => ({ ideaProjects: s.ideaProjects.filter((p) => p.id !== id) })),
      duplicateIdeaProject: (id) => {
        const src = get().ideaProjects.find((p) => p.id === id);
        if (!src) return undefined;
        const newId = uid();
        set((s) => ({
          ideaSeq: (s.ideaSeq ?? 1) + 1,
          ideaProjects: [
            {
              ...src,
              id: newId,
              number: s.ideaSeq ?? 1,
              title: `${src.title} (copy)`,
              linkedProductionId: undefined,
              linkedContentIds: undefined,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
            ...s.ideaProjects,
          ],
        }));
        return newId;
      },
      convertIdeaToProduction: (id) => {
        const idea = get().ideaProjects.find((p) => p.id === id);
        if (!idea) return undefined;
        const prodId = get().addProduction({
          title: idea.title,
          type: idea.category === "series" ? "web_series" : "other",
          status: "development",
          currency: idea.currency || "USD",
          emoji: idea.emoji,
          color: idea.color,
          logline: idea.oneLiner,
          synopsis: [idea.problem, idea.solution].filter(Boolean).join("\n\n") || undefined,
          tags: idea.tags,
          budgetLines: idea.budgetLines.map((b) => ({
            id: uid(),
            category: b.category,
            planned: b.amount,
          })),
        });
        get().updateIdeaProject(id, { linkedProductionId: prodId, stage: "building" });
        return prodId;
      },
      convertIdeaToContent: (id) => {
        const idea = get().ideaProjects.find((p) => p.id === id);
        if (!idea) return undefined;
        const newId = uid();
        set((s) => {
          const platform = s.platforms[0];
          return {
            contentSeq: (s.contentSeq ?? 1) + 1,
            content: [
              {
                id: newId,
                number: s.contentSeq ?? 1,
                title: idea.title,
                pillarId: s.pillars[0]?.id ?? "",
                platform: platform?.id ?? "",
                format: platform?.formats[0]?.id ?? "",
                status: "idea" as ContentStatus,
                priority: "medium" as ContentPriority,
                notes: idea.oneLiner,
                boardOrder: -Date.now(),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
              ...s.content,
            ],
            ideaProjects: s.ideaProjects.map((p) =>
              p.id === id
                ? {
                    ...p,
                    linkedContentIds: [...(p.linkedContentIds || []), newId],
                    updatedAt: new Date().toISOString(),
                  }
                : p
            ),
          };
        });
        return newId;
      },

      switchUser: (userId) => {
        setCurrentUser(userId);
        const raw = activeStorage.getItem("");
        let data: Partial<AppState> | undefined;
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            data = parsed?.state ?? parsed;
          } catch {
            data = undefined;
          }
        }
        set(ensureDefaults({ ...seedState(), ...(data || {}) }));
      },
      importState: (incoming, opts) => {
        const cur = get();
        const prevHash = cur.syncMeta?.lastSyncedHash ?? null;
        const merged = ensureDefaults({ ...seedState(), ...incoming }) as AppState;
        // Per-device UI state (which tab/app you're on, theme, in-progress
        // reflection draft) is never driven by the cloud — preserve the current
        // values so a background pull can't bounce you to an old tab/app.
        merged.page = cur.page;
        merged.activeApp = cur.activeApp;
        merged.theme = cur.theme;
        merged.reflectionDraft = cur.reflectionDraft;
        if (opts?.markSynced === false) {
          // Restore/import that should be treated as an unsynced local change
          // (e.g. Google Drive restore) — keep the previous synced hash so the
          // store is dirty and gets pushed to the cloud.
          merged.syncMeta = { ...merged.syncMeta, lastSyncedHash: prevHash };
        } else {
          merged.syncMeta = { ...merged.syncMeta, lastSyncedHash: dataFingerprint(merged) };
        }
        set(merged);
      },
      exportState: (): AppState => {
        const s = get();
        return {
          pillars: s.pillars,
          platforms: s.platforms,
          content: s.content,
          contentSeq: s.contentSeq,
          seriesNames: s.seriesNames,
          seriesTemplates: s.seriesTemplates,
          contentStageFields: s.contentStageFields,
          posts: s.posts,
          kpiLog: s.kpiLog,
          checkins: s.checkins,
          weeklyCheckItems: s.weeklyCheckItems,
          weeklyCheckins: s.weeklyCheckins,
          reminders: s.reminders,
          goals: s.goals,
          ideas: s.ideas,
          reflectionQuestions: s.reflectionQuestions,
          reflectionLog: s.reflectionLog,
          reflections: s.reflections,
          reflectionDraft: s.reflectionDraft,
          savedPlaces: s.savedPlaces,
          trips: s.trips,
          tripSeq: s.tripSeq,
          calendar: s.calendar,
          calendarSeq: s.calendarSeq,
          integrations: s.integrations,
          income: s.income,
          fxRates: s.fxRates,
          collaborations: s.collaborations,
          collabSeq: s.collabSeq,
          productions: s.productions,
          productionSeq: s.productionSeq,
          productionConcepts: s.productionConcepts,
          productionContent: s.productionContent,
          productionContentSeq: s.productionContentSeq,
          productionPosts: s.productionPosts,
          productionPostSeq: s.productionPostSeq,
          ideaProjects: s.ideaProjects,
          ideaSeq: s.ideaSeq,
          syncMeta: s.syncMeta,
          page: s.page,
          activeApp: s.activeApp,
          theme: s.theme,
        };
      },
      markSynced: (hash) =>
        set((s) => ({
          syncMeta: {
            ...s.syncMeta,
            lastBackupAt: new Date().toISOString(),
            lastSyncedHash: hash ?? dataFingerprint(s as AppState),
          },
        })),

      resetAll: () => set({ ...seedState() }),
    }),
    {
      name: "creator-os-active",
      version: 10,
      storage: createJSONStorage(() => activeStorage),
      // Older builds computed the sync fingerprint inconsistently, leaving the
      // stored lastSyncedHash out of sync with the current formula. Recompute it
      // on rehydration so the device isn't wrongly flagged "dirty" (which would
      // block pulling newer cloud data).
      migrate: (persisted: any) => {
        const merged = ensureDefaults(persisted || {}) as AppState;
        try {
          merged.syncMeta = { ...merged.syncMeta, lastSyncedHash: dataFingerprint(merged) };
        } catch {
          /* ignore */
        }
        return merged;
      },
      partialize: (s) => ({
        pillars: s.pillars,
        platforms: s.platforms,
        content: s.content,
        contentSeq: s.contentSeq,
        seriesNames: s.seriesNames,
        seriesTemplates: s.seriesTemplates,
        contentStageFields: s.contentStageFields,
        posts: s.posts,
        kpiLog: s.kpiLog,
        checkins: s.checkins,
        weeklyCheckItems: s.weeklyCheckItems,
        weeklyCheckins: s.weeklyCheckins,
        reminders: s.reminders,
        goals: s.goals,
        ideas: s.ideas,
        reflectionQuestions: s.reflectionQuestions,
        reflectionLog: s.reflectionLog,
        reflections: s.reflections,
        reflectionDraft: s.reflectionDraft,
        savedPlaces: s.savedPlaces,
        trips: s.trips,
        tripSeq: s.tripSeq,
        calendar: s.calendar,
        calendarSeq: s.calendarSeq,
        integrations: s.integrations,
        income: s.income,
        fxRates: s.fxRates,
        collaborations: s.collaborations,
        collabSeq: s.collabSeq,
        productions: s.productions,
        productionSeq: s.productionSeq,
        productionConcepts: s.productionConcepts,
        productionContent: s.productionContent,
        productionContentSeq: s.productionContentSeq,
        productionPosts: s.productionPosts,
        productionPostSeq: s.productionPostSeq,
        ideaProjects: s.ideaProjects,
        ideaSeq: s.ideaSeq,
        syncMeta: s.syncMeta,
        page: s.page,
        activeApp: s.activeApp,
        theme: s.theme,
      }),
    }
  )
);

// Fingerprint of the syncable data (excludes navigation/theme/sync bookkeeping),
// so switching pages or toggling the theme never counts as an unsaved change.
// IMPORTANT: build the hash from an explicit, fixed set/order of data fields so
// it's identical whether computed from the full store (useIsDirty) or from an
// exportState() payload (flush). Otherwise key ordering differs and the device
// looks permanently "dirty", which blocks pulling fresh cloud data on refresh.
export function dataFingerprint(s: AppState): string {
  const rest = {
    pillars: s.pillars,
    platforms: s.platforms,
    content: s.content,
    contentSeq: s.contentSeq,
    seriesNames: s.seriesNames,
    seriesTemplates: s.seriesTemplates,
    contentStageFields: s.contentStageFields,
    posts: s.posts,
    kpiLog: s.kpiLog,
    checkins: s.checkins,
    weeklyCheckItems: s.weeklyCheckItems,
    weeklyCheckins: s.weeklyCheckins,
    reminders: s.reminders,
    goals: s.goals,
    ideas: s.ideas,
    reflectionQuestions: s.reflectionQuestions,
    reflectionLog: s.reflectionLog,
    reflections: s.reflections,
    // reflectionDraft is intentionally excluded: it's transient per-device
    // scratch text, so typing in the reflection editor must not mark the whole
    // app "dirty" and trigger a cloud push on every keystroke.
    savedPlaces: s.savedPlaces,
    trips: s.trips,
    tripSeq: s.tripSeq,
    calendar: s.calendar,
    calendarSeq: s.calendarSeq,
    // Normalize integrations: exclude the volatile per-account lastSyncedAt
    // timestamp so a background refresh that only bumps the timestamp doesn't
    // flip the store to "dirty" and force a full push every session.
    integrations: {
      rangeDays: s.integrations.rangeDays,
      youtube: s.integrations.youtube.map((c) => ({ ...c, lastSyncedAt: undefined })),
      instagram: s.integrations.instagram.map((a) => ({ ...a, lastSyncedAt: undefined })),
    },
    income: s.income,
    fxRates: s.fxRates,
    collaborations: s.collaborations,
    collabSeq: s.collabSeq,
    productions: s.productions,
    productionSeq: s.productionSeq,
    productionConcepts: s.productionConcepts,
    productionContent: s.productionContent,
    productionContentSeq: s.productionContentSeq,
    productionPosts: s.productionPosts,
    productionPostSeq: s.productionPostSeq,
    ideaProjects: s.ideaProjects,
    ideaSeq: s.ideaSeq,
  };
  return JSON.stringify(rest);
}

// True when local data differs from the last successful cloud backup.
export function useIsDirty(): boolean {
  return useStore((s) => dataFingerprint(s as AppState) !== (s.syncMeta.lastSyncedHash || ""));
}
