// Pure helpers for the research worker: parsing Claude's answers, cleaning records,
// matching them to what's already in the database, and reading web pages politely.
import { createHash } from "node:crypto";

export const SPORTS = ["Basketball", "Football", "Baseball", "Softball", "Soccer", "Volleyball", "Track & Field", "Cross Country",
  "Wrestling", "Swimming & Diving", "Tennis", "Golf", "Beach Volleyball", "Lacrosse", "Gymnastics", "Field Hockey", "Ice Hockey",
  "Cycling", "Archery", "Judo", "Boxing", "Mixed Martial Arts", "Badminton"];
export const LEVELS = ["NCAA Division I", "NCAA Division II", "NCAA Division III", "NCAA (division not listed)", "NAIA", "NJCAA (Junior College)",
  "College (level not listed)", "Professional", "Not playing in college"];
export const CONFERENCES = ["6A", "5A", "4A", "3A", "2A", "1A"];

export function slugify(t) {
  return String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
export function sha(text) { return createHash("sha256").update(String(text)).digest("hex").slice(0, 16); }
export function personKey(name) {
  // "Jamie R. Cruz Jr." and "jamie cruz" match
  return slugify(String(name ?? "").replace(/\b(jr|sr|ii|iii|iv)\b\.?/gi, "").replace(/\b[a-z]\.\s*/gi, " "));
}

/** Pull the JSON object out of Claude's final answer (fenced or bare). */
export function extractJson(text) {
  const t = String(text ?? "");
  const fence = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
  const candidates = fence.length ? fence.reverse() : [];
  const first = t.indexOf("{"), last = t.lastIndexOf("}");
  if (first >= 0 && last > first) candidates.push(t.slice(first, last + 1));
  for (const c of candidates) {
    try { const v = JSON.parse(c); if (v && typeof v === "object") return v; } catch { /* try next */ }
  }
  throw new Error("No JSON object in the model's answer");
}

export function normSport(s) {
  const k = slugify(s);
  const alias = { "track-and-field": "Track & Field", track: "Track & Field", "swimming-and-diving": "Swimming & Diving", swimming: "Swimming & Diving",
    "swim-dive": "Swimming & Diving", "cross-country": "Cross Country", xc: "Cross Country", "beach-volleyball": "Beach Volleyball",
    "boys-basketball": "Basketball", "girls-basketball": "Basketball", "boys-soccer": "Soccer", "girls-soccer": "Soccer",
    "boys-volleyball": "Volleyball", "girls-volleyball": "Volleyball", "flag-football": "Football" };
  return SPORTS.find((x) => slugify(x) === k) ?? alias[k] ?? null;
}

/** Map honor wording used by the AIA and newspapers onto the site's three honors. */
export function normAward(type) {
  const t = String(type ?? "").toLowerCase();
  if (!t) return null;
  if (/honou?rable/.test(t)) return "Honorable Mention";
  if (/all[\s-]*state|first[\s-]*team state|state player of the year/.test(t)) return "All-State";
  if (/all[\s-]*(region|league|conference|section|area|metro|division)/.test(t)) return "All-League";
  return null;
}

export function normLevel(level, path) {
  const t = String(level ?? "").toLowerCase();
  if (!t) return path === "Pro" ? "Professional" : null;
  if (/pro|mlb|nba|nfl|wnba|mls|nwsl|overseas|minor league/.test(t)) return "Professional";
  if (/juco|junior college|njcaa|community college/.test(t)) return "NJCAA (Junior College)";
  if (/naia/.test(t)) return "NAIA";
  if (/(division|d)\s*(iii|3)\b/.test(t)) return "NCAA Division III";
  if (/(division|d)\s*(ii|2)\b/.test(t)) return "NCAA Division II";
  if (/(division|d)\s*(i|1)\b|fbs|fcs/.test(t)) return "NCAA Division I";
  if (/not playing|none/.test(t)) return "Not playing in college";
  return LEVELS.includes(level) ? level : null;
}

function year(v, lo = 1950, hi = new Date().getFullYear() + 1) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
}
function clean(s, max = 200) {
  const v = String(s ?? "").replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : null;
}
export function httpsOnly(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const url = typeof x === "string" ? x : x?.url;
    if (typeof url === "string" && /^https:\/\/[^\s]+$/.test(url) && !out.some((o) => o.url === url)) out.push({ url, title: clean(x?.title, 160) });
  }
  return out;
}

