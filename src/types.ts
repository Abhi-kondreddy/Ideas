// Platform + format are now data-driven ids so new apps/formats can be added.
export type Platform = string; // platform id
export type ContentFormat = string; // format id

export interface FormatDef {
  id: string;
  name: string;
}

export interface PlatformDef {
  id: string;
  name: string;
  color: string;
  icon: string;
  formats: FormatDef[];
}

export type ContentStatus =
  | "idea"
  | "scripting"
  | "filming"
  | "editing"
  | "scheduled"
  | "posted";

export type ContentPriority = "high" | "medium" | "low";

export interface Pillar {
  id: string;
  name: string;
  color: string;
  icon: string;
  weeklyTarget: number;
}

export interface LocationInfo {
  name: string;
  country: string;
  countryCode: string;
  admin1?: string;
  lat: number;
  lon: number;
  timezone?: string;
  population?: number;
  elevation?: number;
}

export interface ClimateMonth {
  month: string;
  tMax: number;
  tMin: number;
  precip: number;
}

export interface DestinationSnapshot {
  location: LocationInfo;
  summary?: string;
  wikiUrl?: string;
  thumb?: string;
  currency?: string;
  languages?: string[];
  capital?: string;
  region?: string;
  flag?: string;
  bestMonths?: string[];
  nearbySpots?: string[]; // nearby notable places / must-see spots
  climate?: ClimateMonth[];
  fetchedAt: string;
}

export interface ContentItem {
  id: string;
  number?: number; // sequential ticket number, rendered as CON-{number}
  title: string;
  pillarId: string;
  secondaryPillarId?: string;
  platform: Platform;
  format: ContentFormat;
  status: ContentStatus;
  priority?: ContentPriority;
  tags?: string[];
  boardOrder?: number; // manual position within a column
  series?: string; // optional series name; posting spawns the next episode
  seriesOrder?: number; // manual episode order within a series
  experiment?: ContentExperiment; // optional A/B / hypothesis test
  tripId?: string; // optional link to a Trip
  tripDestination?: string; // destination name within the linked trip
  tripDayIndex?: number; // 1-based day within the linked trip
  productionId?: string; // optional link to a Production project (Production Studio content)
  targetDate?: string; // ISO date
  hook?: string;
  notes?: string;
  phaseNotes?: Partial<Record<ContentStatus, string>>;
  // Custom key-value metadata grouped by stage (user-defined fields from Settings).
  phaseFieldValues?: Partial<Record<ContentStatus, Record<string, string>>>;
  shotPlan?: {
    id: string;
    shotType: string;
    angle: string;
    durationSec?: number;
    broll: boolean;
    done: boolean;
  }[];
  scriptBlocks?: {
    hook?: string;
    body?: string;
    cta?: string;
  };
  thumbnailLab?: {
    titleOptions?: string[];
    textOptions?: string[];
    styleNotes?: string;
    selectedTitle?: number;
    selectedText?: number;
  };
  seoPack?: {
    keywords?: string[];
    hashtagsByPlatform?: Record<string, string[]>;
    titleChecklist?: Record<string, boolean>;
  };
  publishingChecklist?: Partial<Record<ContentStatus, Record<string, boolean>>>;
  assetLinks?: {
    rawFolder?: string;
    projectFile?: string;
    finalExport?: string;
    references?: string[];
  };
  collabInfo?: {
    brand?: string;
    deliverables?: string;
    deadline?: string;
    approvalStatus?: "pending" | "approved" | "changes_requested";
    paymentStatus?: "pending" | "invoiced" | "paid";
  };
  repurposePlan?: {
    id: string;
    platform: string;
    format: string;
    status: "planned" | "drafting" | "editing" | "posted";
    notes?: string;
  }[];
  statusHistory?: {
    status: ContentStatus;
    at: string;
  }[];
  production?: ProductionPlan;
  destination?: DestinationSnapshot;
  createdAt: string;
  updatedAt: string;
}

// Full pre-production planning for a video: shot list, talking points,
// action items, gear, locations, wardrobe/props, and a call sheet.
export interface ProductionShot {
  id: string;
  order?: number;
  shotType: string;
  angle?: string;
  movement?: string;
  description?: string;
  location?: string;
  durationSec?: number;
  broll: boolean;
  done: boolean;
  notes?: string;
  reference?: string;
}

