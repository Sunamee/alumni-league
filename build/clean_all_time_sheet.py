"""Convert 'Arizona High School Athletes All Time' into the Alumni League import format."""
import csv, re, sys, collections, json

SRC, OUT, REPORT = sys.argv[1], sys.argv[2], sys.argv[3]
rows = list(csv.DictReader(open(SRC, encoding="utf-8-sig", newline="")))

SPORT = {"Track and Field": "Track & Field", "Swimming": "Swimming & Diving", "Diving": "Swimming & Diving"}
PRO_LEVELS = {"NFL", "Independent", "Triple-A", "High-A", "MLB", "NFL (archive-listed)", "Single-A", "Double-A", "Professional",
              "Rookie", "Short-season A", "CFL (archive-listed)", "Arena (archive-listed)", "USFL (archive-listed)",
              "AFA (archive-listed)", "WFL (archive-listed)"}

def g(r, k): return (r.get(k) or "").strip()
def clean(t): return re.sub(r"\s+", " ", t or "").strip()

def school_name(n):
    n = clean(n)
    m = re.match(r"^(.*?)\s*(\([^)]*\))$", n)          # "Mountain View (Mesa)" -> "Mountain View High School (Mesa)"
    if m and not re.search(r"\b(high school|academy|prep|preparatory|school)\b", m.group(1), re.I):
        return m.group(1) + " High School " + m.group(2)
    if re.search(r"\b(high school|academy|prep|preparatory|school)\b", n, re.I):
        return n
    return n + " High School"

# Same short school name in two cities -> different schools; add the city to tell them apart
first_school = lambda r: clean(g(r, "Arizona High School(s)").split(";")[0])
cities = collections.defaultdict(collections.Counter)
for r in rows:
    cities[first_school(r)][g(r, "High School City / Area").split(";")[0].strip()] += 1

def awards_from(text):
    out = []
    t = text or ""
    years = re.findall(r"\b(19[3-9]\d|20[0-2]\d)\b", t)
    year = int(years[0]) if len(set(years)) == 1 else None
    hm = re.search(r"honou?rable mention", t, re.I)
    if hm:
        out.append(("Honorable Mention", year))
    if re.search(r"all[\s-]*state", re.sub(r"honou?rable mention all[\s-]*state", "", t, flags=re.I), re.I):
        out.append(("All-State", year))
    if re.search(r"all[\s-]*(region|league|conference|section)", t, re.I):
        out.append(("All-League", year))
    return out

def level_and_path(r):
    lvl, pro, college = g(r, "Highest Documented Sport Level"), g(r, "Professional League / Level"), g(r, "College(s)")
    if lvl in PRO_LEVELS or (pro and lvl not in ("International / Olympic", "International competition")):
        return "Professional", "Pro"
    if lvl in ("NCAA roster", "NCAA"):
        return "NCAA (division not listed)", "College"
    if lvl == "Junior college":
        return "NJCAA (Junior College)", "College"
    if lvl == "NAIA":
        return "NAIA", "College"
    if lvl in ("College competition", "College", "College scholarship; appearances unverified", "College competition; pro draft selection"):
        return "College (level not listed)", "College"
    if lvl in ("High school only documented", "College intramural only"):
        return "Not playing in college", "Other"
    if lvl.startswith("International"):
        return ("College (level not listed)" if college else "Not playing in college"), "Other"
    return ("College (level not listed)" if college else ""), ("College" if college else "Other")

def bio_for(r, other_schools):
    parts = []
    hs = g(r, "High School Accolades / Achievements")
    if hs and not re.fullmatch(r"high school (team )?participation( documented)?", hs, re.I):
        parts.append("High school: " + hs.rstrip(".") + ".")
    if other_schools:
        parts.append("Also attended " + ", ".join(other_schools) + ".")
    col, cs, ca = g(r, "College(s)"), g(r, "College Seasons Documented"), g(r, "College Accolades / Achievements")
    if col:
        parts.append("College: " + col.replace("; ", ", ") + (f" ({cs})" if cs else "") + "." + (" " + ca.rstrip(".") + "." if ca else ""))
    pl, pt, ps, pa = g(r, "Professional League / Level"), g(r, "Professional Teams (if listed)"), g(r, "Professional Seasons Documented"), g(r, "Professional Accolades / Achievements")
    if pl or ps:
        s = "Professional: " + (pl.replace("; ", ", ") if pl else "")
        if pt: s += f" ({pt.replace('; ', ', ')})"
        if ps and ps != pl: s += f", {ps}"
        parts.append(s.strip(" ,") + "." + (" " + pa.rstrip(".") + "." if pa and pa not in ("MLB",) else ""))
    d = g(r, "Draft Information (if listed)")
    if d:
        parts.append("Draft: " + re.sub(r"\s*-\s*", " – ", re.sub(r"\s+", " ", d)).strip(" –") + ".")
    intl = g(r, "International / Olympic Achievements")
    if intl and not re.fullmatch(r"[a-z0-9-]+", intl):
        parts.append("International: " + intl.rstrip(".") + ".")
    return " ".join(parts)[:4000]

