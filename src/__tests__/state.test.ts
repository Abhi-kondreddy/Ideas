import { describe, it, expect } from "vitest";
import {
  studioCompleteness,
  productionReadiness,
  ideaReadiness,
  estimatedRuntimeSec,
  tripVideoSummary,
  buildTripShotSchedule,
} from "../lib";
import { seedState, emptyState } from "../data/seed";
import { dataFingerprint } from "../store/useStore";
import { appForPage, appById, APPS } from "../apps";
import type {
  AppState,
  ContentItem,
  ProductionPlan,
  ProductionShot,
  IdeaProject,
} from "../types";

const baseIdea = (over: Partial<IdeaProject> = {}): IdeaProject => ({
  id: "idea1",
  number: 1,
  title: "Test idea",
  category: "business",
  stage: "spark",
  tags: [],
  personas: [],
  market: {},
  competitors: [],
  swot: { strengths: [], weaknesses: [], opportunities: [], threats: [] },
  advantages: [],
  risks: [],
  currency: "USD",
  budgetLines: [],
  financials: {},
  milestones: [],
  validation: [],
  tasks: [],
  links: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...over,
});

const baseItem = (over: Partial<ContentItem> = {}): ContentItem => ({
  id: "x1",
  title: "Test",
  pillarId: "p1",
  platform: "youtube",
  format: "long",
  status: "idea",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...over,
});

describe("studioCompleteness", () => {
  it("is 0% for an empty item", () => {
    expect(studioCompleteness(baseItem()).score).toBe(0);
  });

  it("increases as more sections are filled", () => {
    const partial = studioCompleteness(baseItem({ hook: "A hook", targetDate: "2026-01-01" }));
    expect(partial.score).toBeGreaterThan(0);
    expect(partial.score).toBeLessThan(100);
  });

  it("can reach 100% (every counted section is reachable in the UI)", () => {
    const full = baseItem({
      hook: "hook",
      targetDate: "2026-01-01",
      phaseNotes: { idea: "note" },
      shotPlan: [{ id: "s", shotType: "wide", angle: "front", broll: false, done: false }],
      scriptBlocks: { hook: "h" },
      thumbnailLab: { styleNotes: "bold" },
      seoPack: { keywords: ["k"] },
      publishingChecklist: { idea: { "Outcome defined": true } },
      assetLinks: { rawFolder: "drive://x" },
      collabInfo: { brand: "Brand" },
    });
    expect(studioCompleteness(full).score).toBe(100);
  });
});

describe("productionReadiness", () => {
  it("is 0% for an item with no production plan", () => {
    expect(productionReadiness(baseItem()).score).toBe(0);
  });

  it("increases as more production sections are filled", () => {
    const partial = productionReadiness(
      baseItem({
        production: {
          shots: [{ id: "s", shotType: "wide", broll: false, done: false }],
        },
      })
    );
    expect(partial.score).toBeGreaterThan(0);
    expect(partial.score).toBeLessThan(100);
  });

  it("reaches 100% when every counted section is filled", () => {
    const full: ProductionPlan = {
      shots: [{ id: "s", shotType: "wide", broll: false, done: false }],
      talkingPoints: [{ id: "t", text: "point", done: false }],
      actionItems: [{ id: "a", text: "task", done: false }],
      gear: [{ id: "g", label: "camera", packed: false }],
      locations: [{ id: "l", name: "studio" }],
      wardrobe: [{ id: "w", label: "jacket", done: false }],
      callSheet: { date: "2026-01-01" },
    };
    expect(productionReadiness(baseItem({ production: full })).score).toBe(100);
  });
});

describe("ideaReadiness", () => {
  it("is 0% for a blank idea", () => {
    expect(ideaReadiness(baseIdea()).score).toBe(0);
  });

  it("rises as sections are filled", () => {
    const partial = ideaReadiness(
      baseIdea({ oneLiner: "A pitch", problem: "A problem" })
    );
    expect(partial.score).toBeGreaterThan(0);
    expect(partial.score).toBeLessThan(100);
  });

  it("reaches 100% when every section is filled and validation is complete", () => {
    const item = { id: "s", text: "x" };
    const full = baseIdea({
      oneLiner: "pitch",
      problem: "problem",
      solution: "solution",
      targetMarket: "market",
      personas: [{ id: "p", name: "P" }],
      competitors: [{ id: "c", name: "C" }],
      swot: { strengths: [item], weaknesses: [], opportunities: [], threats: [] },
      advantages: [{ id: "a", text: "adv" }],
      risks: [{ id: "r", text: "risk" }],
      budgetLines: [{ id: "b", category: "dev", amount: 100 }],
      milestones: [{ id: "m", title: "launch" }],
      validation: [{ id: "v", text: "check", done: true }],
    });
    expect(ideaReadiness(full).score).toBe(100);
  });
});

describe("estimatedRuntimeSec", () => {
  it("is 0 with no shots", () => {
    expect(estimatedRuntimeSec(baseItem())).toBe(0);
  });

  it("sums shot durations", () => {
    const item = baseItem({
      production: {
        shots: [
          { id: "a", shotType: "wide", broll: false, done: false, durationSec: 30 },
          { id: "b", shotType: "close", broll: false, done: false, durationSec: 45 },
          { id: "c", shotType: "pan", broll: false, done: false },
        ],
      },
    });
    expect(estimatedRuntimeSec(item)).toBe(75);
  });
});

