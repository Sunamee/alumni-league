import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanAthlete, cleanNews, cleanSchool, extractJson, normAward, normLevel, normSport, personKey, planAthlete, robotsAllows, htmlToText } from "./lib.mjs";

test("reads JSON from a fenced or bare answer", () => {
  assert.deepEqual(extractJson('Here you go:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('Sure. {"schools":[{"name":"X High School"}]} Done.'), { schools: [{ name: "X High School" }] });
  assert.throws(() => extractJson("no json here"));
});

test("maps AIA and newspaper honor names", () => {
  assert.equal(normAward("First Team All-State"), "All-State");
  assert.equal(normAward("All-Region 1st team"), "All-League");
  assert.equal(normAward("All-Conference"), "All-League");
  assert.equal(normAward("Honorable Mention All-State"), "Honorable Mention");
  assert.equal(normAward("Team captain"), null);
});

test("maps college levels and sports", () => {
  assert.equal(normLevel("NCAA D1"), "NCAA Division I");
  assert.equal(normLevel("Division II"), "NCAA Division II");
  assert.equal(normLevel("juco"), "NJCAA (Junior College)");
  assert.equal(normLevel("", "Pro"), "Professional");
  assert.equal(normLevel("signed with MLB club"), "Professional");
  assert.equal(normSport("Girls Basketball"), "Basketball");
  assert.equal(normSport("track and field"), "Track & Field");
  assert.equal(normSport("Pickleball"), null);
});

test("drops current students and incomplete people", () => {
  assert.equal(cleanAthlete({ name: "Jo Senior", sport: "Soccer", gradYear: 2027 }, { thisYear: 2026 }), null);
  assert.equal(cleanAthlete({ name: "Madonna", sport: "Soccer", gradYear: 2020 }, { thisYear: 2026 }), null);
  assert.equal(cleanAthlete({ name: "Jo Grad", sport: "Soccer" }, { thisYear: 2026 }), null);
  const a = cleanAthlete({ name: " Jamie  Cruz ", sport: "Girls Soccer", gradYear: "2021", college: "Arizona Christian University", collegeLevel: "NAIA",
    awards: [{ type: "All-Region", year: 2020 }, { type: "1st team All-State", year: 2021 }, { type: "1st team All-State", year: 2021 }],
    sources: ["https://example.org/a", "http://insecure.example/b", { url: "https://example.org/a" }] }, { thisYear: 2026 });
  assert.equal(a.name, "Jamie Cruz");
  assert.equal(a.sport, "Soccer");
  assert.equal(a.path, "College");
  assert.deepEqual(a.awards, [{ type: "All-League", year: 2020 }, { type: "All-State", year: 2021 }]);
  assert.deepEqual(a.sources.map((s) => s.url), ["https://example.org/a"]);
});

test("schools and news need usable fields", () => {
  assert.equal(cleanSchool({ name: "Random Business LLC" }), null);
  const s = cleanSchool({ name: "Desert Mesa High School", conference: "6a", website: "http://x.org" });
  assert.equal(s.slug, "desert-mesa-high-school");
  assert.equal(s.conference, "6A");
  assert.equal(s.website, null);
  assert.equal(cleanNews({ title: "No source" }), null);
  assert.equal(cleanNews({ title: "Signed", sourceUrl: "https://n.example/x", date: "2026-02-04" }).date, "2026-02-04");
});

test("plans new athletes, new awards and corrections", () => {
  const school = { slug: "desert-mesa-high-school", name: "Desert Mesa High School" };
  const found = cleanAthlete({ name: "Jamie Cruz", sport: "Soccer", gradYear: 2021, college: "Grand Canyon University", collegeLevel: "NCAA Division I",
    awards: [{ type: "All-State", year: 2021 }, { type: "All-League", year: 2020 }], sources: ["https://e.org/1"] }, { thisYear: 2026 });
  const fresh = planAthlete(found, school, null);
  assert.equal(fresh.length, 1);
  assert.equal(fresh[0].kind, "athlete");
  assert.equal(fresh[0].dedupe_key, "athlete:desert-mesa-high-school:soccer:jamie-cruz");

  const existing = { id: "a1", name: "Jamie Cruz", sport: "Soccer", gradYear: 2021, path: "College", college: "Arizona Christian University", collegeLevel: "NAIA",
    awards: [{ type: "All-State", year: 2021 }] };
  const plan = planAthlete(found, school, existing);
  assert.deepEqual(plan.map((p) => p.kind).sort(), ["award", "correction"]);
  const corr = plan.find((p) => p.kind === "correction");
  assert.equal(corr.payload.college, "Grand Canyon University");
  assert.equal(corr.payload.collegeLevel, "NCAA Division I");
  assert.equal(corr.target_id, "a1");
  // the same finding twice makes the same keys, so the queue doesn't fill with repeats
  assert.deepEqual(planAthlete(found, school, existing).map((p) => p.dedupe_key), plan.map((p) => p.dedupe_key));
});

test("person names match across small differences", () => {
  assert.equal(personKey("Jamie R. Cruz Jr."), personKey("jamie cruz"));
});

test("robots.txt rules", () => {
  const txt = "User-agent: *\nDisallow: /private\nAllow: /private/news\n\nUser-agent: BadBot\nDisallow: /";
  assert.equal(robotsAllows(txt, "/athletics/news"), true);
  assert.equal(robotsAllows(txt, "/private/roster"), false);
  assert.equal(robotsAllows(txt, "/private/news/1"), true);
  assert.equal(robotsAllows("User-agent: AlumniLeagueBot\nDisallow: /\n", "/x"), false);
  assert.equal(robotsAllows("User-agent: *\nDisallow:\n", "/x"), true);
  assert.equal(robotsAllows("", "/x"), true);
});

test("page text extraction drops scripts and markup", () => {
  assert.equal(htmlToText("<p>Hi&nbsp;<b>there</b></p><script>evil()</script><p>Bye</p>"), "Hi there\nBye");
});

import { logoCandidates } from "./lib.mjs";
test("finds logo images on a page and skips sponsor and social images", () => {
  const html = `<html><head><meta property="og:image" content="https://cdn.example.org/share.jpg">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png"></head><body>
    <img src="/img/huskies-logo.png" alt="Hamilton Huskies logo">
    <img src="https://image.maxpreps.io/school-mascot/9/6/e/abc.gif?version=1&amp;width=64" alt="">
    <img src="/img/sponsor-logo.png" alt="Our sponsor">
    <img src="http://example.org/photo.jpg" alt="Team photo"></body></html>`;
  const c = logoCandidates(html, "https://example.org/athletics/");
  assert.equal(c[0].url, "https://image.maxpreps.io/school-mascot/9/6/e/abc.gif?version=1&width=64");
  assert.ok(c.some((x) => x.url === "https://example.org/img/huskies-logo.png"));
  assert.ok(!c.some((x) => /sponsor|photo\.jpg/.test(x.url)));
  assert.ok(c.some((x) => x.url === "https://example.org/apple-touch-icon.png"));
});