export interface ProductionTalkingPoint {
  id: string;
  text: string;
  done: boolean;
}

export interface ProductionActionItem {
  id: string;
  text: string;
  done: boolean;
  due?: string;
  owner?: string;
}

export interface ProductionGearItem {
  id: string;
  label: string;
  packed: boolean;
}

export interface ProductionLocation {
  id: string;
  name: string;
  time?: string;
  notes?: string;
}

export interface ProductionWardrobeItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ProductionContact {
  id: string;
  name: string;
  role?: string;
  phone?: string;
}

export interface ProductionCallSheet {
  date?: string;
  callTime?: string;
  wrapTime?: string;
  locationName?: string;
  address?: string;
  notes?: string;
  contacts?: ProductionContact[];
}

// A lightweight hypothesis test attached to a content item.
export interface ContentExperiment {
  hypothesis: string;
  metric: "views" | "engagement" | "reach";
  baseline?: number; // optional target/benchmark to beat
  result?: "win" | "lose" | "inconclusive";
  notes?: string;
  evaluatedAt?: string;
}

// A reusable default setup for every episode of a series.
export interface SeriesTemplate {
  pillarId?: string;
  platform?: string;
  format?: string;
  shotTypes?: string[]; // seed the production shot list
  talkingPoints?: string[]; // seed the production talking points
}

export interface ProductionPlan {
  shots?: ProductionShot[];
  talkingPoints?: ProductionTalkingPoint[];
  actionItems?: ProductionActionItem[];
  gear?: ProductionGearItem[];
  locations?: ProductionLocation[];
  wardrobe?: ProductionWardrobeItem[];
  callSheet?: ProductionCallSheet;
  targetRuntimeSec?: number;
}

export interface PostKpis {
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
}

export interface Post {
  id: string;
  title: string;
  pillarId: string;
  platform: Platform;
  format: ContentFormat;
  url?: string;
  publishedAt: string; // ISO date
  kpis: PostKpis;
}

export interface KpiSnapshot {
  id: string;
  date: string; // ISO date
  platform: Platform;
  followers: number;
  weeklyViews: number;
  reach: number;
}

export interface CreatorCheckin {
  filmed: boolean;
  edited: boolean;
  posted: boolean;
  engaged: boolean;
  outreach: boolean;
  note?: string;
}

// A user-defined weekly habit/task. Progress is tracked per ISO week.
export interface WeeklyCheckItem {
  id: string;
  label: string;
}

// A dated reminder that surfaces on the dashboard on its day.
export interface Reminder {
  id: string;
  text: string;
  date: string; // ISO date (YYYY-MM-DD) the reminder is due
  done: boolean;
  createdAt: string;
}

export interface Goal {
  id: string;
  label: string;
  metric: "followers" | "views" | "posts";
  target: number;
  baseline: number;
  current: number;
  deadline?: string;
  createdAt: string;
}

export interface Idea {
  id: string;
  text: string;
  pillarId?: string;
  createdAt: string;
}

// A single question + its answer within a saved reflection entry.
export interface ReflectionItem {
  question: string;
  answer: string;
}

// A saved diary entry — a snapshot of the prompts + answers at save time.
export interface ReflectionEntry {
  id: string;
  createdAt: string; // ISO datetime
  mood?: string; // optional emoji capturing the week's vibe
  items: ReflectionItem[];
}

export type CalEventKind = "event" | "block" | "meeting" | "task" | "content";

export interface CalRecurrence {
  freq: "daily" | "weekly" | "monthly";
  interval?: number; // every N days/weeks/months (default 1)
  until?: string; // inclusive end date (YYYY-MM-DD)
  count?: number; // max number of occurrences
}

export interface CalendarEvent {
  id: string;
  number?: number; // rendered as CAL-{number}
  title: string;
  kind: CalEventKind;
  start: string; // ISO datetime
  end: string; // ISO datetime
  allDay: boolean;
  color?: string; // overrides the kind/pillar default
  location?: string;
  notes?: string;
  links?: {
    contentId?: string;
    postId?: string;
    tripId?: string;
    collabId?: string;
  };
  source: "manual" | "auto";
  autoKey?: string; // dedupe key for auto-generated events, e.g. "post:<id>"
  productionId?: string; // ties an event to a Production project (for per-project calendars)
  pillarId?: string;
  recurrence?: CalRecurrence;
  reminders?: number[]; // minutes before start to notify
  // Set only on virtual occurrences expanded from a recurring master; never persisted.
  seriesId?: string;
  createdAt: string;
  updatedAt: string;
}

