"""Build supabase/program-logos-seed.sql: real logos for the colleges and pro teams/leagues in the
athlete sheet. College logos come from ESPN's team ids (via the ncaahoopR dataset); pro league and
NFL logos from ESPN's logo paths. Run: python3 seed_logos.py ready.csv d1.json college_match.json out.sql"""
import csv, collections, json, re, sys
ready, d1, match, out = sys.argv[1:5]
def slug(t): return re.sub(r"[^a-z0-9]+", "-", str(t or "").lower()).strip("-")
def q(t): return "null" if t is None else "'" + str(t).replace("'", "''") + "'"
rows = list(csv.DictReader(open(ready, encoding="utf-8")))
teams = {t["id"]: t for t in json.load(open(d1))}
m = json.load(open(match))
lv = collections.defaultdict(collections.Counter)
for r in rows:
    if r["college"]: lv[r["college"]][r["college_level"]] += 1
ESPN = "https://a.espncdn.com/i/teamlogos/"
vals = []
UP = {"byu", "csu", "ucf", "lsu", "nc", "ut", "uc", "ucla", "unlv", "usc", "utep", "vcu", "smu", "tcu", "se", "unc", "ul", "uab", "utsa", "fiu", "fau", "uic"}
FIX = {"Depaul": "DePaul", "Peters": "Peter's", "Ragin": "Ragin'"}
# names in the sheet that match a D1 team by name but are a different school, or could be more than one
NOT_D1 = {"Cornell College", "Georgetown College", "Howard College", "Pacific University", "Cal Poly", "Southern"}
def title(link):
    small = {"of", "and", "the"}
    w = [x.upper() if x in UP else x if x in small else x.capitalize() for x in link.split("-")]
    w = [FIX.get(x, x) for x in w]
    t = " ".join(w).replace("San Jose St ", "San Jose State ").replace("Seattle U ", "Seattle ").replace("Stephen F ", "Stephen F. ").replace("St Bonaventure", "St. Bonaventure")
    return t.replace("Bethune Cookman", "Bethune-Cookman")
for name, tid in sorted(m.items()):
    if name in NOT_D1: continue
    t = teams[tid]
    level = lv[name].most_common(1)[0][0] if lv[name] else None
    if level in ("Professional", "Pro", "Not playing in college"): level = None
    vals.append(("college", slug(name), name, title(t["link"]), level, f"{ESPN}ncaa/500/{tid}.png", f"Seed: ESPN team {tid}"))
LEAGUES = {"MLB": "mlb", "NFL": "nfl", "NBA": "nba", "WNBA": "wnba", "NHL": "nhl", "MLS": "mls"}
for k, v in LEAGUES.items():
    vals.append(("pro", slug(k), k, {"MLB": "Major League Baseball", "NFL": "National Football League", "NBA": "National Basketball Association",
                 "WNBA": "Women's National Basketball Association", "NHL": "National Hockey League", "MLS": "Major League Soccer"}[k], k,
                 f"{ESPN}leagues/500/{v}.png", "Seed: ESPN league logo"))
# Pro Football Reference team codes -> ESPN codes (current franchise). Codes shared by several
# franchises over the years (STL, BOS) are left for an admin to set on /program.
NFL = {"ARI": ("ari", "Arizona Cardinals"), "PHO": ("ari", "Phoenix Cardinals"), "ATL": ("atl", "Atlanta Falcons"), "BAL": ("bal", "Baltimore Ravens"),
       "BUF": ("buf", "Buffalo Bills"), "CAR": ("car", "Carolina Panthers"), "CHI": ("chi", "Chicago Bears"), "CIN": ("cin", "Cincinnati Bengals"),
       "CLE": ("cle", "Cleveland Browns"), "DAL": ("dal", "Dallas Cowboys"), "DEN": ("den", "Denver Broncos"), "DET": ("det", "Detroit Lions"),
       "GNB": ("gb", "Green Bay Packers"), "HOU": ("hou", "Houston Texans"), "IND": ("ind", "Indianapolis Colts"), "JAX": ("jax", "Jacksonville Jaguars"),
       "KAN": ("kc", "Kansas City Chiefs"), "LVR": ("lv", "Las Vegas Raiders"), "OAK": ("lv", "Oakland Raiders"), "RAI": ("lv", "Los Angeles Raiders"),
       "LAC": ("lac", "Los Angeles Chargers"), "SDG": ("lac", "San Diego Chargers"), "LAR": ("lar", "Los Angeles Rams"), "RAM": ("lar", "Los Angeles Rams"),
       "MIA": ("mia", "Miami Dolphins"), "MIN": ("min", "Minnesota Vikings"), "NWE": ("ne", "New England Patriots"), "NOR": ("no", "New Orleans Saints"),
       "NYG": ("nyg", "New York Giants"), "NYJ": ("nyj", "New York Jets"), "PHI": ("phi", "Philadelphia Eagles"), "PIT": ("pit", "Pittsburgh Steelers"),
       "SEA": ("sea", "Seattle Seahawks"), "SFO": ("sf", "San Francisco 49ers"), "TAM": ("tb", "Tampa Bay Buccaneers"), "TEN": ("ten", "Tennessee Titans"),
       "WAS": ("wsh", "Washington Commanders")}
present = set()
for r in rows:
    for t in r["pro_team"].split(";"):
        if t.strip(): present.add(t.strip())
for k, (code, label) in NFL.items():
    if k in present:
        vals.append(("pro", slug(k), k, label, "NFL", f"{ESPN}nfl/500/{code}.png", f"Seed: ESPN NFL logo ({code})"))
with open(out, "w", encoding="utf-8") as f:
    f.write("-- Real logos for colleges and pro teams in the Arizona sheet. Run after schema.sql (safe to re-run).\n"
            "-- Never overwrites a logo an admin set or uploaded on /program.\n"
            "insert into public.programs (kind, key, name, label, level, logo_url, logo_source) values\n")
    f.write(",\n".join("(" + ", ".join(q(x) for x in v) + ")" for v in vals))
    f.write("\non conflict (kind, key) do update set label = coalesce(public.programs.label, excluded.label),\n"
            "  level = coalesce(public.programs.level, excluded.level), logo_url = excluded.logo_url, logo_source = excluded.logo_source\n"
            "where public.programs.logo_path is null and (public.programs.logo_url is null or public.programs.logo_source like 'Seed:%');\n")
print(len(vals), "programs with logos")
