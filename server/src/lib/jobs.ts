/**
 * Multi-source job fetching system.
 * Fetches from 5 APIs in parallel, normalizes to one format, merges results.
 * If any single API fails, the others still return.
 */

import fetch from "node-fetch";

// ============================================================
// NORMALIZED JOB TYPE
// ============================================================

export type NormalizedJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  type: string;
  url: string;
  salary?: string;
  source: string;
  locked: boolean;
  match: string;
  why: string;
  strengths: string[];
  risks: string[];
  recommendation: string;
};

// ============================================================
// INDIVIDUAL API FETCHERS
// ============================================================

type FetchInput = {
  query: string;
  location: string;
  isRemote: boolean;
};

// --- 1. JOOBLE ---

async function fetchJooble(input: FetchInput): Promise<NormalizedJob[]> {
  const apiKey = process.env.JOOBLE_API_KEY;
  if (!apiKey) return [];

  const res = await fetch(`https://jooble.org/api/${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      keywords: input.query,
      location: input.location || "Germany",
    }),
  });

  const data: any = await res.json();

  return (data.jobs || []).slice(0, 20).map((job: any, i: number) => ({
    id: `jooble-${job.id || i}`,
    title: job.title || "Untitled",
    company: job.company || "Unbekannt",
    location: job.location || "Deutschland",
    type: job.type || "Vollzeit",
    url: job.link || "",
    salary: job.salary || undefined,
    source: "Jooble",
    locked: false,
    match: "Live",
    why: "Echter Job aus dem Markt.",
    strengths: ["Echter Job", "Direkter Link"],
    risks: ["Details prüfen"],
    recommendation: "Stelle genauer prüfen.",
  }));
}

// --- 2. JSEARCH (RapidAPI) ---

async function fetchJSearch(input: FetchInput): Promise<NormalizedJob[]> {
  const apiKey = process.env.JSEARCH_API_KEY;
  if (!apiKey) return [];

  const params = new URLSearchParams({
    query: `${input.query} in ${input.location || "Germany"}`,
    page: "1",
    num_pages: "1",
  });
  if (input.isRemote) params.set("remote_jobs_only", "true");

  const res = await fetch(`https://jsearch.p.rapidapi.com/search?${params}`, {
    headers: {
      "X-RapidAPI-Key": apiKey,
      "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
    },
  });

  const data: any = await res.json();

  return (data.data || []).slice(0, 20).map((job: any, i: number) => ({
    id: `jsearch-${job.job_id || i}`,
    title: job.job_title || "Untitled",
    company: job.employer_name || "Unknown",
    location: job.job_city ? `${job.job_city}, ${job.job_country}` : job.job_country || "Remote",
    type: job.job_employment_type || "Full-time",
    url: job.job_apply_link || "",
    salary: job.job_min_salary ? `${job.job_min_salary}–${job.job_max_salary}` : undefined,
    source: "JSearch",
    locked: false,
    match: "Live",
    why: "Echter Job aus dem Markt.",
    strengths: ["Internationale Quelle", "Detaillierte Daten"],
    risks: ["Evtl. englischsprachig"],
    recommendation: "Sprache und Anforderungen prüfen.",
  }));
}

// --- 3. ADZUNA ---

async function fetchAdzuna(input: FetchInput): Promise<NormalizedJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];

  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    what: input.query,
    where: input.location || "Deutschland",
    results_per_page: "10",
    content_type: "application/json",
  });

  const res = await fetch(`https://api.adzuna.com/v1/api/jobs/de/search/1?${params}`);

  const data: any = await res.json();

  return (data.results || []).slice(0, 20).map((job: any, i: number) => ({
    id: `adzuna-${job.id || i}`,
    title: job.title || "Untitled",
    company: job.company?.display_name || "Unbekannt",
    location: job.location?.display_name || "Deutschland",
    type: job.contract_time === "full_time" ? "Vollzeit" : job.contract_time === "part_time" ? "Teilzeit" : "Vollzeit",
    url: job.redirect_url || "",
    salary: job.salary_min ? `${Math.round(job.salary_min)}–${Math.round(job.salary_max || job.salary_min)}€` : undefined,
    source: "Adzuna",
    locked: false,
    match: "Live",
    why: "Echter Job aus dem Markt.",
    strengths: ["Deutsche Quelle", "Gehaltsdaten verfügbar"],
    risks: ["Details variieren"],
    recommendation: "Gehalt und Anforderungen prüfen.",
  }));
}

// --- 4. ARBEITNOW (public, no key) ---