describe("tripVideoSummary", () => {
  it("is empty for an item with no production plan", () => {
    const s = tripVideoSummary(baseItem());
    expect(s).toEqual({ readiness: 0, shotCount: 0, doneShots: 0, runtimeSec: 0 });
  });

  it("counts shots, done shots, and runtime", () => {
    const shots: ProductionShot[] = [
      { id: "a", shotType: "wide", broll: false, done: true, durationSec: 20 },
      { id: "b", shotType: "close", broll: false, done: false, durationSec: 40 },
    ];
    const s = tripVideoSummary(baseItem({ production: { shots } }));
    expect(s.shotCount).toBe(2);
    expect(s.doneShots).toBe(1);
    expect(s.runtimeSec).toBe(60);
    expect(s.readiness).toBeGreaterThan(0);
  });
});

describe("buildTripShotSchedule", () => {
  const shot = (id: string, extra: Partial<ProductionShot> = {}): ProductionShot => ({
    id,
    shotType: "wide",
    broll: false,
    done: false,
    ...extra,
  });

  it("groups shots by trip day and flattens across videos, unassigned last", () => {
    const videos: ContentItem[] = [
      baseItem({ id: "v1", tripDayIndex: 2, production: { shots: [shot("s1")] } }),
      baseItem({ id: "v2", tripDayIndex: 1, production: { shots: [shot("s2"), shot("s3")] } }),
      baseItem({ id: "v3", production: { shots: [shot("s4")] } }), // no day -> unassigned
    ];
    const schedule = buildTripShotSchedule(videos);
    expect(schedule.map((g) => g.dayIndex)).toEqual([1, 2, undefined]);
    expect(schedule[0].rows).toHaveLength(2);
    expect(schedule[1].rows).toHaveLength(1);
    expect(schedule[2].rows).toHaveLength(1);
    expect(schedule[0].rows[0].videoId).toBe("v2");
  });

  it("ignores videos with no shots", () => {
    const videos: ContentItem[] = [
      baseItem({ id: "v1", tripDayIndex: 1 }),
      baseItem({ id: "v2", tripDayIndex: 1, production: { shots: [] } }),
    ];
    expect(buildTripShotSchedule(videos)).toEqual([]);
  });
});

describe("seed/empty state invariants", () => {
  it("emptyState starts with no content but keeps structural defaults", () => {
    const s = emptyState();
    expect(s.content).toHaveLength(0);
    expect(Object.keys(s.contentStageFields)).toEqual(
      expect.arrayContaining(["idea", "scripting", "filming", "editing", "scheduled", "posted"])
    );
  });

  it("has no legacy templates slice", () => {
    expect((seedState() as unknown as Record<string, unknown>).templates).toBeUndefined();
    expect((emptyState() as unknown as Record<string, unknown>).templates).toBeUndefined();
  });

  it("initializes the production studio slice", () => {
    for (const s of [seedState(), emptyState()]) {
      expect(Array.isArray(s.productions)).toBe(true);
      expect(s.productions).toHaveLength(0);
      expect(typeof s.productionSeq).toBe("number");
    }
  });

  it("defaults to the creator app workspace", () => {
    expect(seedState().activeApp).toBe("creator");
    expect(emptyState().activeApp).toBe("creator");
  });

  it("initializes the idea corner slice", () => {
    for (const s of [seedState(), emptyState()]) {
      expect(Array.isArray(s.ideaProjects)).toBe(true);
      expect(s.ideaProjects).toHaveLength(0);
      expect(typeof s.ideaSeq).toBe("number");
    }
  });
});

describe("app launcher registry", () => {
  it("maps single-app pages to their app and leaves shared pages unowned", () => {
    expect(appForPage("content")).toBe("creator");
    expect(appForPage("production")).toBe("production");
    expect(appForPage("ideacorner")).toBe("idea");
    // Calendar and Settings live in both apps, so they must not flip the app.
    expect(appForPage("calendar")).toBeUndefined();
    expect(appForPage("settings")).toBeUndefined();
  });

  it("each app has a home page contained in its own page list", () => {
    for (const app of APPS) {
      expect(app.pages).toContain(app.home);
      expect(appById(app.id)).toBe(app);
    }
  });
});

describe("dataFingerprint", () => {
  it("ignores navigation (page), active app, and theme changes", () => {
    const s = seedState() as AppState;
    const a = dataFingerprint(s);
    const b = dataFingerprint({
      ...s,
      page: "settings",
      activeApp: "production",
      theme: "sunset",
    });
    expect(a).toBe(b);
  });

  it("changes when syncable data changes", () => {
    const s = seedState() as AppState;
    const a = dataFingerprint(s);
    const b = dataFingerprint({ ...s, content: [...s.content, baseItem({ id: "new" })] });
    expect(a).not.toBe(b);
  });

  it("changes when an idea project is added", () => {
    const s = seedState() as AppState;
    const a = dataFingerprint(s);
    const b = dataFingerprint({ ...s, ideaProjects: [baseIdea()] });
    expect(a).not.toBe(b);
  });

  it("changes when a production is added", () => {
    const s = seedState() as AppState;
    const a = dataFingerprint(s);
    const b = dataFingerprint({
      ...s,
      productions: [
        {
          id: "prd1",
          number: 1,
          title: "MV",
          type: "music_video",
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
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    });
    expect(a).not.toBe(b);
  });
});