out, problems = [], []
COLS = ["name", "school", "city", "sport", "position", "grad_year", "path", "college", "college_level", "pro_team",
        "height", "weight_lb", "bio", "all_state_years", "all_league_years", "honorable_mention_years",
        "sources", "verification", "notes"]
seen = set()
for i, r in enumerate(rows, start=2):
    name = clean(g(r, "Athlete Name"))
    sport = SPORT.get(g(r, "Sport"), g(r, "Sport"))
    schools = [clean(x) for x in g(r, "Arizona High School(s)").split(";") if clean(x)]
    if not name or not schools or not sport:
        problems.append((i, name, "missing name, school or sport")); continue
    base = schools[0]
    sch = school_name(base)
    city = cities[base].most_common(1)[0][0]   # one city per school (the sheet lists suburbs for a few)
    gy = g(r, "High School Graduation Year")
    gy = int(gy) if re.fullmatch(r"\d{4}", gy) else ""
    if gy and gy > 2026:
        problems.append((i, name, f"graduation year {gy} is in the future; skipped")); continue
    level, path = level_and_path(r)
    pro_team = g(r, "Professional Teams (if listed)") or g(r, "Professional League / Level")
    h = g(r, "Height (ft-in)")
    if h and not re.fullmatch(r"[4-7]-(\d|1[01])", h):
        problems.append((i, name, f"height '{h}' not understood; left blank")); h = ""
    w = g(r, "Weight (lb)")
    if w and not (w.isdigit() and 70 <= int(w) <= 450):
        problems.append((i, name, f"weight '{w}' out of range; left blank")); w = ""
    aw = collections.defaultdict(list)
    for t, y in awards_from(g(r, "High School Accolades / Achievements")):
        aw[t].append(str(y) if y else "")
    srcs = [u for u in re.split(r"[;\s]+", g(r, "Source URLs")) if u.startswith("https://")]
    key = (name.lower(), sport, sch.lower())
    if key in seen:
        problems.append((i, name, "duplicate of an earlier row; skipped")); continue
    seen.add(key)
    out.append({
        "name": name, "school": sch, "city": city, "sport": sport, "position": g(r, "Position / Event"),
        "grad_year": gy, "path": path, "college": clean(g(r, "College(s)").split(";")[0]) if g(r, "College(s)") else "",
        "college_level": level, "pro_team": pro_team[:90], "height": h, "weight_lb": w,
        "bio": bio_for(r, [school_name(x) for x in schools[1:]]),
        "all_state_years": ";".join(aw["All-State"]), "all_league_years": ";".join(aw["All-League"]),
        "honorable_mention_years": ";".join(aw["Honorable Mention"]),
        "sources": " ".join(srcs[:5]), "verification": g(r, "Evidence / Verification Status")[:300],
        "notes": g(r, "Research Notes")[:300],
    })

with open(OUT, "w", encoding="utf-8", newline="") as f:
    wr = csv.DictWriter(f, fieldnames=COLS); wr.writeheader(); wr.writerows(out)

C = lambda k: collections.Counter(o[k] for o in out)
rep = {
    "rows_in": len(rows), "rows_out": len(out), "problems": problems,
    "schools": len({o["school"] for o in out}),
    "sports": C("sport").most_common(), "levels": C("college_level").most_common(), "paths": C("path").most_common(),
    "with_grad_year": sum(1 for o in out if o["grad_year"]), "with_height": sum(1 for o in out if o["height"]),
    "with_weight": sum(1 for o in out if o["weight_lb"]), "with_bio": sum(1 for o in out if o["bio"]),
    "with_honors": sum(1 for o in out if o["all_state_years"] or o["all_league_years"] or o["honorable_mention_years"]),
    "split_school_names": sorted({o["school"] for o in out if "(" in o["school"]}),
}
json.dump(rep, open(REPORT, "w"), indent=1)
print(json.dumps({k: v for k, v in rep.items() if k not in ("problems",)}, indent=1)[:4000])
print("problems:", len(problems), problems[:10])