/**
 * Clean one athlete from the model. Returns null when it can't be used, including anyone
 * who hasn't graduated yet: the site only covers alumni, never current students.
 */
export function cleanAthlete(a, { thisYear = new Date().getFullYear() } = {}) {
  const name = clean(a?.name, 80);
  const sport = normSport(a?.sport);
  const gradYear = year(a?.gradYear ?? a?.grad_year ?? a?.classOf);
  if (!name || !sport || !gradYear) return null;
  if (gradYear > thisYear) return null;                       // still in high school
  if (!/\s/.test(name)) return null;                           // need a full name
  let path = ["College", "Pro", "Coaching", "Other"].includes(a?.path) ? a.path : null;
  const collegeLevel = normLevel(a?.collegeLevel ?? a?.college_level, path);
  if (!path) path = collegeLevel === "Professional" ? "Pro" : a?.college ? "College" : null;
  const awards = [];
  for (const w of Array.isArray(a?.awards) ? a.awards : []) {
    const type = normAward(w?.type ?? w);
    const y = year(w?.year, 1950, thisYear);
    if (type && !awards.some((x) => x.type === type && x.year === y)) awards.push({ type, year: y });
  }
  return {
    name, sport, gradYear, path,
    position: clean(a?.position, 40),
    college: clean(a?.college, 90),
    collegeLevel,
    proTeam: clean(a?.proTeam ?? a?.pro_team, 90),
    awards,
    evidence: clean(a?.evidence, 400),
    sources: httpsOnly(a?.sources),
    confidence: Math.max(0, Math.min(1, Number(a?.confidence) || 0.5))
  };
}

export function cleanSchool(s) {
  const name = clean(s?.name, 100);
  if (!name || !/\b(high school|high|academy|preparatory|prep|secondary)\b/i.test(name) || /\b(llc|inc|corp)\b/i.test(name)) return null;
  const conference = CONFERENCES.includes(String(s?.conference ?? "").toUpperCase()) ? String(s.conference).toUpperCase() : null;
  const website = /^https:\/\//.test(s?.website ?? "") ? s.website : null;
  return {
    slug: slugify(name), name, city: clean(s?.city, 60), conference, region: clean(s?.region, 60),
    mascot: clean(s?.mascot, 60), colors: clean(s?.colors, 60), website,
    sources: httpsOnly(s?.sources), confidence: Math.max(0, Math.min(1, Number(s?.confidence) || 0.6))
  };
}

export function cleanNews(n) {
  const title = clean(n?.title, 120);
  const src = httpsOnly([n?.sourceUrl ?? n?.url, ...(n?.sources ?? [])]);
  if (!title || !src.length) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(n?.date ?? "") ? n.date : null;
  const cats = ["League news", "Alumni spotlight", "Events", "Signings", "Fundraising", "School news"];
  return { title, summary: clean(n?.summary, 400), date: d, cat: cats.includes(n?.category) ? n.category : "Alumni spotlight",
    sourceUrl: src[0].url, sources: src, confidence: Math.max(0, Math.min(1, Number(n?.confidence) || 0.5)) };
}

/**
 * Compare a found athlete with the database's record for the same person.
 * Returns the queue items to create: a new athlete, new awards, or a correction.
 */
export function planAthlete(found, school, existing) {
  const items = [];
  const base = { school: school.name, school_slug: school.slug };
  if (!existing) {
    items.push({
      kind: "athlete", target_id: null,
      payload: { ...base, name: found.name, sport: found.sport, position: found.position, gradYear: found.gradYear, path: found.path,
        college: found.college, collegeLevel: found.collegeLevel, proTeam: found.proTeam, awards: found.awards, evidence: found.evidence },
      summary: `${found.name} · ${found.sport} · ${school.name}`,
      dedupe_key: `athlete:${school.slug}:${slugify(found.sport)}:${personKey(found.name)}`
    });
    return items;
  }
  const have = new Set((existing.awards ?? []).map((w) => `${w.type}:${w.year ?? ""}`));
  for (const w of found.awards) {
    if (have.has(`${w.type}:${w.year ?? ""}`)) continue;
    items.push({
      kind: "award", target_id: existing.id,
      payload: { athlete: existing.name, athlete_id: existing.id, type: w.type, year: w.year, source_url: found.sources[0]?.url ?? null, evidence: found.evidence },
      summary: `${existing.name}: ${w.type}${w.year ? " " + w.year : ""}`,
      dedupe_key: `award:${existing.id}:${slugify(w.type)}:${w.year ?? ""}`
    });
  }
  const changes = {};
  for (const [k, ek] of [["college", "college"], ["collegeLevel", "collegeLevel"], ["path", "path"], ["proTeam", "proTeam"], ["position", "position"]]) {
    if (found[k] && String(found[k]).toLowerCase() !== String(existing[ek] ?? "").toLowerCase()) changes[k] = found[k];
  }
  if (Object.keys(changes).length) {
    const merged = { ...base, name: existing.name, sport: existing.sport, position: existing.position, gradYear: existing.gradYear, path: existing.path,
      college: existing.college, collegeLevel: existing.collegeLevel, proTeam: existing.proTeam, ...changes, evidence: found.evidence };
    items.push({
      kind: "correction", target_id: existing.id, payload: merged,
      summary: `${existing.name}: ${Object.entries(changes).map(([k, v]) => `${k} → ${v}`).join(", ")}`,
      dedupe_key: `correction:${existing.id}:${sha(JSON.stringify(changes))}`
    });
  }
  return items;
}