// ---- Trips ----
export type TripStatus =
  | "planning"
  | "booked"
  | "ongoing"
  | "completed"
  | "abandoned";
export type ItineraryType = "activity" | "food" | "transport" | "stay" | "other";
export type BookingKind = "flight" | "train" | "bus" | "car" | "hotel" | "other";
export type BookingStatus = "planned" | "booked" | "paid";

export interface TripDestination {
  snapshot: DestinationSnapshot;
  arrive?: string; // ISO date
  depart?: string; // ISO date
}

export interface ItineraryItem {
  id: string;
  dayIndex: number; // 1-based day within the trip (works even without dates)
  time?: string; // HH:mm
  title: string;
  type: ItineraryType;
  location?: string;
  cost?: number;
  bookingId?: string;
  notes?: string;
  order?: number;
}

export interface Booking {
  id: string;
  kind: BookingKind;
  title: string;
  provider?: string;
  ref?: string;
  cost?: number;
  currency?: string;
  start?: string; // ISO datetime
  end?: string; // ISO datetime
  status: BookingStatus;
  url?: string;
  notes?: string;
}

export interface PackingItem {
  id: string;
  label: string;
  category: string;
  qty: number;
  packed: boolean;
}

export interface TripBudgetLine {
  category: string;
  planned: number;
}

export interface Expense {
  id: string;
  label: string;
  category: string;
  amount: number;
  currency?: string;
  date: string; // ISO date
  bookingId?: string;
}

export interface TripBudget {
  plannedTotal: number;
  lines: TripBudgetLine[];
  expenses: Expense[];
}

export interface TripDoc {
  id: string;
  label: string;
  url?: string;
  done: boolean;
}

export interface Trip {
  id: string;
  number?: number; // rendered as TRIP-{number}
  title: string;
  emoji?: string;
  color?: string;
  destinations: TripDestination[];
  startDate?: string; // ISO date
  endDate?: string; // ISO date
  days?: number; // planned trip length; keeps start/end in sync
  status: TripStatus;
  travelers: string[];
  tags?: string[];
  currency: string;
  notes?: string;
  packing: PackingItem[];
  bookings: Booking[];
  itinerary: ItineraryItem[];
  budget: TripBudget;
  docs: TripDoc[];
  createdAt: string;
  updatedAt: string;
}

// ---- Social integrations ----
// YouTube (Google OAuth + Data/Analytics APIs)
export interface YtChannel {
  id: string; // local id
  channelId: string; // YouTube channel id
  title: string;
  thumb?: string;
  addedAt: string;
}

export interface YtStatSnapshot {
  date: string; // ISO date (YYYY-MM-DD)
  subscribers: number;
  totalViews: number;
  videoCount: number;
}

export interface YtVideo {
  videoId: string;
  title: string;
  thumb?: string;
  publishedAt?: string;
  views: number;
  likes: number;
  comments: number;
}

export interface YtAnalyticsPoint {
  day: string; // YYYY-MM-DD
  views: number;
  minutesWatched: number;
  avgViewDuration: number;
  subsGained: number;
  likes: number;
  comments: number;
  shares: number;
}

export interface YtChannelData {
  channel: YtChannel;
  snapshots: YtStatSnapshot[];
  analytics: YtAnalyticsPoint[];
  topVideos: YtVideo[];
  lastSyncedAt?: string;
}

// Instagram (Meta/Facebook Login + Graph API, Business/Creator accounts)
export interface IgAccount {
  id: string; // local id
  igUserId: string; // instagram business account id
  username: string;
  name?: string;
  profilePic?: string;
  pageId?: string;
  addedAt: string;
}

export interface IgStatSnapshot {
  date: string; // YYYY-MM-DD
  followers: number;
  mediaCount: number;
}

export interface IgInsightPoint {
  day: string; // YYYY-MM-DD
  reach: number;
  profileViews: number;
  accountsEngaged: number;
}

export interface IgMedia {
  mediaId: string;
  caption?: string;
  mediaType?: string;
  permalink?: string;
  thumb?: string;
  timestamp?: string;
  likes: number;
  comments: number;
  reach: number;
  saved: number;
}