async function fetchArbeitnow(input: FetchInput): Promise<NormalizedJob[]> {
  const params = new URLSearchParams({
    search: input.query,
  });
  if (input.location) params.set("location", input.location);

  const res = await fetch(`https://www.arbeitnow.com/api/job-board-api?${params}`);

  const data: any = await res.json();

  return (data.data || []).slice(0, 20).map((job: any, i: number) => ({
    id: `arbeitnow-${job.slug || i}`,
    title: job.title || "Untitled",
    company: job.company_name || "Unbekannt",
    location: job.location || "Deutschland",
    type: job.remote ? "Remote" : "Vor Ort",
    url: job.url || `https://www.arbeitnow.com/view/${job.slug}`,
    salary: undefined,
    source: "Arbeitnow",
    locked: false,
    match: "Live",
    why: "Echter Job aus dem deutschen Markt.",
    strengths: ["Deutscher Markt", "Aktuelle Stelle"],
    risks: ["Kein Gehalt angegeben"],
    recommendation: "Direkt auf der Seite prüfen.",
  }));
}

// --- 5. THE MUSE (public, no key) ---

async function fetchTheMuse(input: FetchInput): Promise<NormalizedJob[]> {
  const params = new URLSearchParams({
    page: "0",
    descending: "true",
  });
  if (input.query) params.set("category", input.query);
  if (input.location) params.set("location", input.location);

  const res = await fetch(`https://www.themuse.com/api/public/jobs?${params}`);

  const data: any = await res.json();

  return (data.results || []).slice(0, 20).map((job: any, i: number) => {
    const locations = (job.locations || []).map((l: any) => l.name).join(", ");
    return {
      id: `muse-${job.id || i}`,
      title: job.name || "Untitled",
      company: job.company?.name || "Unknown",
      location: locations || "Remote / International",
      type: job.type || "Full-time",
      url: job.refs?.landing_page || "",
      salary: undefined,
      source: "The Muse",
      locked: false,
      match: "Live",
      why: "Internationale Stelle.",
      strengths: ["Internationale Quelle", "Firmenprofile verfügbar"],
      risks: ["Evtl. nicht in Deutschland", "Englischsprachig"],
      recommendation: "Standort und Sprache prüfen.",
    };
  });
}

// ============================================================
// SAFE WRAPPER — catches errors per source
// ============================================================

async function safeFetch(
  name: string,
  fn: () => Promise<NormalizedJob[]>
): Promise<NormalizedJob[]> {
  try {
    const results = await fn();
    if (results.length > 0) {
      console.log(`✅ ${name}: ${results.length} jobs`);
    }
    return results;
  } catch (err: any) {
    console.error(`❌ ${name} failed:`, err?.message || err);
    return [];
  }
}

// ============================================================
// MAIN: getAllJobs — fetch from all sources, merge, deduplicate
// ============================================================

/**
 * Fetch jobs using multiple query variations for better coverage.
 * Each query is searched across all sources in parallel.
 */
export async function getAllJobs(input: FetchInput, extraQueries?: string[]): Promise<NormalizedJob[]> {
  // Build query variations for broader coverage
  const queries = [input.query];
  if (extraQueries) queries.push(...extraQueries);
  // Deduplicate queries
  const uniqueQueries = [...new Set(queries.map(q => q.toLowerCase()))].slice(0, 4);

  // Fetch all queries across all sources in parallel
  const allFetches: Promise<NormalizedJob[]>[] = [];
  for (const q of uniqueQueries) {
    const queryInput = { ...input, query: q };
    allFetches.push(safeFetch(`Jooble[${q}]`, () => fetchJooble(queryInput)));
    allFetches.push(safeFetch(`JSearch[${q}]`, () => fetchJSearch(queryInput)));
    allFetches.push(safeFetch(`Adzuna[${q}]`, () => fetchAdzuna(queryInput)));
    allFetches.push(safeFetch(`Arbeitnow[${q}]`, () => fetchArbeitnow(queryInput)));
    allFetches.push(safeFetch(`Muse[${q}]`, () => fetchTheMuse(queryInput)));
  }

  const results = await Promise.all(allFetches);

  // Merge all results
  const all = results.flat();

  // Deduplicate by title+company (case-insensitive)
  const seen = new Set<string>();
  const unique = all.filter((job) => {
    const key = `${job.title.toLowerCase()}|${job.company.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  console.log(`📊 Total jobs: ${all.length}, unique: ${unique.length}`);

  return unique;
}

// ============================================================
// BACKWARD-COMPATIBLE WRAPPER
// ============================================================

/**
 * Drop-in replacement for the old searchRealJobs.
 * Same signature, same return shape. Uses getAllJobs internally.
 */
export async function searchRealJobs(
  input: { query: string; location?: string; page?: number; isRemote?: boolean; extraQueries?: string[] },
  isPremium: boolean
): Promise<NormalizedJob[]> {
  return getAllJobs({
    query: input.query,
    location: input.location || "",
    isRemote: input.isRemote || false,
  }, input.extraQueries);
}