/* ---------- polite page reading ---------- */
export function robotsAllows(robotsTxt, path, agent = "AlumniLeagueBot") {
  const groups = [];
  let cur = null, lastWasAgent = false;
  for (const raw of String(robotsTxt ?? "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!lastWasAgent || !cur) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase()); lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (key === "allow" || key === "disallow")) cur.rules.push({ allow: key === "allow", path: val });
    }
  }
  const a = agent.toLowerCase();
  const mine = groups.filter((g) => g.agents.some((x) => x !== "*" && a.includes(x)));
  const use = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  let best = null;
  for (const g of use) for (const r of g.rules) {
    if (!r.path) continue;                                   // "Disallow:" with nothing allows everything
    const rx = new RegExp("^" + r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (rx.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return best ? best.allow : true;
}

export function htmlToText(html) {
  return String(html ?? "")
    .replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|article|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim();
}

/* ---------- logos ---------- */
// Pull likely logo images out of a page's HTML: og:image, icons, and <img> tags that look like a logo.
export function logoCandidates(html, pageUrl) {
  const out = [];
  const base = new URL(pageUrl);
  const abs = (u) => {
    try {
      const x = new URL(String(u).replace(/&amp;/g, "&").trim(), base);
      if (x.protocol === "http:" && x.hostname === base.hostname) x.protocol = "https:";
      return x.protocol === "https:" && x.href.length <= 600 && !/[\s<>"]/.test(x.href) ? x.href : null;
    } catch { return null; }
  };
  const attr = (tag, name) => { const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag); return m ? (m[2] ?? m[3] ?? m[4] ?? "") : ""; };
  const add = (u, score, why) => { const a = abs(u); if (a && !/\.(ico)(\?|$)/i.test(a) && !/sprite|placeholder|spacer|pixel|1x1|blank\./i.test(a)) out.push({ url: a, score, why }); };
  const s = String(html ?? "").slice(0, 3_000_000);
  for (const m of s.matchAll(/<meta\b[^>]*>/gi)) {
    const p = (attr(m[0], "property") || attr(m[0], "name")).toLowerCase();
    if (p === "og:image" || p === "twitter:image") add(attr(m[0], "content"), 2, p);
  }
  for (const m of s.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attr(m[0], "rel").toLowerCase();
    if (rel.includes("apple-touch-icon")) add(attr(m[0], "href"), 3, "touch icon");
  }
  for (const m of s.matchAll(/<img\b[^>]*>/gi)) {
    const t = m[0], src = attr(t, "src") || attr(t, "data-src");
    const hay = [src, attr(t, "alt"), attr(t, "class"), attr(t, "id"), attr(t, "title")].join(" ").toLowerCase();
    let score = 0;
    if (/school-mascot|team-?logo|teamlogos|primary-?logo/.test(hay)) score += 6;
    if (/\blogo|mascot|crest|seal|emblem|athletics-?mark/.test(hay)) score += 4;
    if (/footer|partner|sponsor|social|facebook|twitter|instagram|youtube|app-?store|google-?play|advert/.test(hay)) score -= 6;
    if (score > 0) add(src, score, "img");
  }
  const seen = new Set();
  return out.filter((c) => !seen.has(c.url) && seen.add(c.url)).sort((a, b) => b.score - a.score).slice(0, 8);
}