export interface IgAccountData {
  account: IgAccount;
  snapshots: IgStatSnapshot[];
  insights: IgInsightPoint[];
  topMedia: IgMedia[];
  lastSyncedAt?: string;
}

// ---- Monetization (income) ----
export type IncomeSource =
  | "sponsorship"
  | "adsense"
  | "affiliate"
  | "ugc"
  | "product"
  | "fan"
  | "other";

export type IncomeStatus = "pending" | "invoiced" | "paid";

export interface IncomeEntry {
  id: string;
  title: string;
  source: IncomeSource;
  brand?: string;
  amount: number;
  currency: string;
  status: IncomeStatus;
  date: string; // ISO date the money is due/received
  paidDate?: string; // ISO date actually received
  platform?: Platform;
  pillarId?: string;
  recurring?: boolean;
  collabId?: string; // optional link back to a Collaboration
  notes?: string;
  createdAt: string;
}

// ---- Collaborations (brand deals / partnerships) ----
export type CollabStatus =
  | "lead"
  | "negotiating"
  | "confirmed"
  | "in_progress"
  | "delivered"
  | "paid"
  | "archived";

export type CollabDeliverableStatus = "todo" | "in_progress" | "done";

export interface CollabDeliverable {
  id: string;
  title: string; // e.g. "1x Reel", "3x Stories"
  platform?: Platform;
  format?: ContentFormat;
  quantity?: number;
  dueDate?: string; // ISO date -> synced to the calendar
  status: CollabDeliverableStatus;
  contentId?: string; // optional link to a Content item
  postId?: string; // optional link to a published Post
  notes?: string;
}

export type CollabPaymentStatus = "pending" | "invoiced" | "paid";

export interface CollabPayment {
  id: string;
  label: string; // e.g. "50% upfront"
  amount: number;
  currency: string;
  dueDate?: string; // ISO date -> synced to the calendar
  status: CollabPaymentStatus;
  paidDate?: string; // ISO date actually received
}

