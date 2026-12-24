"""Build site/index.html (public, Supabase-backed) from the Claude artifact page."""
import re, sys
src, teams_js, out = sys.argv[1], sys.argv[2], sys.argv[3]
s = open(src, encoding="utf-8").read()

def swap(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, (old[:100], n)
    s = s.replace(old, new)

# ---------- document head ----------
body_start = s.index("<body>") + len("<body>")
body = s[body_start:s.rindex("</body>")]
body = re.sub(r'<title>.*?</title>\s*', "", body, count=1, flags=re.S)
body = re.sub(r'<meta name="claude:search"[^>]*>\s*', "", body, count=1)
# styles and font links before the header move into <head>
cut = body.index("<header")
pre, body = body[:cut], body[cut:]
# drop the artifact viewer's form-restore helper
body = re.sub(r'<script type="module">const h=self\.claude\?\.hot.*?</script>\s*', "", body, count=1, flags=re.S)
assert "claude?.hot" not in body
s = body

head = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Alumni League Arizona</title>
<meta name="description" content="Every Arizona athlete. Every honor. Alumni records, All-State and All-League honors, college and pro athletes, school team photos and rivalry games for Arizona high schools.">
<meta property="og:title" content="Alumni League Arizona">
<meta property="og:description" content="Every Arizona athlete. Every honor.">
""" + pre.strip() + """
<style>
/* sign in (the dialog's own styles come from al-backend.js) */
@media (max-width:1340px) and (min-width:761px){.brand small{display:none}.hsearch button{display:none}.hsearch{flex:0 1 150px;min-width:110px}.nav a{padding-inline:8px}}
@media (max-width:1100px) and (min-width:761px){.top .wrap{flex-wrap:wrap;gap:6px 14px;padding-block:8px 0}.hsearch{order:2;flex:1 1 auto;margin-left:auto;max-width:320px}.hsearch button{display:inline-block}.authbtn{order:2}.top nav{order:3;flex-basis:100%}.nav a{padding:12px 12px 11px}}
.authbtn{flex:none;height:36px;padding:0 14px;border-radius:999px;border:1px solid #3A3E44;background:transparent;color:#FFFFFF;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer}
.authbtn:hover{border-color:#FFFFFF}
/* school directory */
.sd-tools{display:flex;gap:12px;flex-wrap:wrap;align-items:end}
.sd-tools label{flex:1 1 260px}
.sd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.sd-card{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px 16px;border-radius:12px;border:1px solid var(--line);background:var(--raised);color:var(--ink);text-decoration:none}
.sd-card:hover{border-color:var(--ink)}
.sd-card:focus-visible{outline:2px solid var(--copper);outline-offset:3px}
.sd-crest{width:52px;height:52px;border-radius:12px;display:grid;place-items:center;color:#FFFFFF;font-family:var(--f-display);font-weight:800;font-size:22px;box-shadow:inset 0 -4px 0 rgba(255,255,255,.25)}
.sd-t b{display:block;font-weight:700}
.sd-t small{color:var(--muted);font-size:13px}
.sd-n{font-size:13px;color:var(--muted);white-space:nowrap}
/* school page */
.sp-back{font-weight:700;font-size:14px;color:var(--muted);text-decoration:none}
.sp-back:hover{color:var(--ink)}
.school-meta a{color:var(--copper);font-weight:700}
.sp-tabs{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);scrollbar-width:thin}
.sp-tab{flex:none;padding:12px 14px 11px;font-weight:700;font-size:14.5px;color:var(--muted);text-decoration:none;border-bottom:3px solid transparent;margin-bottom:-1px}
.sp-tab:hover{color:var(--ink)}
.sp-tab.on{color:var(--ink);border-bottom-color:#E0312B}
/* team photo slideshow */
.school-hero>*{min-width:0}
.team-hero{display:grid;gap:10px;min-width:0}
@media (max-width:760px){.subbar .wrap{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.subbar .wrap::-webkit-scrollbar{display:none}.subbar button,.subbar span{flex:none}}
.th-frame{position:relative;width:100%;border-radius:18px;overflow:hidden;background:#0B1220;aspect-ratio:21/9;min-height:280px;isolation:isolate}
.th-stage{position:absolute;inset:0}
.th-slide{position:absolute;inset:0;margin:0;opacity:0;transition:opacity .7s ease;pointer-events:none}
.th-slide.on{opacity:1;pointer-events:auto}
.th-slide img{width:100%;height:100%;object-fit:cover;display:block}
.th-slide .example-flag.ex{position:absolute;top:14px;left:14px;background:rgba(0,0,0,.45);color:#FFFFFF;border-color:rgba(255,255,255,.6)}
.th-cap{position:absolute;inset:auto 0 0 0;display:flex;gap:18px;align-items:end;padding:56px 22px 20px;color:#FFFFFF;background:linear-gradient(transparent,rgba(5,9,16,.86))}
.th-cap .eyebrow{color:#FFD08A}
.th-cap h2{font-size:clamp(28px,4vw,48px);text-transform:uppercase;line-height:.95}
.th-cap p{margin:6px 0 0;color:rgba(255,255,255,.88);max-width:62ch}
.th-cap small{display:block;margin-top:6px;color:rgba(255,255,255,.7);font-size:12.5px}
.th-year{font-family:var(--f-display);font-weight:800;font-size:clamp(54px,8vw,104px);line-height:.8;color:#FFFFFF;opacity:.95}
.th-ctl{position:absolute;top:12px;right:12px;display:flex;gap:6px;z-index:2}
.th-ctl button{height:36px;min-width:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.5);background:rgba(0,0,0,.4);color:#FFFFFF;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.th-ctl button:hover{background:rgba(0,0,0,.65)}
.th-ctl button:focus-visible,.th-y:focus-visible{outline:2px solid #FFD08A;outline-offset:2px}
.th-years{position:relative;display:flex;gap:6px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:thin}
.th-y{flex:none;font:inherit;font-family:var(--f-display);font-weight:800;font-size:19px;padding:6px 14px;border-radius:999px;border:1px solid var(--line);background:var(--raised);color:var(--muted);cursor:pointer}
.th-y.on{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.th-y.add{font-family:var(--f-body);font-size:13.5px;font-weight:700;color:var(--copper);border-style:dashed}
.th-empty{position:absolute;inset:0;display:grid;align-content:center;justify-items:start;gap:10px;padding:28px;color:#FFFFFF;background:repeating-linear-gradient(135deg,#111B2E 0 22px,#0E1727 22px 44px)}
.th-empty .eyebrow{color:#FFD08A}
.th-empty h2{font-size:clamp(30px,4vw,48px);text-transform:uppercase}
.th-empty p{margin:0;color:rgba(255,255,255,.82);max-width:52ch}
@media (max-width:640px){.th-frame{aspect-ratio:4/3;min-height:0}.th-cap{flex-direction:column;align-items:flex-start;padding:40px 14px 12px;gap:4px}.th-cap>div{min-width:0;max-width:100%}.th-year{font-size:40px}.th-cap h2{font-size:26px;overflow-wrap:anywhere}.th-cap p{display:none}.th-ctl{top:8px;right:8px}}
@media (prefers-reduced-motion: reduce){.th-slide{transition:none}}
</style>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.min.js"></script>
<script src="config.js"></script>
<script src="al-backend.js"></script>
</head>
<body>
"""

# ---------- header: sign-in button ----------
swap("""      <button type="submit">Search</button>
    </form>""", """      <button type="submit">Search</button>
    </form>
    <button class="authbtn" type="button" id="authBtn" hidden>Sign in</button>""")

# ---------- wording that pointed at Claude ----------
swap('msg("rMsg","Sign in to Claude to reserve tickets. Reservations are saved to your account.","err");return}',
     'if(window.AL&&AL.openSignIn&&!AL.demo)AL.openSignIn("Sign in to reserve tickets. Your reservation is saved to your account.");msg("rMsg","Sign in to reserve tickets. Reservations are saved to your account.","err");return}')
s = s.replace("Open the page signed in to Claude.", "The database isn't connected yet.")
swap('"Showing example athletes. Open this page signed in to Claude to see and add real records."', '"Showing example athletes. The database isn\'t connected yet."')
swap('$("reserveIntro").textContent="Sign in to Claude to reserve tickets.";return}', '$("reserveIntro").textContent="Ticket reservations open when the database is connected.";return}')
swap('if(!uid){$("reserveIntro").textContent="Sign in to Claude to reserve tickets.";$("rSubmit").disabled=true}',
     'if(!uid){$("reserveIntro").textContent="Sign in or create an account to reserve tickets."}')
swap('"Showing example athletes. The shared database is available when the page is opened in Claude."', '"Showing example athletes. The database isn\'t connected yet."')
swap('"Your access to this page doesn\'t allow reservations. Ask the page owner for Contributor access."', '"Sign in to reserve tickets."')
assert "Claude" not in s, [m.start() for m in re.finditer("Claude", s)]

# ---------- athlete saves: review queue messages ----------
swap("""     .catch(function(err){
       if(err&&err.code==="invalid_argument"){canWrite=false;""",
"""     .catch(function(err){
       if(err&&err.code==="queued"){msg("aMsg","Thanks! Sent to the league for review. It appears on the site once an admin approves it.","ok");setTimeout(closeForm,2400);return}
       if(err&&err.code==="signin"){msg("aMsg","Sign in first, then save again.","err");return}
       if(err&&err.code==="invalid_argument"){canWrite=false;""")
swap("""db.doc("athletes/"+id).delete().catch(function(){$("countLine").textContent="Couldn't remove that athlete. Try again."});""",
     """db.doc("athletes/"+id).delete().catch(function(err){$("countLine").textContent=err&&err.code==="queued"?"Removal request sent to the league for review.":err&&err.code==="signin"?"Sign in to request a removal.":"Couldn't remove that athlete. Try again."});""")

# ---------- news saves ----------
swap("""      if(err&&err.code==="unsupported_type")nmsg(""",
     """      if(err&&err.code==="queued"){nmsg("Thanks! Your story was sent to the league for review.","ok");setTimeout(closeEditor,2400);return}
      if(err&&err.code==="signin"){nmsg("Sign in first, then post again.","err");return}
      if(err&&err.code==="unsupported_type")nmsg(""")
swap("""$("rdMsg").textContent="Couldn't delete the story. Check your connection and try again."})""",
     """$("rdMsg").textContent=window.AL&&!AL.isAdmin?"Only league admins can delete stories.":"Couldn't delete the story. Check your connection and try again."})""")
swap('Only editors of this page can post stories. Ask the page owner for Editor access.', 'Only league admins can post stories directly.')

# ---------- ask for an account before a form opens (signing in reloads the page) ----------
GATE = 'if(window.AL&&!AL.demo&&!AL.session){AL.openSignIn(%s);return}'
swap("  function openForm(a){\n", "  function openForm(a){\n    " + GATE % '"Sign in or create an account to add or update athletes. Everything is reviewed by a league admin before it appears."' + "\n")
swap("  function openEditor(s){\n", "  function openEditor(s){\n    " + GATE % '"Sign in or create an account to post a story. Stories are reviewed by a league admin before they appear."' + "\n")

# ---------- photos come from Supabase storage ----------
n = s.count('"/_blob/"+encodeURIComponent(')
assert n == 2, n
s = s.replace('"/_blob/"+encodeURIComponent(s.photoId)', 'mediaSrc(s.photoId)')
swap("  function picture(s,box){", "  function mediaSrc(id){return window.AL&&AL.mediaUrl?AL.mediaUrl(id):\"\"}\n  function picture(s,box){")
swap('if(s.photoId){var im=el("img")', 'if(s.photoId&&mediaSrc(s.photoId)){var im=el("img")')

# ---------- examples only while the database is empty (and allowed) ----------
swap("  function athletes(){return (dbReady&&real.length)?real:(real.length?real:EXAMPLES)}\n  function usingExamples(){return real.length===0}",
     "  var SHOW_EX=!(window.AL&&!AL.demo&&window.AL_CONFIG&&AL_CONFIG.showExamples===false);\n  function athletes(){return real.length||!SHOW_EX?real:EXAMPLES}\n  function usingExamples(){return real.length===0&&SHOW_EX}")

# ---------- routing: #school/<slug>/<sport> ----------
swap('var h=(location.hash||"#home").slice(1); if(VIEWS.indexOf(h)<0)h="home";',
     'var h=(location.hash||"#home").slice(1).split("/")[0]; if(VIEWS.indexOf(h)<0)h="home";')

# ---------- share athlete helpers with the schools script ----------
swap("  function renderAll(){renderTable();renderStats();renderSchool();renderSchoolList();renderSports();renderAwards();renderCollege();showExNotes()}",
     "  function renderAll(){renderTable();renderStats();renderSchoolList();renderSports();renderAwards();renderCollege();showExNotes();document.dispatchEvent(new Event(\"al:data\"))}\n"
     "  window.ALData={athletes:athletes,usingExamples:usingExamples,collegeCell:collegeCell,badgeList:badgeList,inCollege:inCollege,inPros:inPros,countAwards:countAwards};")
# the single example school page is replaced by real school pages
a = s.index("  function renderSchool(){"); b = s.index("  function renderRosters(){")
s = s[:a] + s[b:]

a = s.index("<!-- SCHOOL PAGE -->"); b = s.index("<!-- RIVALRY -->")
s = s[:a] + """<!-- SCHOOLS -->
<main class="wrap view" id="v-school" hidden>
  <section class="sec" id="schoolDir">
    <div class="sec-head"><h2>Schools</h2><p>Every AIA high school in Arizona. Open a school for its team photos, year by year, and its alumni in each sport.</p></div>
    <div class="empty-note" id="sdEx" hidden><span class="example-flag">Example schools</span><span>These schools are examples. Real schools appear once an admin approves the AI's school list.</span></div>
    <div class="sd-tools">
      <label for="sdQ">Find a school<input id="sdQ" type="search" placeholder="School, city or mascot" autocomplete="off"></label>
      <div class="aw-tabs" role="group" aria-label="AIA conference" id="sdConfs"></div>
    </div>
    <p class="count-line" id="sdCount" aria-live="polite"></p>
    <div class="sd-grid" id="sdGrid"></div>
  </section>

  <div id="schoolPage" hidden>
    <section class="school-hero">
      <a class="sp-back" href="#school">← All schools</a>
      <span class="example-flag" id="spEx" style="justify-self:start" hidden>Example school</span>
      <div class="school-id">
        <div class="crest" id="spCrest" aria-hidden="true"></div>
        <div><h1 id="spName"></h1><div class="school-meta" id="spMeta"></div></div>
      </div>
      <nav class="sp-tabs" id="spTabs" aria-label="Sports at this school"></nav>
      <section class="team-hero" id="teamHero" aria-roledescription="carousel" aria-label="Team photos, year by year">
        <div class="th-frame">
          <div class="th-stage" id="thStage"></div>
          <div class="th-ctl"><button type="button" id="thPrev" aria-label="Previous season">‹</button><button type="button" id="thPlay">Pause</button><button type="button" id="thNext" aria-label="Next season">›</button></div>
        </div>
        <div class="th-years" id="thYears" role="group" aria-label="Choose a season"></div>
        <p class="sr-only" id="thLive" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></p>
      </section>
    </section>
    <section class="sec">
      <div class="glance" id="spGlance"></div>
    </section>
    <section class="sec">
      <div class="sec-head"><span class="eyebrow">Alumni</span><h2 id="spAlumniH">Alumni</h2></div>
      <div class="cards" id="spCards"></div>
    </section>
  </div>
</main>

<div class="drawer" id="tpDrawer" hidden>
  <form class="panel" id="tpForm" aria-labelledby="tpTitle" novalidate>
    <div class="panel-head"><h2 id="tpTitle">Submit a team photo</h2><button class="btn small ghost" type="button" id="tpClose">Close</button></div>
    <p class="muted" style="margin:0"><b id="tpSchool"></b>. <span id="tpNote"></span></p>
    <div class="row2">
      <label for="tpSport">Sport<select id="tpSport"></select></label>
      <label for="tpYear">Season year<input id="tpYear" type="number" min="1900" max="2100" placeholder="2019" inputmode="numeric"></label>
    </div>
    <label for="tpFile">Photo<input id="tpFile" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <label for="tpCap">Caption<input id="tpCap" maxlength="200" placeholder="Varsity team after the region final"></label>
    <label for="tpCredit">Photo credit<input id="tpCredit" maxlength="80" placeholder="Photographer or source"></label>
    <label style="display:flex;gap:10px;align-items:flex-start;font-weight:400"><input id="tpOk" type="checkbox" style="width:auto;margin-top:3px"><span>I took this photo or have permission to share it, and it's fine for the people in it to appear on this site.</span></label>
    <p class="form-msg" id="tpMsg" aria-live="polite"></p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" type="submit" id="tpSave">Send photo</button><button class="btn ghost" type="button" id="tpCancel">Cancel</button></div>
  </form>
</div>

""" + s[b:]

# schools script goes after the main and news scripts
teams = open(teams_js, encoding="utf-8").read()
last = s.rindex("</script>") + len("</script>")
s = s[:last] + "\n\n<script>\n" + teams + "</script>\n" + s[last:]

open(out, "w", encoding="utf-8").write(head + s.strip() + "\n</body>\n</html>\n")
print("ok", len(head + s))
