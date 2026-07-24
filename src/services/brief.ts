// Offline "AI Assist" brief generator.
//
// The app has no paid AI connection, so instead of calling an LLM we build a
// genuinely useful creative brief locally from the content's title, the user's
// idea/description, and its pillar/platform/format. We also emit a ready-to-use
// prompt the user can paste into any external AI tool (ChatGPT, Gemini, etc.).

export interface BriefConcept {
  angle: string;
  premise: string;
  hook: string;
  outline: string[];
  why: string;
}

export interface ContentBrief {
  title: string;
  idea: string;
  pillar: string;
  platform: string;
  format: string;
  hooks: string[];
  concepts: BriefConcept[];
  hashtags: string[];
  titleVariations: string[];
  caption: string;
  ctas: string[];
  thumbnailIdeas: string[];
  postingTips: string[];
}

export interface BriefInput {
  title: string;
  idea?: string;
  pillar?: string;
  platform?: string;
  format?: string;
}

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "for", "to", "of", "in", "on", "at", "by",
  "with", "from", "your", "you", "my", "i", "me", "we", "our", "how", "why", "what",
  "is", "are", "be", "this", "that", "it", "as", "so", "if", "do", "does", "make",
  "get", "got", "vs", "into", "about", "not", "no", "yes", "can", "will", "just",
]);

// Common pillar → hashtag seeds. Pillars are user-defined, so we match by
// scanning the pillar name for these keywords and fall back to name-derived tags.
const PILLAR_TAGS: Record<string, string[]> = {
  bodybuilding: ["gym", "fitness", "bodybuilding", "workout", "fitfam", "gymmotivation", "fitnessjourney", "gymtok"],
  fitness: ["fitness", "workout", "fitfam", "training", "healthylifestyle", "fitnessmotivation"],
  gym: ["gym", "gymtok", "gymmotivation", "workout", "fitness", "liftheavy"],
  travel: ["travel", "wanderlust", "travelgram", "travelreels", "exploremore", "bucketlist", "traveldiaries", "traveltok"],
  lifestyle: ["lifestyle", "dailyvlog", "productivity", "selfimprovement", "routine", "mindset", "aesthetic"],
  food: ["food", "foodie", "recipe", "cooking", "foodreels", "homecooking", "easyrecipes"],
  cooking: ["cooking", "recipe", "foodie", "homecooking", "easyrecipes", "foodreels"],
  fashion: ["fashion", "ootd", "style", "outfitinspo", "fashiontiktok", "styleinspo"],
  beauty: ["beauty", "makeup", "skincare", "beautytips", "grwm", "makeuptutorial"],
  business: ["business", "entrepreneur", "sidehustle", "marketing", "smallbusiness", "moneytips"],
  tech: ["tech", "technology", "gadgets", "techtok", "techreview", "innovation"],
  gaming: ["gaming", "gamer", "gameplay", "gamingtok", "twitch", "gamingcommunity"],
  music: ["music", "musician", "newmusic", "musictok", "producer", "songwriting"],
};

const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// Lowercase the topic for mid-sentence insertion, but keep acronyms intact.
const topicPhrase = (title: string, idea?: string) => {
  const base = clean(idea || title || "this");
  const t = base.replace(/[.!?]+$/, "");
  if (/^[A-Z0-9 ]+$/.test(t)) return t; // all-caps acronym-ish, leave as-is
  return t.charAt(0).toLowerCase() + t.slice(1);
};

function keywords(...sources: string[]): string[] {
  const words = sources
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return Array.from(new Set(words));
}