export interface Collaboration {
  id: string;
  number?: number; // rendered as COL-{number}
  brand: string;
  campaign?: string;
  status: CollabStatus;
  pillarId?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  value: number; // total headline deal value
  currency: string;
  startDate?: string; // ISO date
  dueDate?: string; // overall deadline -> synced to the calendar
  deliverables: CollabDeliverable[];
  payments: CollabPayment[];
  tags?: string[];
  brief?: string; // scope / brief / usage rights
  contractUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ---- Production Studio ----
export type ProductionType =
  | "film"
  | "short_film"
  | "web_series"
  | "music_video"
  | "commercial"
  | "documentary"
  | "other";
export type ProductionStatus =
  | "development"
  | "pre_production"
  | "production"
  | "post"
  | "released"
  | "archived";

export interface CrewMember {
  id: string;
  name: string;
  role: string;
  department?: string;
  email?: string;
  phone?: string;
  fee?: number;
  currency?: string;
  isCast?: boolean;
  character?: string;
  notes?: string;
}

export interface ProductionBudgetLine {
  id: string;
  category: string;
  planned: number;
}

export interface ProductionPayment {
  id: string;
  personId?: string;
  label: string;
  amount: number;
  currency?: string;
  date?: string;
  status: "pending" | "paid";
  method?: string;
  notes?: string;
}

export interface ProductionLocation {
  id: string;
  name: string;
  address?: string;
  intExt?: "INT" | "EXT" | "BOTH";
  permit?: "none" | "needed" | "requested" | "secured";
  cost?: number;
  contact?: string;
  lat?: number;
  lon?: number;
  notes?: string;
}

export interface ShotPlanItem {
  id: string;
  shotNo?: string;
  type?: string; // WS / MS / CU ...
  angle?: string;
  movement?: string; // pan / dolly / handheld ...
  lens?: string;
  description?: string;
  durationSec?: number;
  done?: boolean;
  sceneId?: string;
  sectionId?: string; // for music videos: which song section
}

export interface Dialogue {
  id: string;
  personId?: string;
  character?: string;
  line: string;
}

export interface Scene {
  id: string;
  sceneNo?: string;
  intExt?: "INT" | "EXT";
  location?: string;
  timeOfDay?: string; // Day / Night / Dawn ...
  description?: string;
  pages?: number;
  dialogues?: Dialogue[];
}

export interface ShootDay {
  id: string;
  date?: string;
  callTime?: string;
  wrapTime?: string;
  locationIds?: string[];
  sceneIds?: string[];
  crewIds?: string[];
  shotIds?: string[];
  notes?: string;
  meals?: string;
}

export interface MusicSection {
  id: string;
  label: string; // Intro / Verse 1 / Chorus ...
  startSec?: number;
  endSec?: number;
  lyric?: string;
}

export interface MusicInfo {
  artist?: string;
  songTitle?: string;
  bpm?: number;
  songKey?: string;
  durationSec?: number;
  sections?: MusicSection[];
}

export interface ProductionDoc {
  id: string;
  label: string;
  url?: string;
  kind?: string;
  done?: boolean;
}

// Lightweight idea/concept captured inside Production Studio. When it matures it
// can be converted into a full Production project.
export interface ProductionConcept {
  id: string;
  title: string;
  note?: string;
  type?: ProductionType;
  tags?: string[];
  convertedProductionId?: string; // set once graduated into a Production
  createdAt: string;
  updatedAt: string;
}

// Production Studio has its OWN content pipeline and posts, kept in separate
// slices from Creator Studio's content/posts (not a shared database). Production
// content reuses the full ContentItem shape (scoped by productionId) so it gets
// the exact same rich detail experience as Creator content.
export interface ProductionPost {
  id: string;
  number?: number; // rendered as PPOST-{number}
  productionId?: string;
  title: string;
  platform: Platform;
  format: ContentFormat;
  url?: string;
  publishedAt: string; // ISO date
  kpis: PostKpis;
  createdAt: string;
  updatedAt: string;
}

export interface Production {
  id: string;
  number?: number; // rendered as PRD-{number}
  title: string;
  type: ProductionType;
  status: ProductionStatus;
  isConcept?: boolean; // true while it lives in the Concept Lab (pre-project)
  emoji?: string;
  color?: string;
  logline?: string;
  synopsis?: string;
  genre?: string;
  startDate?: string;
  endDate?: string;
  currency: string;
  crew: CrewMember[];
  budgetLines: ProductionBudgetLine[];
  payments: ProductionPayment[];
  locations: ProductionLocation[];
  scenes: Scene[];
  shots: ShotPlanItem[];
  shootDays: ShootDay[];
  music?: MusicInfo;
  docs: ProductionDoc[];
  tags?: string[];
  linkedContentIds?: string[];
  createdAt: string;
  updatedAt: string;
}

// ---- Idea Corner ----
export type IdeaCategory =
  | "product"
  | "service"
  | "channel"
  | "series"
  | "event"
  | "business"
  | "other";
export type IdeaStage =
  | "spark"
  | "exploring"
  | "validating"
  | "ready"
  | "building"
  | "shelved";

export interface Persona {
  id: string;
  name: string;
  description?: string;
  painPoints?: string;
  whereToReach?: string;
}

export interface IdeaMarket {
  currency?: string;
  tam?: number;
  sam?: number;
  som?: number;
  trends?: string[];
  notes?: string;
}

export interface Competitor {
  id: string;
  name: string;
  url?: string;
  strengths?: string;
  weaknesses?: string;
  notes?: string;
}

export interface SwotItem {
  id: string;
  text: string;
}

export interface IdeaSwot {
  strengths: SwotItem[];
  weaknesses: SwotItem[];
  opportunities: SwotItem[];
  threats: SwotItem[];
}

export type RiskLevel = "low" | "med" | "high";

export interface Risk {
  id: string;
  text: string;
  severity?: RiskLevel;
  likelihood?: RiskLevel;
  mitigation?: string;
}

export interface IdeaBudgetLine {
  id: string;
  category: string;
  amount: number;
}

export interface IdeaFinancials {
  revenueModel?: string;
  pricing?: string;
  projectedMonthlyRevenue?: number;
  projectedMonthlyCost?: number;
  notes?: string;
}

export interface IdeaMilestone {
  id: string;
  title: string;
  due?: string;
  done?: boolean;
}

export interface ValidationItem {
  id: string;
  text: string;
  done?: boolean;
}

export interface IdeaTask {
  id: string;
  text: string;
  due?: string;
  done?: boolean;
}

export interface IdeaLink {
  id: string;
  label: string;
  url?: string;
}

export interface TextItem {
  id: string;
  text: string;
}

export interface IdeaProject {
  id: string;
  number?: number; // rendered as IDEA-{number}
  title: string;
  emoji?: string;
  color?: string;
  category: IdeaCategory;
  stage: IdeaStage;
  tags?: string[];
  // Pitch
  oneLiner?: string;
  problem?: string;
  solution?: string;
  uniqueValue?: string;
  notes?: string;
  // Market
  targetMarket?: string;
  personas: Persona[];
  market: IdeaMarket;
  competitors: Competitor[];
  // Analysis
  swot: IdeaSwot;
  advantages: TextItem[];
  risks: Risk[];
  // Money
  currency: string;
  budgetLines: IdeaBudgetLine[];
  financials: IdeaFinancials;
  // Execution
  milestones: IdeaMilestone[];
  validation: ValidationItem[];
  tasks: IdeaTask[];
  links: IdeaLink[];
  // Conversion
  linkedProductionId?: string;
  linkedContentIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export type IntegrationRange = 7 | 28 | 90;

export interface IntegrationsState {
  youtube: YtChannelData[];
  instagram: IgAccountData[];
  rangeDays: IntegrationRange;
}

export type PageId =
  | "dashboard"
  | "content"
  | "calendar"
  | "posts"
  | "analytics"
  | "monetization"
  | "collabs"
  | "goals"
  | "reflect"
  | "trips"
  | "production"
  | "concepts"
  | "prodcontent"
  | "prodposts"
  | "ideacorner"
  | "integrations"
  | "settings";

// Top-level "apps" the launcher switches between. Each app is a scoped
// workspace (own sidebar/nav) over the same shared AppState.
export type AppId = "creator" | "production" | "idea";

export interface SyncMeta {
  lastSyncedHash: string | null;
  lastBackupAt: string | null;
}

export interface AppState {
  pillars: Pillar[];
  platforms: PlatformDef[];
  content: ContentItem[];
  contentSeq: number; // next ticket number to assign
  seriesNames: string[]; // user-created series/classifications (may be empty of videos)
  seriesTemplates: Record<string, SeriesTemplate>; // per-series default setup for new episodes
  // User-configurable extra fields to capture per content stage.
  contentStageFields: Record<ContentStatus, string[]>;
  posts: Post[];
  kpiLog: KpiSnapshot[];
  checkins: Record<string, CreatorCheckin>; // keyed by ISO date
  weeklyCheckItems: WeeklyCheckItem[]; // user-defined weekly habits (edited in Settings)
  weeklyCheckins: Record<string, Record<string, boolean>>; // weekKey -> itemId -> done
  reminders: Reminder[]; // dated reminders surfaced on the dashboard
  goals: Goal[];
  ideas: Idea[];
  reflectionQuestions: string[];
  reflectionLog: Record<string, Record<number, string>>; // weekKey -> questionIndex -> answer (legacy)
  reflections: ReflectionEntry[]; // saved diary entries (newest first)
  reflectionDraft: Record<number, string>; // in-progress answers keyed by question index
  savedPlaces: DestinationSnapshot[]; // reusable destination research library
  trips: Trip[];
  tripSeq: number; // next trip number to assign
  calendar: CalendarEvent[];
  calendarSeq: number; // next calendar event number to assign
  integrations: IntegrationsState; // connected social accounts + snapshots
  income: IncomeEntry[]; // monetization ledger
  fxRates: Record<string, number>; // currency code -> units of base currency per 1 unit
  collaborations: Collaboration[]; // brand deals / partnerships
  collabSeq: number; // next collaboration number to assign
  productions: Production[]; // production studio projects
  productionSeq: number; // next production number to assign
  productionConcepts: ProductionConcept[]; // captured ideas inside production studio
  productionContent: ContentItem[]; // production studio's own content pipeline (full ContentItem)
  productionContentSeq: number;
  productionPosts: ProductionPost[]; // production studio's own published posts
  productionPostSeq: number;
  ideaProjects: IdeaProject[]; // idea corner concepts
  ideaSeq: number; // next idea number to assign
  syncMeta: SyncMeta; // cloud-sync bookkeeping (excluded from the synced payload)
  page: PageId;
  activeApp: AppId; // which launcher app/workspace is active (UI-only, not synced)
  theme: "aurora" | "midnight" | "sunset";
}
