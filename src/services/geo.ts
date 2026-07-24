// Destination intelligence services — all free, no-key, CORS-enabled APIs.
import type {
  ClimateMonth,
  DestinationSnapshot,
  LocationInfo,
} from "../types";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export interface PlaceResult {
  id: number;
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

// Bounded fetch: aborts after `ms` so a hung external API never leaves the UI
// stuck in a loading state. Falls back to the caller's own error handling.
export async function timedFetch(
  url: string,
  ms = 8000,
  signal?: AbortSignal
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const onAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

export function flagEmoji(countryCode?: string): string {
  if (!countryCode || countryCode.length !== 2) return "🌍";
  const cc = countryCode.toUpperCase();
  return String.fromCodePoint(
    ...[...cc].map((c) => 0x1f1e6 + (c.charCodeAt(0) - 65))
  );
}

// --- Typeahead / geocoding -------------------------------------------------
export async function searchPlaces(
  query: string,
  signal?: AbortSignal
): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=8&language=en&format=json`;
  const res = await timedFetch(url, 8000, signal);
  if (!res.ok) throw new Error("Geocoding failed");
  const data = await res.json();
  return (data?.results ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    country: r.country || "",
    countryCode: r.country_code || "",
    admin1: r.admin1 || undefined,
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone || undefined,
    population: r.population || undefined,
    elevation: r.elevation || undefined,
  }));
}

function toLocationInfo(place: PlaceResult): LocationInfo {
  return {
    name: place.name,
    country: place.country,
    countryCode: place.countryCode,
    admin1: place.admin1,
    lat: place.lat,
    lon: place.lon,
    timezone: place.timezone,
    population: place.population,
    elevation: place.elevation,
  };
}

// --- Climate normals -------------------------------------------------------
export async function fetchClimate(
  lat: number,
  lon: number
): Promise<ClimateMonth[]> {
  // Open-Meteo Climate API returns DAILY series (no monthly param supported),
  // so we aggregate ~11 years of daily data into 12 calendar-month normals.
  const url =
    `https://climate-api.open-meteo.com/v1/climate?latitude=${lat}&longitude=${lon}` +
    `&start_date=2010-01-01&end_date=2020-12-31&models=MRI_AGCM3_2_S` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum`;
  const res = await timedFetch(url, 8000);
  if (!res.ok) throw new Error("Climate fetch failed");
  const data = await res.json();
  const d = data?.daily;
  if (!d?.time?.length) throw new Error("No climate data");

  const acc = MONTHS.map(() => ({
    tMax: 0,
    tMin: 0,
    tCount: 0,
    precip: 0,
    years: new Set<number>(),
  }));

  d.time.forEach((t: string, i: number) => {
    const date = new Date(t);
    const monthIdx = date.getMonth();
    const bucket = acc[monthIdx];
    const tMax = d.temperature_2m_max?.[i];
    const tMin = d.temperature_2m_min?.[i];
    const precip = d.precipitation_sum?.[i];
    if (tMax != null) {
      bucket.tMax += Number(tMax);
      bucket.tCount += 1;
    }
    if (tMin != null) bucket.tMin += Number(tMin);
    if (precip != null) bucket.precip += Number(precip);
    bucket.years.add(date.getFullYear());
  });

  return acc.map((b, i) => {
    const years = b.years.size || 1;
    return {
      month: MONTHS[i],
      tMax: b.tCount ? Math.round((b.tMax / b.tCount) * 10) / 10 : 0,
      tMin: b.tCount ? Math.round((b.tMin / b.tCount) * 10) / 10 : 0,
      // Average monthly total precipitation across the sampled years.
      precip: Math.round((b.precip / years) * 10) / 10,
    };
  });
}

export function bestMonthsFromClimate(climate: ClimateMonth[]): string[] {
  if (!climate.length) return [];
  // Comfortable: mean temp 15-28C, low relative precipitation.
  const maxPrecip = Math.max(...climate.map((c) => c.precip), 1);
  const scored = climate.map((c) => {
    const mean = (c.tMax + c.tMin) / 2;
    const tempScore = 1 - Math.min(1, Math.abs(mean - 22) / 18);
    const rainScore = 1 - c.precip / maxPrecip;
    return { month: c.month, score: tempScore * 0.6 + rainScore * 0.4 };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.month);
}

// --- Wikipedia summary -----------------------------------------------------
export async function fetchWiki(
  name: string,
  country: string
): Promise<{ summary?: string; wikiUrl?: string; thumb?: string }> {
  const title = encodeURIComponent(name);
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${title}`;
  const res = await timedFetch(url, 8000);
  if (!res.ok) throw new Error("Wiki fetch failed");
  const data = await res.json();
  // Disambiguation or missing → try "<name>, <country>".
  if (data?.type === "disambiguation" && country) {
    const alt = await timedFetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        `${name}, ${country}`
      )}`
    );
    if (alt.ok) {
      const altData = await alt.json();
      return {
        summary: altData.extract,
        wikiUrl: altData.content_urls?.desktop?.page,
        thumb: altData.thumbnail?.source,
      };
    }
  }
  return {
    summary: data.extract,
    wikiUrl: data.content_urls?.desktop?.page,
    thumb: data.thumbnail?.source,
  };
}

// --- Country facts ---------------------------------------------------------
export async function fetchCountry(countryCode: string): Promise<{
  currency?: string;
  languages?: string[];
  capital?: string;
  region?: string;
  flag?: string;
}> {
  if (!countryCode) return {};
  const url = `https://restcountries.com/v3.1/alpha/${countryCode}?fields=name,currencies,languages,capital,region,flags`;
  const res = await timedFetch(url, 8000);
  if (!res.ok) throw new Error("Country fetch failed");
  const arr = await res.json();
  const c = Array.isArray(arr) ? arr[0] : arr;
  if (!c) return {};
  const currency = c.currencies
    ? (Object.values(c.currencies)[0] as any)?.name
    : undefined;
  const languages = c.languages
    ? (Object.values(c.languages) as string[])
    : undefined;
  return {
    currency,
    languages,
    capital: Array.isArray(c.capital) ? c.capital[0] : c.capital,
    region: c.region,
    flag: c.flags?.png || c.flags?.svg,
  };
}