function hashtagify(word: string): string {
  return "#" + word.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function pillarHashtags(pillar?: string): string[] {
  if (!pillar) return [];
  const name = pillar.toLowerCase();
  for (const key of Object.keys(PILLAR_TAGS)) {
    if (name.includes(key)) return PILLAR_TAGS[key];
  }
  // Fallback: build from the pillar name itself.
  return keywords(pillar).map((w) => w);
}

function platformHashtags(platform?: string, format?: string): string[] {
  const p = (platform || "").toLowerCase();
  const f = (format || "").toLowerCase();
  if (p.includes("insta")) {
    return f.includes("reel")
      ? ["reels", "reelsinstagram", "explore", "trending", "instagood"]
      : ["instagram", "explore", "instagood", "igdaily"];
  }
  if (p.includes("you")) {
    return f.includes("short")
      ? ["shorts", "youtubeshorts", "ytshorts", "shortsvideo"]
      : ["youtube", "youtuber", "subscribe", "newvideo"];
  }
  if (p.includes("tik")) return ["fyp", "foryou", "foryoupage", "viral", "tiktok"];
  return ["viral", "trending", "explore"];
}

function buildHashtags(input: BriefInput): string[] {
  const kw = keywords(input.title, input.idea || "").slice(0, 6);
  const tags = [
    ...pillarHashtags(input.pillar),
    ...kw,
    ...platformHashtags(input.platform, input.format),
  ]
    .map(hashtagify)
    .filter((t) => t.length > 2);
  return Array.from(new Set(tags)).slice(0, 18);
}

function buildHooks(input: BriefInput): string[] {
  const topic = topicPhrase(input.title, input.idea);
  const kw = keywords(input.title, input.idea || "")[0] || "this";
  const title = clean(input.title) || "This";
  const pool = [
    `Stop scrolling if you care about ${topic}.`,
    `Nobody tells you the truth about ${topic} — so I will.`,
    `I tried ${topic} so you don't have to. Here's what happened.`,
    `3 things I wish I knew before ${topic}.`,
    `The #1 mistake people make with ${topic}.`,
    `Watch this before your next ${kw}.`,
    `${title} — done the right way.`,
    `This completely changed how I approach ${topic}.`,
    `POV: you finally figured out ${topic}.`,
    `Save this if you struggle with ${topic}.`,
  ];
  return pool.slice(0, 6);
}

type Framework = {
  angle: string;
  build: (topic: string, title: string, kw: string) => Omit<BriefConcept, "angle">;
};

const FRAMEWORKS: Framework[] = [
  {
    angle: "How-To / Step-by-step",
    build: (topic, title, kw) => ({
      premise: `A clear, practical walkthrough of ${topic} that a beginner can follow and act on immediately.`,
      hook: `Here's exactly how to ${topic} — step by step.`,
      outline: [
        "Hook: promise the outcome in the first 3 seconds",
        `The #1 thing to get right about ${kw}`,
        "Show the steps on-screen (keep each under one breath)",
        "A common mistake + the quick fix",
        "CTA: tell them what to try first",
      ],
      why: "Tutorials earn high saves & shares because they deliver clear, repeatable value.",
    }),
  },
  {
    angle: "Personal Story / Transformation",
    build: (topic, title) => ({
      premise: `Your honest before → after journey with ${topic}, with the real ups and downs.`,
      hook: `I didn't believe ${topic} would work… until this happened.`,
      outline: [
        "Open on the 'before' state (relatable pain)",
        "The turning point / decision to change",
        "What you actually did (the messy middle)",
        "The result + one lesson you'd pass on",
        "CTA: invite them to start their own version",
      ],
      why: "Story-driven content builds emotional connection and keeps watch-time high.",
    }),
  },
  {
    angle: "Listicle / Ranked Tips",
    build: (topic, title, kw) => ({
      premise: `A fast, punchy list of tips or mistakes around ${topic}, ranked for maximum retention.`,
      hook: `5 ${kw} tips that actually move the needle.`,
      outline: [
        "Tease the payoff ('#4 surprised me')",
        "Tip 1 — quick + specific",
        "Tips 2–4 — escalate value",
        "Tip 5 — your strongest / most contrarian",
        "CTA: ask which one they'll try",
      ],
      why: "List formats are easy to follow, rewatch, and screenshot — great for saves.",
    }),
  },
  {
    angle: "Myth-buster / Hot Take",
    build: (topic) => ({
      premise: `Challenge a popular belief about ${topic} and replace it with what actually works.`,
      hook: `Everything you've been told about ${topic} is wrong.`,
      outline: [
        "State the common myth confidently",
        "Why it's wrong (with a quick proof point)",
        "What to do instead",
        "Address the obvious objection",
        "CTA: spark a debate in the comments",
      ],
      why: "Contrarian takes drive comments and shares — the two strongest reach signals.",
    }),
  },
  {
    angle: "Behind-the-scenes / Process",
    build: (topic) => ({
      premise: `Pull back the curtain on how you really do ${topic} — the unpolished, real version.`,
      hook: `What ${topic} actually looks like behind the scenes.`,
      outline: [
        "Set the scene (where/when)",
        "Show the raw process, not the highlight reel",
        "One thing that went wrong + how you handled it",
        "The finished result",
        "CTA: ask what they want to see next time",
      ],
      why: "BTS content feels authentic and builds a loyal, invested audience.",
    }),
  },
];

function pickFrameworks(format?: string): Framework[] {
  const f = (format || "").toLowerCase();
  const shortForm = /reel|short|video|tiktok|story/.test(f);
  // Short-form leans into punchy, high-retention angles; long-form into depth.
  const order = shortForm ? [2, 3, 1, 0, 4] : [0, 1, 2, 3, 4];
  return order.slice(0, 3).map((i) => FRAMEWORKS[i]);
}

function buildConcepts(input: BriefInput): BriefConcept[] {
  const topic = topicPhrase(input.title, input.idea);
  const title = clean(input.title) || "This";
  const kw = keywords(input.title, input.idea || "")[0] || "core";
  return pickFrameworks(input.format).map((fw) => ({
    angle: fw.angle,
    ...fw.build(topic, title, kw),
  }));
}

function buildTitleVariations(input: BriefInput): string[] {
  const title = clean(input.title) || "Untitled";
  const topic = topicPhrase(input.title, input.idea);
  const kw = keywords(input.title, input.idea || "")[0] || "this";
  return [
    title,
    `${title} (Beginner's Guide)`,
    `How to ${topic} in 60 seconds`,
    `The truth about ${topic}`,
    `${kw.charAt(0).toUpperCase() + kw.slice(1)}: what nobody tells you`,
  ];
}

function buildCaption(input: BriefInput, hashtags: string[]): string {
  const topic = topicPhrase(input.title, input.idea);
  const line = input.idea ? clean(input.idea) : `Everything you need to know about ${topic}.`;
  return [
    `${clean(input.title)} 👇`,
    "",
    line,
    "",
    "Save this for later and share it with someone who needs it.",
    "",
    hashtags.slice(0, 12).join(" "),
  ].join("\n");
}

export function generateBrief(input: BriefInput): ContentBrief {
  const hashtags = buildHashtags(input);
  return {
    title: clean(input.title),
    idea: clean(input.idea || ""),
    pillar: input.pillar || "",
    platform: input.platform || "",
    format: input.format || "",
    hooks: buildHooks(input),
    concepts: buildConcepts(input),
    hashtags,
    titleVariations: buildTitleVariations(input),
    caption: buildCaption(input, hashtags),
    ctas: [
      "Follow for more like this",
      "Save this so you don't forget",
      "Comment your biggest struggle with this",
      "Share this with a friend who needs it",
    ],
    thumbnailIdeas: [
      "Bold 3–4 word text + your face reacting",
      "Before / after split with a clear contrast",
      "A single striking visual + one-word overlay",
    ],
    postingTips: platformTips(input.platform, input.format),
  };
}

function platformTips(platform?: string, format?: string): string[] {
  const p = (platform || "").toLowerCase();
  const f = (format || "").toLowerCase();
  const tips: string[] = [
    "Hook in the first 3 seconds — lead with the payoff, not the intro.",
    "Add on-screen captions; most people watch on mute.",
  ];
  if (p.includes("insta")) {
    tips.push("Post Reels 7–9 PM local; put keywords in the caption for SEO.");
    tips.push("Use 3–8 focused hashtags rather than the max.");
  } else if (p.includes("you")) {
    tips.push(f.includes("short")
      ? "Loop the ending back to the start to boost replays."
      : "Front-load value; design a click-worthy title + thumbnail pair.");
  } else if (p.includes("tik")) {
    tips.push("Ride a trending sound and reply to comments with follow-up videos.");
  } else {
    tips.push("Match the format's native trends and post consistently.");
  }
  tips.push("End with one clear call-to-action.");
  return tips;
}

// A polished markdown version of the brief — used for copy + save-to-notes.
export function briefToMarkdown(b: ContentBrief): string {
  const lines: string[] = [];
  lines.push(`# Creative Brief — ${b.title}`);
  const meta = [b.pillar, b.platform, b.format].filter(Boolean).join(" · ");
  if (meta) lines.push(`_${meta}_`);
  if (b.idea) lines.push(`\n**Idea:** ${b.idea}`);

  lines.push(`\n## Hook options`);
  b.hooks.forEach((h) => lines.push(`- ${h}`));

  lines.push(`\n## 3 Concept directions`);
  b.concepts.forEach((c, i) => {
    lines.push(`\n### ${i + 1}. ${c.angle}`);
    lines.push(`${c.premise}`);
    lines.push(`- **Hook:** ${c.hook}`);
    lines.push(`- **Outline:**`);
    c.outline.forEach((o) => lines.push(`  - ${o}`));
    lines.push(`- **Why it works:** ${c.why}`);
  });

  lines.push(`\n## Title variations`);
  b.titleVariations.forEach((t) => lines.push(`- ${t}`));

  lines.push(`\n## Hashtags`);
  lines.push(b.hashtags.join(" "));

  lines.push(`\n## Caption`);
  lines.push(b.caption);

  lines.push(`\n## Call-to-action ideas`);
  b.ctas.forEach((c) => lines.push(`- ${c}`));

  lines.push(`\n## Thumbnail / cover ideas`);
  b.thumbnailIdeas.forEach((t) => lines.push(`- ${t}`));

  lines.push(`\n## Posting tips`);
  b.postingTips.forEach((t) => lines.push(`- ${t}`));

  return lines.join("\n");
}

// A ready-to-paste prompt for any external AI tool (free ChatGPT, Gemini…).
export function buildAIPrompt(input: BriefInput): string {
  const meta = [
    input.pillar && `Content pillar: ${input.pillar}`,
    input.platform && `Platform: ${input.platform}`,
    input.format && `Format: ${input.format}`,
  ]
    .filter(Boolean)
    .join("\n");
  return [
    `You are an expert short-form and long-form content strategist. Help me plan a video.`,
    ``,
    `Title: ${clean(input.title) || "(untitled)"}`,
    input.idea ? `My idea / description: ${clean(input.idea)}` : `My idea / description: (I'll expand on the title above)`,
    meta,
    ``,
    `Please give me:`,
    `1. 6 scroll-stopping hook options.`,
    `2. 3 distinct concept directions — for each: the angle, a one-line premise, the best hook, a beat-by-beat outline, and why it will perform.`,
    `3. 5 title/thumbnail variations.`,
    `4. A set of 10–15 relevant hashtags.`,
    `5. A ready-to-post caption/description.`,
    `6. 3 strong call-to-action options.`,
    `7. Platform-specific tips to maximize reach and watch-time.`,
    ``,
    `Make everything specific to my topic — no generic filler.`,
  ]
    .filter((l) => l !== undefined)
    .join("\n");
}

// Draft a working script locally from the production plan's talking points and
// shots. It's a scaffold to edit, not a finished script — but it turns a bare
// list of points into a shootable beat sheet in one click.
export function buildScriptDraft(input: {
  title: string;
  hook?: string;
  talkingPoints?: string[];
  shots?: { shotType?: string; description?: string; location?: string }[];
}): string {
  const points = (input.talkingPoints || []).map((p) => p.trim()).filter(Boolean);
  const shots = (input.shots || []).filter((s) => (s.shotType || s.description || "").trim());
  const lines: string[] = [];

  lines.push(`# ${input.title || "Untitled"} — script draft`, "");
  lines.push("## Hook (0:00–0:05)");
  lines.push(input.hook?.trim() || "Open with your strongest promise or a pattern-break line.", "");

  if (points.length) {
    lines.push("## Body");
    points.forEach((p, i) => {
      lines.push(`### Beat ${i + 1}: ${p}`);
      lines.push(`- Say: (make your point about "${p}" in 1–2 punchy sentences)`);
      lines.push(`- Show: (b-roll / demo that proves it)`, "");
    });
  } else {
    lines.push("## Body");
    lines.push("- Add talking points in the Production tab to auto-expand this section.", "");
  }

  if (shots.length) {
    lines.push("## Shot cues");
    shots.forEach((s, i) => {
      const label = [s.shotType, s.description].filter(Boolean).join(" — ");
      lines.push(`${i + 1}. ${label}${s.location ? ` @ ${s.location}` : ""}`);
    });
    lines.push("");
  }

  lines.push("## Outro / CTA");
  lines.push("Recap the payoff in one line, then a single clear call-to-action.");

  return lines.join("\n");
}

// ---- Idea Corner: offline idea brief ----
// Turns a title + category into a starter validation scaffold (framing, SWOT
// prompts, risks, advantages, and a validation checklist) the user can accept
// into empty fields and then edit. Template-based, no network.
export interface IdeaBrief {
  oneLiner: string;
  problem: string;
  solution: string;
  uniqueValue: string;
  targetMarket: string;
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  advantages: string[];
  risks: string[];
  validation: string[];
}

export function buildIdeaBrief(input: {
  title: string;
  category?: string;
  oneLiner?: string;
}): IdeaBrief {
  const topic = topicPhrase(input.title, input.oneLiner);
  const title = clean(input.title) || "This idea";
  const cat = (input.category || "idea").toLowerCase().replace(/_/g, " ");

  return {
    oneLiner:
      input.oneLiner?.trim() ||
      `${title}: a ${cat} that helps a specific audience with ${topic}.`,
    problem: `Who struggles with ${topic}, and what does that cost them today? Describe the pain, how often it happens, and how they cope now.`,
    solution: `How ${title} solves ${topic}: the core offering, how it works in one or two steps, and the single outcome it delivers.`,
    uniqueValue: `Why ${title} is hard to copy — the unfair advantage (unique insight, audience, tech, distribution, or speed).`,
    targetMarket: `Primary audience for ${topic}: who they are, where they already hang out, and why they'd pay attention now.`,
    swot: {
      strengths: [
        `Clear focus on ${topic}`,
        "Founder insight / existing audience",
      ],
      weaknesses: ["Unproven demand", "Limited budget / bandwidth to start"],
      opportunities: [
        `Growing interest in ${topic}`,
        "Underserved niche or new distribution channel",
      ],
      threats: ["Established competitors", "Trend / platform risk"],
    },
    advantages: [
      `Speed to launch a first version of ${title}`,
      "Direct line to the target audience for feedback",
    ],
    risks: [
      `Nobody actually wants ${topic} solved this way`,
      "Costs run higher than expected before revenue",
      "Hard to reach the audience affordably",
    ],
    validation: [
      "Write the problem statement in one sentence",
      "Talk to 5 people in the target audience",
      "Confirm they currently pay / spend time to solve this",
      "Define the smallest testable version (MVP)",
      "Estimate startup budget and monthly running cost",
      "Identify the first distribution channel",
      "Set a success metric for a 30-day test",
    ],
  };
}