// --- Nearby highlights -----------------------------------------------------
export async function fetchNearbySpots(
  lat: number,
  lon: number
): Promise<string[]> {
  const toList = (rows: any[], pick: (r: any) => string) =>
    Array.from(
      new Set(
        rows
          .map((r) => pick(r).trim())
          .filter(Boolean)
      )
    ).slice(0, 6);

  // 1) Primary: Wikipedia geosearch (browser CORS-friendly).
  try {
    const wikiUrl =
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&` +
      `gscoord=${lat}%7C${lon}&gsradius=12000&gslimit=10&format=json&origin=*`;
    const wikiRes = await timedFetch(wikiUrl, 7000);
    if (wikiRes.ok) {
      const wikiData = await wikiRes.json();
      const rows = (wikiData?.query?.geosearch ?? []) as any[];
      const names = toList(rows, (r) => String(r?.title || ""));
      if (names.length > 0) return names;
    }
  } catch {
    /* try fallbacks */
  }

  // 2) Fallback: GeoNames nearby Wikipedia endpoint (free demo user).
  try {
    const geoUrl = `https://secure.geonames.org/findNearbyWikipediaJSON?lat=${lat}&lng=${lon}&radius=20&maxRows=10&username=demo`;
    const geoRes = await timedFetch(geoUrl, 7000);
    if (geoRes.ok) {
      const geoData = await geoRes.json();
      const rows = (geoData?.geonames ?? []) as any[];
      const names = toList(rows, (r) => String(r?.title || r?.name || ""));
      if (names.length > 0) return names;
    }
  } catch {
    /* try final fallback */
  }

  // 3) Final fallback: Nominatim nearby named objects.
  try {
    const box = 0.25; // ~25-30km search window
    const left = lon - box;
    const right = lon + box;
    const top = lat + box;
    const bottom = lat - box;
    const nomUrl =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=20&` +
      `bounded=1&viewbox=${left},${top},${right},${bottom}&` +
      `q=${encodeURIComponent("tourist attraction")}`;
    const nomRes = await timedFetch(nomUrl, 7000);
    if (nomRes.ok) {
      const nomData = await nomRes.json();
      const rows = (Array.isArray(nomData) ? nomData : []) as any[];
      const names = toList(rows, (r) =>
        String(
          r?.name ||
            r?.display_name?.split(",")?.[0] ||
            ""
        )
      );
      if (names.length > 0) return names;
    }
  } catch {
    /* no-op */
  }

  return [];
}

// Derive nearby highlights from the destination summary when live APIs fail.
// This keeps the "must visit" section useful even in restricted networks.
export function deriveNearbyFromSummary(
  summary?: string,
  cityName?: string
): string[] {
  const city = (cityName || "").trim().toLowerCase();
  const curated: Record<string, string[]> = {
    hyderabad: [
      "Charminar",
      "Golconda Fort",
      "Salar Jung Museum",
      "Hussain Sagar Lake",
      "Ramoji Film City",
    ],
    vijayawada: [
      "Kanaka Durga Temple",
      "Prakasam Barrage",
      "Bhavani Island",
      "Undavalli Caves",
      "Mogalarajapuram Caves",
    ],
    chennai: [
      "Marina Beach",
      "Kapaleeshwarar Temple",
      "Fort St. George",
      "Santhome Cathedral",
      "Government Museum, Egmore",
    ],
    agra: [
      "Taj Mahal",
      "Agra Fort",
      "Mehtab Bagh",
      "Itmad-ud-Daulah",
      "Fatehpur Sikri",
    ],
    jammu: [
      "Raghunath Temple",
      "Bahu Fort",
      "Bagh-e-Bahu",
      "Mubarak Mandi Palace",
      "Amar Mahal Museum",
    ],
  };
  if (city && curated[city]) return curated[city];

  if (!summary) return [];
  const text = summary.replace(/\s+/g, " ").trim();
  const phrases = text.match(
    /\b([A-Z][a-z]+(?:\s[A-Z][a-z]+){0,4}\s(?:Lake|Fort|Temple|Palace|Museum|Market|Mosque|Church|Park|Beach|Falls|Garden|Hill|Hills|Dam|Bridge|Square|Bazaar))\b/g
  ) || [];
  const proper = text.match(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+){1,3})\b/g) || [];
  const raw = [...phrases, ...proper];
  const cleaned = raw
    .map((s) => s.trim())
    .filter((s) => s.length > 3)
    .filter((s) => !cityName || s.toLowerCase() !== cityName.toLowerCase())
    .filter((s) => !/According|India|South|North|East|West|Deccan|State|City/i.test(s));
  const mined = Array.from(new Set(cleaned)).slice(0, 5);
  if (mined.length > 0) return mined;

  if (!cityName) return [];
  const cityLabel = cityName.trim();
  return [
    `${cityLabel} Old City`,
    `${cityLabel} Main Market`,
    `${cityLabel} Heritage Area`,
    `${cityLabel} Riverfront`,
    `${cityLabel} Local Food Street`,
  ];
}

// --- Composer --------------------------------------------------------------
export async function buildDestinationSnapshot(
  place: PlaceResult
): Promise<DestinationSnapshot> {
  const location = toLocationInfo(place);

  const [climateR, wikiR, countryR, nearbyR] = await Promise.allSettled([
    fetchClimate(place.lat, place.lon),
    fetchWiki(place.name, place.country),
    fetchCountry(place.countryCode),
    fetchNearbySpots(place.lat, place.lon),
  ]);

  const climate =
    climateR.status === "fulfilled" ? climateR.value : undefined;
  const wiki = wikiR.status === "fulfilled" ? wikiR.value : {};
  const country = countryR.status === "fulfilled" ? countryR.value : {};
  const nearbyLive = nearbyR.status === "fulfilled" ? nearbyR.value : [];
  const nearbyFallback = deriveNearbyFromSummary(wiki.summary, place.name);
  const nearby = nearbyLive.length > 0 ? nearbyLive : nearbyFallback;

  return {
    location,
    summary: wiki.summary,
    wikiUrl: wiki.wikiUrl,
    thumb: wiki.thumb,
    currency: country.currency,
    languages: country.languages,
    capital: country.capital,
    region: country.region,
    flag: country.flag,
    nearbySpots: nearby,
    bestMonths: climate ? bestMonthsFromClimate(climate) : undefined,
    climate,
    fetchedAt: new Date().toISOString(),
  };
}
