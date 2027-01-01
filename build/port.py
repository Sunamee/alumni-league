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
.th-tags{display:block;margin-top:6px;color:rgba(255,255,255,.85)!important}
.th-tags a{color:#FFD08A}
.ath-link{color:inherit;text-decoration:none}
.ath-link:hover{text-decoration:underline;text-underline-offset:3px}
.ath-link:focus-visible{outline:2px solid var(--copper);outline-offset:2px;border-radius:3px}
.tg-list{display:grid;gap:6px;max-height:50vh;overflow:auto}
.tg-row{display:flex!important;gap:12px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:10px;font-weight:400!important;cursor:pointer}
.tg-row input{width:auto!important;margin:0}
.tg-row b{display:block;font-weight:700}
.tg-row small{color:var(--muted);font-size:12.5px}
/* athlete profile */
.ap-head{display:grid;grid-template-columns:180px minmax(0,1fr);gap:24px;align-items:center}
.ap-photo{width:180px;aspect-ratio:1;border-radius:20px;overflow:hidden;display:grid;place-items:center;background:var(--ink);color:var(--bg);font-family:var(--f-display);font-weight:800;font-size:64px}
.ap-photo.has{cursor:zoom-in}
.ap-photo img{width:100%;height:100%;object-fit:cover;display:block}
.ap-head h1{font-size:clamp(40px,6vw,72px);line-height:.92;text-transform:uppercase}
.ap-head .badges{margin-top:10px}
.ap-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.ap-bio{max-width:70ch;font-size:17px;line-height:1.65}
.ap-bio p{margin:0 0 12px}
.ap-gallery>p,.ap-teams>p{grid-column:1/-1;margin:0}
.ap-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}
.ap-tile{margin:0;display:grid;gap:6px}
.ap-open{all:unset;cursor:zoom-in;display:block;border-radius:12px;overflow:hidden;aspect-ratio:4/3;background:var(--line)}
.ap-open:focus-visible{outline:2px solid var(--copper);outline-offset:3px}
.ap-open img{width:100%;height:100%;object-fit:cover;display:block}
.ap-tile figcaption{font-size:13px;color:var(--muted)}
.ap-tools{display:flex;gap:6px;flex-wrap:wrap}
.ap-teams{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.ap-team{position:relative;display:block;border-radius:12px;overflow:hidden;aspect-ratio:16/9;background:#0B1220;color:#FFFFFF;text-decoration:none}
.ap-team img{width:100%;height:100%;object-fit:cover;display:block}
.ap-team:focus-visible{outline:2px solid var(--copper);outline-offset:3px}
.ap-team-cap{position:absolute;inset:auto 0 0 0;display:flex;gap:10px;align-items:baseline;padding:28px 12px 10px;background:linear-gradient(transparent,rgba(5,9,16,.85));font-size:13px}
.ap-team-cap b{font-family:var(--f-display);font-size:28px;font-weight:800}
.ap-box{position:fixed;inset:0;z-index:55;background:rgba(5,9,16,.92);display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:14px;gap:10px}
.ap-box[hidden]{display:none}
.ap-box-bar{display:flex;justify-content:space-between;align-items:center;color:#FFFFFF;font-size:14px}
.ap-box-bar button,.ap-box-nav button{height:38px;min-width:38px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.5);background:rgba(0,0,0,.4);color:#FFFFFF;font:inherit;font-weight:700;cursor:pointer}
.ap-box img{max-width:100%;max-height:100%;object-fit:contain;justify-self:center;align-self:center;min-height:0}
.ap-box-nav{display:flex;justify-content:space-between;align-items:center;gap:10px;color:rgba(255,255,255,.85);font-size:14px}
@media (max-width:640px){.ap-head{grid-template-columns:1fr}.ap-photo{width:140px;font-size:48px}}
.sport-grid{grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.sport{all:unset;box-sizing:border-box;position:relative;overflow:hidden;isolation:isolate;display:grid;gap:12px;justify-items:center;text-align:center;padding:16px 16px 14px;border-radius:18px;color:#FFFFFF;
  background:radial-gradient(120% 90% at 12% 0%,rgba(255,255,255,.10),transparent 55%),linear-gradient(160deg,#3A3D44 0%,#2A2C31 100%);
  box-shadow:0 14px 30px -16px rgba(8,14,28,.7),inset 0 1px 0 rgba(255,255,255,.14);transition:transform .2s ease,box-shadow .2s ease}
.sport:hover{transform:translateY(-3px);box-shadow:0 22px 40px -18px rgba(8,14,28,.8),inset 0 1px 0 rgba(255,255,255,.14)}
.sport.zero{opacity:.78;filter:saturate(.6)}
.sport-mark{position:absolute;right:-46px;bottom:-30px;width:250px;opacity:.15;z-index:-1;pointer-events:none;transform:rotate(-8deg)}
.sport-mark svg{width:100%;height:auto;display:block}
.sport-top{width:100%;display:flex;justify-content:flex-end;align-items:center;gap:8px}
.sport-rank{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#FFD08A}
.sport-share{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.38);background:rgba(255,255,255,.08);color:#FFFFFF;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;backdrop-filter:blur(4px)}
.sport-share:hover{background:rgba(255,255,255,.18)}
.sport-share svg{width:14px;height:14px;flex:none}
.sport-name{margin:4px 0 0;font-family:var(--f-display);font-size:40px;font-weight:800;text-transform:uppercase;line-height:.95;color:#FFFFFF;text-shadow:0 2px 14px rgba(0,0,0,.25)}
.sport-nums{width:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:12px 0;border-top:1px solid rgba(255,255,255,.18);border-bottom:1px solid rgba(255,255,255,.18)}
.sport-stat{display:grid;justify-items:center;align-content:start;gap:5px;padding:0 4px}
.sport-stat+.sport-stat{border-left:1px solid rgba(255,255,255,.16)}
.sport-stat strong{font-family:var(--f-display);font-size:34px;font-weight:800;line-height:1;color:#FFFFFF}
.sport-nums.mid .sport-stat strong{font-size:30px}
.sport-nums.long .sport-stat strong{font-size:25px}
@media (max-width:380px){.sport-nums.long .sport-stat strong{font-size:21px}}
.sport-stat span{font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.78)}
.sport-go{all:unset;cursor:pointer;font-weight:700;font-size:14px;color:#FFFFFF;padding:6px 12px;border-radius:999px}
.sport-go:hover{background:rgba(255,255,255,.14)}
.sport-share:focus-visible,.sport-go:focus-visible{outline:2px solid #FFD08A;outline-offset:2px}
@media (prefers-reduced-motion: reduce){.sport{transition:none}.sport:hover{transform:none}}
.ap-srcs{margin:0;padding-left:18px;display:grid;gap:4px;font-size:14px}
.ap-srcs a{color:var(--copper);overflow-wrap:anywhere}
.row3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.socials-edit{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:0;display:grid;gap:10px}
.socials-edit legend{font-size:13px;font-weight:700;padding:0 6px}
.ath-av{width:34px;height:34px;border-radius:50%;object-fit:cover;float:left;margin:2px 10px 0 0;background:var(--line)}
.ap-vitals{display:flex;gap:18px;flex-wrap:wrap;margin-top:10px}
.ap-vitals div{display:grid}
.ap-vitals b{font-family:var(--f-display);font-size:30px;font-weight:800;line-height:1}
.ap-vitals span{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
.ap-socials{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.ap-socials a{font-size:13.5px;font-weight:700;padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:var(--raised);color:var(--ink);text-decoration:none}
.ap-socials a:hover{border-color:var(--ink)}
.ap-open .ap-play{position:absolute;inset:0;display:grid;place-items:center;color:#FFFFFF;font-size:42px;text-shadow:0 2px 12px rgba(0,0,0,.6);pointer-events:none}
.ap-open{position:relative}
.ap-open video{width:100%;height:100%;object-fit:cover;display:block;background:#000}
.ap-linktile{width:100%;height:100%;display:grid;place-items:center;align-content:center;gap:6px;background:#0E1B33;color:#FFFFFF;font-weight:700;text-align:center;padding:10px}
.ap-linktile small{color:rgba(255,255,255,.7);font-weight:400}
.ap-box video,.ap-box iframe{max-width:100%;max-height:100%;justify-self:center;align-self:center;min-height:0;background:#000;border:0}
.ap-box iframe{width:min(100%,1100px);aspect-ratio:16/9;height:auto}
.ap-box .ap-stage{display:grid;min-height:0}
/* upcoming events */
.rail-l{display:grid;gap:16px;align-content:start;min-width:0}
.ev-list{list-style:none;margin:0;padding:4px 0}
.ev-list li+li{border-top:1px solid var(--line)}
.ev{display:grid;grid-template-columns:46px minmax(0,1fr);gap:12px;align-items:center;padding:12px 16px;text-decoration:none;color:var(--ink)}
.ev-t{font-size:14.5px;line-height:1.25}
.ev:hover .ev-t{text-decoration:underline}
.ev-ex{margin:0;padding:0 16px 6px}
.ev-ex .example-flag{font-size:10.5px}
.ev:hover{background:var(--surface)}
.ev:hover .ev-b>b{text-decoration:underline}
.ev-cal{display:grid;align-content:center;justify-items:center;height:52px;border-radius:10px;background:var(--red);color:#FFFFFF;line-height:1}
.ev-cal small{font-size:10.5px;font-weight:800;letter-spacing:.1em}
.ev-cal b{font-family:var(--f-display);font-size:24px;font-weight:800;margin-top:2px}
.ev-b{display:grid;gap:2px;min-width:0}
.ev-b>b{font-size:14.5px;line-height:1.25}
.ev-b>span{font-size:13px;font-weight:600}
.ev-b>small{font-size:12px;color:var(--muted);line-height:1.35}
.ev-tags{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px}
.ev-when{font-size:11.5px;font-weight:800;color:var(--copper)}
.ev-tags .example-flag{font-size:10.5px}
.ev-none{margin:0;padding:12px 16px;font-size:13.5px;color:var(--muted)}
.ev-cta{margin:4px 16px 16px;justify-content:center;text-align:center;font-size:13.5px}
@media (max-width:1100px){.front>.rail-l{display:grid!important;grid-column:1/-1;order:3}.rail-l>aside{display:none}.rail-l .events .ev-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}.rail-l .events .ev-list li+li{border-top:0}}
/* slideshow arrows over the photo */
.slides-wrap{position:relative;min-width:0;width:100%;overflow:hidden}
.pic-nav{position:absolute;left:0;right:0;top:0;aspect-ratio:16/9;display:flex;justify-content:space-between;align-items:center;padding:0 14px;pointer-events:none;z-index:2}
.pic-arrow{pointer-events:auto;width:48px;height:48px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(10,19,34,.55);color:#FFFFFF;display:grid;place-items:center;cursor:pointer;padding:0;backdrop-filter:blur(4px);box-shadow:0 6px 18px rgba(0,0,0,.3);transition:background .15s,transform .15s}
.pic-arrow svg{width:24px;height:24px}
.pic-arrow:hover{background:rgba(10,19,34,.8);transform:scale(1.06)}
.pic-arrow:focus-visible{outline:3px solid #FFFFFF;outline-offset:2px}
.pic-arrow:disabled{display:none}
@media (max-width:600px){.pic-nav{padding:0 8px}.pic-arrow{width:40px;height:40px}.pic-arrow svg{width:20px;height:20px}}
/* Rivalry Talk forum */
.rtalk{display:grid;gap:14px}
.rt-rules{display:flex;gap:10px;align-items:flex-start;padding:12px 16px;border-radius:12px;background:#FFF4E5;border:1px solid #F2C38B;color:#5A3510;font-size:14px;line-height:1.45}
.rt-rules b{flex:none;font-size:14px}
@media (prefers-color-scheme:dark){.rt-rules{background:#3A2814;border-color:#7A5326;color:#FBE3C4}}
.rt-gate p{margin:0}
.rt-gate{display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:14px}
.rt-who{color:var(--muted)}
.rt-banned{color:var(--red);font-weight:700}
.rt-name{display:grid;gap:10px;max-width:560px;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--raised)}
.rt-name label{display:grid;gap:4px;font-size:13px;font-weight:600}
.rt-agree{display:flex!important;gap:8px;align-items:flex-start;font-weight:500!important;line-height:1.4}
.rt-agree input{width:auto;margin-top:3px}
.rt-newform{display:grid;gap:10px;padding:16px}
.rt-newform label,.rt-replyf label{display:grid;gap:4px;font-size:13px;font-weight:600}
.rt-topics{list-style:none;margin:0;padding:0;overflow:hidden}
.rt-topics li+li{border-top:1px solid var(--line)}
.rt-topic{all:unset;box-sizing:border-box;display:grid;gap:3px;width:100%;padding:14px 18px;cursor:pointer}
.rt-topic:hover{background:var(--surface)}
.rt-topic:focus-visible{outline:3px solid var(--copper);outline-offset:-3px}
.rt-tt{font-weight:700;font-size:15.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.rt-tm{font-size:12.5px;color:var(--muted)}
.rt-pin,.rt-hid{font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:2px 7px;border-radius:999px;background:var(--surface);color:var(--muted)}
.rt-pin{background:var(--state);color:var(--state-ink)}
.rt-hid{background:#FDE2E2;color:#8A1C1C}
.rt-wait{font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:2px 7px;border-radius:999px;background:#FFF1C2;color:#7A5A00}
.rt-empty{padding:16px 18px;color:var(--muted);font-size:14px}
.rt-thread{padding:16px 18px;display:grid;gap:12px}
.rt-th{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.rt-thread h3{font-size:24px;margin:0}
.rt-post{padding:12px 0;border-top:1px solid var(--line);display:grid;gap:6px}
.rt-post header{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.rt-post header b{font-size:14.5px}
.rt-post header span{font-size:12.5px;color:var(--muted)}
.rt-text p{margin:0 0 6px;font-size:15px;line-height:1.5;overflow-wrap:anywhere}
.hidden-post{opacity:.55}
.rt-acts{display:flex;gap:14px;flex-wrap:wrap;align-items:center}
.rt-link{all:unset;cursor:pointer;font-size:12.5px;font-weight:700;color:var(--muted)}
.rt-link:hover{color:var(--ink);text-decoration:underline}
.rt-link:focus-visible{outline:2px solid var(--copper);outline-offset:2px}
.rt-link.danger{color:var(--red)}
.rt-banc{display:flex;gap:10px;align-items:center;font-size:12.5px}
.rt-report{display:grid;gap:8px;max-width:420px;padding:10px 12px;border:1px solid var(--line);border-radius:10px}
.rt-report label{display:grid;gap:4px;font-size:12.5px;font-weight:600}
.rt-replyf{display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px}
.rt-replyf>button{justify-self:start}
.rt-msg{margin:0;font-size:13px;min-height:0}
.rt-msg.err{color:var(--red);font-weight:600}
.rt-msg.ok{color:#1E7A46;font-weight:600}
/* sports dropdown */
.nav li.has-menu{display:flex;align-items:stretch;position:relative}
.nav li.has-menu>a{padding-right:2px}
.nav-caret{all:unset;cursor:pointer;display:grid;place-items:center;padding:0 8px 0 2px;color:#C9CED6}
.nav-caret svg{width:16px;height:16px;transition:transform .15s}
.nav-caret[aria-expanded="true"] svg{transform:rotate(180deg)}
.nav-caret:hover{color:#FFFFFF;background:rgba(255,255,255,.07)}
.nav-caret:focus-visible{outline:2px solid #FFFFFF;outline-offset:-4px}
.sports-menu{position:fixed;z-index:80;width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 90px);overflow:auto;background:#1E2126;color:#E4E7EB;border:1px solid #33373D;border-radius:14px;box-shadow:0 22px 50px rgba(0,0,0,.45);padding:10px}
.sports-menu ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}
.sports-menu a{display:block;padding:9px 12px;border-radius:8px;color:#E4E7EB;text-decoration:none;font-weight:600;font-size:14px}
.sports-menu a:hover,.sports-menu a:focus-visible{background:rgba(255,255,255,.09);color:#FFFFFF;outline:none}
.sports-menu .sm-all{font-weight:800;color:#FFD08A;margin-bottom:4px;border-bottom:1px solid #33373D;border-radius:8px 8px 0 0}
@media (max-width:600px){.sports-menu ul{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* register */
.regbtn{flex:none;display:inline-flex;align-items:center;height:36px;padding:0 16px;border-radius:999px;background:#E0312B;color:#FFFFFF;font-weight:800;font-size:14px;text-decoration:none;white-space:nowrap}
.regbtn:hover{background:#C42520}
.regbtn.on{box-shadow:0 0 0 2px #FFFFFF inset}
.regbtn:focus-visible{outline:3px solid #FFFFFF;outline-offset:2px}
.reg{display:grid;gap:14px;max-width:980px}
.rg-gate{display:grid;gap:10px}
.rg-gate p{margin:0}
.rg-done{padding:10px 14px;border-radius:10px;background:var(--surface);font-weight:600}
.rg-form{display:grid;gap:16px;padding:20px 22px}
.rg-form label{display:grid;gap:4px;font-size:13.5px;font-weight:600}
.rg-form label small{font-weight:500;color:var(--muted);font-size:12px}
.rg-form input[readonly]{background:var(--surface);color:var(--muted)}
.rg-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.rg-three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.rg-q{border:1px solid var(--line);border-radius:12px;padding:10px 14px 12px;margin:0;min-width:0}
.rg-q legend{font-weight:700;font-size:13.5px;padding:0 4px}
.rg-opts{display:flex;flex-wrap:wrap;gap:6px 14px}
.rg-form .rg-opt{display:inline-flex;align-items:center;gap:6px;font-weight:500;font-size:14px;cursor:pointer}
.rg-opt input,.rg-agree input{width:auto;margin:0}
.rg-hint{margin:0 0 10px;font-size:13px;color:var(--muted)}
.rg-inv{display:grid;grid-template-columns:22px minmax(0,1fr) minmax(0,1.2fr);gap:10px;align-items:end;margin-bottom:8px}
.rg-n{font-family:var(--f-display);font-weight:800;font-size:18px;color:var(--muted);padding-bottom:10px}
.rg-form .rg-inv label{font-size:12px}
.rg-form .rg-agree{display:flex;gap:8px;align-items:flex-start;font-weight:500;line-height:1.4}
.rg-msg{margin:0;font-size:14px}
.rg-msg.err{color:var(--red);font-weight:600}
.rg-msg.ok{color:#1E7A46;font-weight:700}
@media (max-width:760px){.rg-two,.rg-three{grid-template-columns:1fr}.rg-inv{grid-template-columns:22px 1fr}.rg-inv label:last-child{grid-column:2}.regbtn{height:32px;padding:0 12px;font-size:13px}}
.smeta .story-add{height:28px;padding:0 12px;font-size:12.5px;border-radius:999px}
.smeta{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.lead.news{padding-top:0}
@media (min-width:1101px){.top nav{flex:none}.top .hsearch{flex:1 1 auto;min-width:0;max-width:260px;margin-left:auto}}
@media (max-width:1400px) and (min-width:1101px){.nav a{padding-inline:7px}.nav-caret{padding:0 6px 0 0}.regbtn{padding:0 12px}.top .wrap{gap:10px}.top .hsearch button{display:none}}
@media (max-width:1240px) and (min-width:1101px){.top .hsearch{display:none}.top .regbtn{margin-left:auto}}
@media (max-width:1100px) and (min-width:761px){.top .regbtn,.top .authbtn{order:3}.top nav{order:9}}
/* quick-pick program dropdowns */
.pk-wrap{position:relative;display:block}
.pk-wrap.has-chip input{padding-left:46px}
.pk-chosen{position:absolute;left:7px;top:50%;transform:translateY(-50%);pointer-events:none;display:flex}
.pk-logo{width:30px;height:30px;flex:none;border-radius:8px;background:#FFFFFF;box-shadow:inset 0 0 0 1px var(--line);display:grid;place-items:center;overflow:hidden;font-family:var(--f-display);font-weight:800;font-size:11px;color:#FFFFFF}
.pk-logo img{width:84%;height:84%;object-fit:contain;display:block}
.pk-logo.none{background:var(--c1,#1D3B6E);box-shadow:none}
.pk-list{position:absolute;z-index:60;left:0;right:0;top:calc(100% + 4px);margin:0;padding:4px;list-style:none;background:var(--raised);border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 40px rgba(8,14,28,.22);max-height:330px;overflow:auto}
.pk-opt{display:flex;gap:10px;align-items:center;padding:7px 8px;border-radius:8px;cursor:pointer}
.pk-opt:hover,.pk-opt.on{background:var(--surface)}
.pk-t{display:grid;min-width:0}
.pk-t b{font-size:14px;font-weight:600;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pk-t small{font-size:12px;color:var(--muted);font-weight:500}
.pk-note{padding:8px 10px;font-size:12.5px;color:var(--muted)}
/* All-Time Top 25 */
.rk{display:grid;gap:14px}
.rk-pickrow{display:flex;gap:14px;align-items:end;flex-wrap:wrap}
.rk-pickrow label{display:grid;gap:4px;font-size:13px;font-weight:600;min-width:190px}
.rk-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}
.rk .card-h small{font-size:12.5px;color:var(--muted);font-weight:600}
.rk-list,.rk-mine-list,.rk-hits{list-style:none;margin:0;padding:0}
.rk-row+.rk-row{border-top:1px solid var(--line)}
.rk-res,.rk-hit{all:unset;box-sizing:border-box;display:grid;grid-template-columns:34px 38px minmax(0,1fr) 38px auto;gap:10px;align-items:center;width:100%;padding:10px 16px;cursor:pointer}
.rk-res:hover,.rk-hit:hover{background:var(--surface)}
.rk-res:focus-visible,.rk-hit:focus-visible{outline:3px solid var(--copper);outline-offset:-3px}
.rk-hit{grid-template-columns:38px minmax(0,1fr) auto;padding:8px 10px;border-radius:10px}
.rk-n{font-family:var(--f-display);font-weight:800;font-size:22px;text-align:center}
.rk-row:nth-child(-n+3) .rk-n{color:var(--copper)}
.rk-logo{width:38px;height:38px;font-size:12px}
.rk-sp{width:38px}
.rk-who{display:grid;min-width:0}
.rk-who b{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rk-who small{font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rk-pts{display:grid;justify-items:end;text-align:right}
.rk-pts b{font-size:14px}
.rk-pts small{font-size:11.5px;color:var(--muted);white-space:nowrap}
.rk-addt{font-size:12.5px;font-weight:800;color:var(--copper)}
.rk-why{padding:4px 16px 14px 60px;display:grid;gap:8px}
.rk-why blockquote{margin:0;padding:8px 12px;border-left:3px solid var(--copper);background:var(--surface);border-radius:0 8px 8px 0}
.rk-why blockquote p{margin:0 0 4px;font-size:14px;line-height:1.45}
.rk-why cite{font-size:12px;color:var(--muted);font-style:normal;margin-right:10px}
.rk-prof{font-size:13px;font-weight:700;color:var(--copper);text-decoration:none}
.rk-empty{padding:14px 16px;color:var(--muted);font-size:14px}
.rk-gate{padding:12px 16px;display:grid;gap:10px}
.rk-gate p{margin:0}
#rkBallot{padding:4px 16px 16px;display:grid;gap:12px}
.rk-who-line{margin:0;font-size:13px;color:var(--muted)}
.rk-pick{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:grid;gap:8px;margin-bottom:8px}
.rk-ph{display:grid;grid-template-columns:30px 38px minmax(0,1fr) auto;gap:10px;align-items:center}
.rk-tools{display:flex;gap:4px}
.rk-mv{width:30px;height:30px;border-radius:8px;border:1px solid var(--line);background:var(--raised);color:var(--ink);font:inherit;font-weight:800;cursor:pointer}
.rk-mv:disabled{opacity:.35;cursor:default}
.rk-mv:hover:not(:disabled){background:var(--surface)}
.rk-reason{display:grid;gap:4px;font-size:12.5px;font-weight:600}
.rk-reason small{justify-self:end;font-weight:500;color:var(--muted)}
.rk-add{position:relative;display:grid;gap:4px}
.rk-add label{display:grid;gap:4px;font-size:13px;font-weight:600}
.rk-hits{position:absolute;z-index:40;top:calc(100% - 14px);left:0;right:0;background:var(--raised);border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 40px rgba(8,14,28,.22);padding:4px;max-height:340px;overflow:auto}
.rk-msg{margin:0;font-size:14px}
.rk-msg.err{color:var(--red);font-weight:600}
.rk-msg.ok{color:#1E7A46;font-weight:700}
.rk-rules{margin:0;font-size:12px;color:var(--muted)}
.rk-leave{padding:10px 14px;border-radius:10px;background:#FFF4E5;border:1px solid #F2C38B;color:#5A3510;font-size:14px}
@media (max-width:900px){.rk-grid{grid-template-columns:1fr}}
@media (max-width:520px){.rk-res{grid-template-columns:28px 32px minmax(0,1fr) auto;padding:10px 12px}.rk-res>.clogo:nth-of-type(2),.rk-res>.rk-sp{display:none}.rk-logo{width:32px;height:32px}.rk-why{padding-left:16px}}
/* database filters */
.filters{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))!important}
.filters .q{grid-column:1/-1}
.f-clear{align-self:end;height:44px}
.badge.star{background:#FFE7A8;color:#5A3D00}
@media (prefers-color-scheme:dark){.badge.star{background:#5A4410;color:#FFE7A8}}
.ap-acc{margin-top:14px;padding:10px 14px;border-left:3px solid var(--copper);background:var(--surface);border-radius:0 10px 10px 0}
.ap-acc b{font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.ap-acc p{margin:4px 0 0}
.ap-more{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:800;color:var(--copper);white-space:nowrap}
.ap-more::after{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg) translateY(-2px);transition:transform .15s}
.ap-more[aria-expanded="true"]::after{transform:rotate(225deg) translate(-2px,0)}
.ap-more:hover{text-decoration:underline}
.ap-more:focus-visible{outline:2px solid var(--copper);outline-offset:3px;border-radius:4px}
/* ad slots */
.ad-slot{display:grid;justify-items:center;gap:4px}
.ad-lb{margin:22px auto 4px;padding:0 16px;max-width:1280px}
.ad-label{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.ad-frame{position:relative;display:block;width:100%;border-radius:6px;overflow:hidden;background:var(--surface);box-shadow:0 0 0 1px var(--line)}
.ad-frame img,.ad-frame svg{display:block;width:100%;height:100%;object-fit:cover}
a.ad-frame:focus-visible{outline:3px solid var(--c1);outline-offset:3px}
.ad-sample{position:absolute;top:6px;right:6px;font-size:10px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;background:rgba(255,255,255,.92);color:#121417;padding:2px 7px;border-radius:999px}
.ad-lb .ad-sample{top:4px;right:4px}
/* aligned program cells */
.prog-cell{display:grid;grid-template-columns:38px minmax(0,1fr) 30px;align-items:center;gap:10px;min-width:0;text-align:left}
.hs-cell{grid-template-columns:38px minmax(0,1fr)}
.prog-cell .pc-t{min-width:0}
.prog-cell .pc-t b{display:block;font-weight:600;font-size:14px;line-height:1.25;overflow-wrap:anywhere}
.prog-cell .pc-t small{display:block;font-size:12px;color:var(--muted);line-height:1.35}
.prog-cell .clogo{width:38px;height:38px}
.clogo.empty{background:transparent!important;box-shadow:inset 0 0 0 1.5px var(--line);color:var(--muted);font-family:var(--f-body);font-weight:600}
.prog-cell .plogo{margin:0;width:30px;height:30px}
.plogo.empty,.plogo:not(.has-logo){background:transparent;box-shadow:none}
.aw-list li .aw-yr{white-space:nowrap}
.aw-list li{grid-template-columns:64px minmax(0,1fr) minmax(0,250px) minmax(0,290px)!important}
@media (max-width:900px){.aw-list li{grid-template-columns:52px minmax(0,1fr) minmax(0,1fr)!important}.aw-list li .aw-who{grid-column:2/4}.aw-list li .hs-cell{grid-column:2}.aw-list li .college{grid-column:3}}
@media (max-width:600px){.aw-list li .aw-yr{font-size:20px}.aw-list li{grid-template-columns:52px minmax(0,1fr)!important}.aw-list li .aw-who,.aw-list li .hs-cell,.aw-list li .college{grid-column:2}}
/* school page: stats row, then team photos (left) and a 3x3 grid of player cards (right) */
#schoolPage .school-hero{gap:14px;padding-top:16px}
#schoolPage .school-id{gap:14px}
#schoolPage .crest{width:64px;height:64px;border-radius:16px;font-size:26px}
#schoolPage .school-id h1{font-size:clamp(32px,4.2vw,52px);line-height:1}
#schoolPage .sp-tab{padding:9px 14px 8px}
.sp-glance div{padding:10px 14px;display:flex;align-items:baseline;gap:10px}
.sp-glance b{font-size:28px}
.sp-glance span{font-size:13px}
@media (max-width:640px){.sp-glance div{display:grid;gap:2px}}
.sp-split{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:16px;align-items:stretch}
.sp-split .team-hero{grid-template-rows:minmax(0,1fr) auto}
.sp-split .th-frame{aspect-ratio:auto;height:100%;min-height:340px}
.sp-players{display:grid;grid-template-rows:auto minmax(0,1fr);gap:8px;min-width:0}
.spp-h{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.spp-h h2{font-size:22px;text-transform:uppercase}
.spp-h a{font-size:13px;font-weight:700;color:var(--copper);text-decoration:none}
.spp-h a:hover{text-decoration:underline}
.spp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:1fr;gap:8px}
.spp{position:relative;display:block;aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--pc,#1D2B45);color:#FFFFFF;text-decoration:none;isolation:isolate}
.spp img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.spp .spp-in{position:absolute;inset:0;display:grid;place-items:center;font-family:var(--f-display);font-size:clamp(26px,3vw,40px);font-weight:800;color:rgba(255,255,255,.9);z-index:-2;padding-bottom:22%}
.spp::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(5,10,20,.88) 0%,rgba(5,10,20,.35) 42%,rgba(5,10,20,0) 62%);z-index:-1}
.spp-t{position:absolute;left:8px;right:8px;bottom:7px;display:grid;gap:1px}
.spp-t b{font-size:13px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.spp-t small{font-size:11px;color:rgba(255,255,255,.82);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.spp-as{position:absolute;top:6px;left:6px;font-size:9.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;background:var(--state);color:var(--state-ink);padding:2px 6px;border-radius:999px}
a.spp:hover{outline:3px solid var(--copper);outline-offset:-3px}
a.spp:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
.spp.empty{background:transparent;border:1.5px dashed var(--line)}
.spp.empty::after{display:none}
button.spp.add{font:inherit;cursor:pointer;color:var(--muted);font-weight:700;font-size:12.5px;display:grid;place-items:center;text-align:center;padding:8px;width:100%}
button.spp.add:hover{color:var(--ink);border-color:var(--ink)}
@media (max-width:900px){.sp-split{grid-template-columns:1fr}.sp-split .th-frame{aspect-ratio:16/9;height:auto;min-height:0}.spp-t b{font-size:14px}}
@media (max-width:640px){.sp-split .th-frame{aspect-ratio:4/3}}
/* program logos */
.clogo.has-logo,.sd-crest.has-logo,.crest.has-logo{background:#FFFFFF!important;box-shadow:inset 0 0 0 1px rgba(14,27,51,.12)}
.clogo.has-logo img,.sd-crest.has-logo img,.crest.has-logo img{width:84%;height:84%;object-fit:contain;display:block}
.plogo{width:30px;height:30px;flex:none;border-radius:8px;background:#FFFFFF;display:grid;place-items:center;box-shadow:inset 0 0 0 1px rgba(14,27,51,.12);margin-left:auto}
.plogo.lead{margin-left:0;width:38px;height:38px;border-radius:10px}
.plogo img{width:80%;height:80%;object-fit:contain;display:block}
@media (max-width:520px){.row3{grid-template-columns:repeat(2,minmax(0,1fr))}}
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
swap('  var VIEWS=["home","news","sports","awards","college","athletes","school","rivalry"];', '  var VIEWS=["home","news","sports","awards","college","athletes","school","rivalry","athlete"];')
swap('var h=(location.hash||"#home").slice(1); if(VIEWS.indexOf(h)<0)h="home";',
     'var h=(location.hash||"#home").slice(1).split("/")[0]; if(VIEWS.indexOf(h)<0)h="home";')

# ---------- athlete bios and profile links ----------
swap("""      <label for="aLevel">College level<select id="aLevel"></select></label>
    </div>
    <div class="awards-edit">""", """      <label for="aLevel">College level<select id="aLevel"></select></label>
    </div>
    <label for="aBio">Bio<textarea id="aBio" maxlength="4000" rows="5" placeholder="A few sentences: high school highlights, college career, where they are now."></textarea></label>
    <div class="awards-edit">""")
swap('$("aLevel").value=a&&a.collegeLevel?a.collegeLevel:LEVELS[0];', '$("aLevel").value=a&&a.collegeLevel?a.collegeLevel:LEVELS[0];$("aBio").value=a?a.bio||"":"";')
swap('collegeLevel:$("aLevel").value,awards:draftAwards.slice(),', 'collegeLevel:$("aLevel").value,bio:$("aBio").value.trim(),awards:draftAwards.slice(),')
swap('      var c1=el("td","ath");c1.appendChild(el("b",null,a.name));', '      var c1=el("td","ath");c1.appendChild(athLink(a));')
swap('      g.forEach(function(a){var c=el("article","acard"),t=el("div","ath");t.appendChild(el("b",null,a.name));', '      g.forEach(function(a){var c=el("article","acard"),t=el("div","ath");t.appendChild(athLink(a));')
swap('var w=el("div","aw-who");w.appendChild(el("b",null,r.a.name));', 'var w=el("div","aw-who");w.appendChild(athLink(r.a));')
swap('awards:[{type:"All-State",year:2016},{type:"All-League",year:2015}]},', 'awards:[{type:"All-State",year:2016},{type:"All-League",year:2015}],bio:"Example bio. A four-year varsity center who led the program to its first state semifinal, then played four seasons at Arizona State before signing overseas."},')

# ---------- more sports and college levels (from the all-time athlete sheet) ----------
swap('var SPORTS=["Basketball","Football","Baseball","Softball","Soccer","Volleyball","Track & Field","Cross Country","Wrestling","Swimming & Diving","Tennis","Golf","Beach Volleyball","Lacrosse"]', 'var SPORTS=["Basketball","Football","Baseball","Softball","Soccer","Volleyball","Track & Field","Cross Country","Wrestling","Swimming & Diving","Tennis","Golf","Beach Volleyball","Lacrosse","Gymnastics","Field Hockey","Ice Hockey","Cycling","Archery","Judo","Boxing","Mixed Martial Arts","Badminton"]')
swap('var LEVELS=["NCAA Division I","NCAA Division II","NCAA Division III","NAIA","NJCAA (Junior College)","Professional","Not playing in college"]', 'var LEVELS=["NCAA Division I","NCAA Division II","NCAA Division III","NCAA (division not listed)","NAIA","NJCAA (Junior College)","College (level not listed)","Professional","Not playing in college"]')

# ---------- Sports page: centered cards with the Arizona mark, sport colors and sharing ----------
a = s.index("  function openSport(sp){"); b = s.index("  var awType=")
s = s[:a] + open(__file__.replace("port.py", "sports.js"), encoding="utf-8").read() + s[b:]
# a sport link (#athletes/basketball) opens the database filtered to that sport
swap('var h=(location.hash||"#home").slice(1).split("/")[0]; if(VIEWS.indexOf(h)<0)h="home";',
     'var h=(location.hash||"#home").slice(1).split("/")[0]; if(VIEWS.indexOf(h)<0)h="home";'
     'if(h==="athletes"){var sl=decodeURIComponent((location.hash.split("/")[1]||""));var spn=sl?SPORTS.filter(function(x){return sportSlug(x)===sl})[0]:null;if(spn&&$("fSport").value!==spn){$("fSport").value=spn;renderTable()}}')

# ---------- height, weight, social links and directory photos ----------
swap("""    <label for="aBio">Bio<textarea""", """    <div class="row3">
      <label for="aFt">Height (ft)<input id="aFt" type="number" min="4" max="7" placeholder="6" inputmode="numeric"></label>
      <label for="aInch">Height (in)<input id="aInch" type="number" min="0" max="11" placeholder="2" inputmode="numeric"></label>
      <label for="aLb">Weight (lb)<input id="aLb" type="number" min="70" max="450" placeholder="185" inputmode="numeric"></label>
    </div>
    <fieldset class="socials-edit"><legend>Social media (add only with the athlete's permission)</legend>
      <div class="row2">
        <label for="sInstagram">Instagram<input id="sInstagram" maxlength="200" placeholder="@handle or link" autocomplete="off"></label>
        <label for="sX">X (Twitter)<input id="sX" maxlength="200" placeholder="@handle or link" autocomplete="off"></label>
        <label for="sTiktok">TikTok<input id="sTiktok" maxlength="200" placeholder="@handle or link" autocomplete="off"></label>
        <label for="sYoutube">YouTube<input id="sYoutube" maxlength="200" placeholder="@channel or link" autocomplete="off"></label>
        <label for="sHudl">Hudl<input id="sHudl" maxlength="200" placeholder="https://www.hudl.com/profile/…" autocomplete="off"></label>
        <label for="sWebsite">Website<input id="sWebsite" maxlength="200" placeholder="https://…" autocomplete="off"></label>
      </div>
    </fieldset>
    <label for="aBio">Bio<textarea""")
swap('$("aBio").value=a?a.bio||"":"";', '$("aBio").value=a?a.bio||"":"";fillProfile(a);')
swap('    var body={name:name,school:school,city:$("aCity").value.trim(),', '    var pf=profileFields();if(pf.error){msg("aMsg",pf.error,"err");return}\n    var body={heightIn:pf.heightIn,weightLb:pf.weightLb,socials:pf.socials,name:name,school:school,city:$("aCity").value.trim(),')
swap('  function closeForm(){$("drawer").hidden=true;editingId=null}', """  var SOC={instagram:["sInstagram","https://instagram.com/"],x:["sX","https://x.com/"],tiktok:["sTiktok","https://www.tiktok.com/@"],youtube:["sYoutube","https://www.youtube.com/@"],hudl:["sHudl",""],website:["sWebsite",""]};
  function fillProfile(a){
    var h=a&&a.heightIn;$("aFt").value=h?Math.floor(h/12):"";$("aInch").value=h?h%12:"";$("aLb").value=a&&a.weightLb?a.weightLb:"";
    var so=(a&&a.socials)||{};Object.keys(SOC).forEach(function(k){$(SOC[k][0]).value=so[k]||""});
  }
  function profileFields(){
    var ft=$("aFt").value.trim(),inch=$("aInch").value.trim(),lb=$("aLb").value.trim(),out={heightIn:null,weightLb:null,socials:{}};
    if(ft||inch){var h=(parseInt(ft,10)||0)*12+(parseInt(inch,10)||0);if(!(h>=48&&h<=96)||(inch&&(+inch<0||+inch>11)))return {error:"Check the height: feet 4 to 7, inches 0 to 11."};out.heightIn=h}
    if(lb){var w=parseInt(lb,10);if(!(w>=70&&w<=450))return {error:"Check the weight: 70 to 450 lb."};out.weightLb=w}
    for(var k in SOC){
      var v=$(SOC[k][0]).value.trim();if(!v)continue;
      if(!/^https?:\\/\\//i.test(v)){
        if(!SOC[k][1])return {error:"Enter the full "+(k==="hudl"?"Hudl":"website")+" address, starting with https://"};
        v=SOC[k][1]+v.replace(/^@/,"").replace(/[^A-Za-z0-9._-]/g,"");
      }
      v=v.replace(/^http:\\/\\//i,"https://");
      if(!/^https:\\/\\/[^\\s<>"]+$/.test(v))return {error:"That "+k+" link doesn't look right."};
      out.socials[k]=v;
    }
    return out;
  }
  function closeForm(){$("drawer").hidden=true;editingId=null}""")
swap('      var c1=el("td","ath");c1.appendChild(athLink(a));', '      var c1=el("td","ath");if(a.photoPath&&window.AL&&AL.mediaUrl){var av=el("img","ath-av");av.alt="";av.loading="lazy";av.src=AL.mediaUrl(a.photoPath);c1.appendChild(av)}c1.appendChild(athLink(a));')

# ---------- upcoming events in the left column ----------
swap('    <aside class="rail-l card" aria-label="Quick links">', '    <div class="rail-l">\n    <aside class="card" aria-label="Quick links">')
swap('''        <li><a href="#college"><i class="b"></i>College bound</a></li>
      </ul>
    </aside>''', r'''        <li><a href="#college"><i class="b"></i>College bound</a></li>
      </ul>
    </aside>
    <section class="card events" aria-labelledby="evH">
      <div class="card-h"><span id="evH">Upcoming events</span></div>
      <ul class="ev-list" id="evList"></ul>
      <p class="ev-ex" id="evEx" hidden><span class="example-flag">Example games</span></p>
      <a class="btn primary ev-cta" href="#rivalry">Get rivalry game tickets</a>
    </section>
    </div>''')

# ---------- home page ad slots ----------
swap('''        <ul class="heads" id="topHeads"></ul>
      </section>''', r'''        <ul class="heads" id="topHeads"></ul>
      </section>
      <aside class="ad-slot ad-mr" data-ad-slot="rectangle" aria-label="Advertisement" hidden></aside>''')
swap('''  </div>
  </div>

  <section class="sec" aria-label="Statewide totals">''', r'''  </div>
  </div>

  <aside class="ad-slot ad-lb" data-ad-slot="leaderboard" aria-label="Advertisement" hidden></aside>

  <section class="sec" aria-label="Statewide totals">''')

# ---------- program logos in the college cell ----------
swap('    var logo=el("span","clogo",initials(a.college));logo.style.setProperty("--cc",colorFor(a.college));logo.setAttribute("aria-hidden","true");',
     '    var logo=el("span","clogo",initials(a.college));logo.style.setProperty("--cc",colorFor(a.college));logo.setAttribute("aria-hidden","true");if(window.ALLogos)ALLogos.apply(logo,"college",a.college);')
swap('    wrap.appendChild(logo);wrap.appendChild(t);return wrap;',
     '    wrap.appendChild(logo);wrap.appendChild(t);if(a.proTeam&&window.ALLogos){var pb=ALLogos.proBadge(a.proTeam);if(pb)wrap.appendChild(pb)}return wrap;')
swap('none.appendChild(el("small",null,a.collegeLevel||""));wrap.appendChild(none);return wrap}',
     'none.appendChild(el("small",null,a.proTeam||a.collegeLevel||""));var pb0=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;if(pb0){pb0.classList.add("lead");wrap.appendChild(pb0)}wrap.appendChild(none);return wrap}')

# ---------- share athlete helpers with the schools script ----------
swap("  function renderAll(){renderTable();renderStats();renderSchool();renderSchoolList();renderSports();renderAwards();renderCollege();showExNotes()}",
     "  function renderAll(){renderTable();renderStats();renderSchoolList();renderSports();renderAwards();renderCollege();showExNotes();document.dispatchEvent(new Event(\"al:data\"))}\n"
     '  function athLink(a){var b=el("b"),l=el("a","ath-link",a.name);l.href="#athlete/"+encodeURIComponent(a.id);b.appendChild(l);return b}\n'
     '  window.ALData={athletes:athletes,usingExamples:usingExamples,collegeCell:collegeCell,badgeList:badgeList,inCollege:inCollege,inPros:inPros,countAwards:countAwards,openForm:function(a){openForm(a)},rerender:function(){renderAll()}};')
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
      <div class="glance sp-glance" id="spGlance" aria-label="This program at a glance"></div>
      <div class="sp-split">
      <section class="team-hero" id="teamHero" aria-roledescription="carousel" aria-label="Team photos, year by year">
        <div class="th-frame">
          <div class="th-stage" id="thStage"></div>
          <div class="th-ctl"><button type="button" id="thTag" hidden>Tag athletes</button><button type="button" id="thPrev" aria-label="Previous season">‹</button><button type="button" id="thPlay">Pause</button><button type="button" id="thNext" aria-label="Next season">›</button></div>
        </div>
        <div class="th-years" id="thYears" role="group" aria-label="Choose a season"></div>
        <p class="sr-only" id="thLive" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"></p>
      </section>
      <section class="sp-players" aria-labelledby="spPlH">
        <div class="spp-h"><h2 id="spPlH">Players</h2><a href="#" id="spPlAll">All alumni ↓</a></div>
        <div class="spp-grid" id="spPlayers"></div>
      </section>
      </div>
    </section>
    <section class="sec">
      <div class="sec-head"><span class="eyebrow">Alumni</span><h2 id="spAlumniH">Alumni</h2></div>
      <div class="cards" id="spCards"></div>
    </section>
  </div>
</main>

<div class="drawer" id="tgDrawer" hidden>
  <form class="panel" id="tgForm" aria-labelledby="tgTitle">
    <div class="panel-head"><h2 id="tgTitle">Tag athletes</h2><button class="btn small ghost" type="button" id="tgClose">Close</button></div>
    <p class="muted" style="margin:0">Tick everyone in this photo. Their profiles will show it, and their names appear under the photo. Athletes who played that season are listed first.</p>
    <div class="tg-list" id="tgList"></div>
    <p class="form-msg" id="tgMsg" aria-live="polite"></p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" type="submit" id="tgSave">Save tags</button><button class="btn ghost" type="button" id="tgCancel">Cancel</button></div>
  </form>
</div>

<!-- ATHLETE PROFILE -->
<main class="wrap view" id="v-athlete" hidden>
  <section class="sec">
    <a class="sp-back" href="#athletes">← Alumni Database</a>
    <div class="empty-note" id="apEx" hidden><span class="example-flag">Example data</span><span>This is an example athlete. Real profiles appear once athletes are added.</span></div>
    <div class="ap-head">
      <div class="ap-photo" id="apPhoto" aria-hidden="true"></div>
      <div>
        <span class="eyebrow" id="apEyebrow"></span>
        <h1 id="apName"></h1>
        <div class="school-meta" id="apMeta"></div>
        <div id="apCollege" style="margin-top:10px"></div>
        <div class="ap-vitals" id="apVitals" hidden></div>
        <div id="apBadges"></div>
        <div class="ap-socials" id="apSocials" hidden aria-label="Social media"></div>
        <div class="ap-actions" id="apActions" hidden><button class="btn" type="button" id="apEdit">Edit athlete</button><button class="btn primary" type="button" id="apAdd">Add photos or video</button></div>
      </div>
    </div>
  </section>
  <section class="sec">
    <div class="sec-head"><span class="eyebrow">Bio</span><h2>About</h2></div>
    <div class="ap-bio" id="apBio"></div>
  </section>
  <section class="sec ap-record" id="apRecord" hidden>
    <div class="sec-head"><span class="eyebrow">Sources</span><h2>About this record</h2></div>
    <p class="muted" id="apVerify" style="margin:0"></p>
    <ul class="ap-srcs" id="apSrcs"></ul>
    <p class="muted" id="apNotes" style="margin:0;font-size:13.5px"></p>
  </section>
  <section class="sec">
    <div class="sec-head"><span class="eyebrow" id="apPhotoCount"></span><h2>Photos &amp; video</h2></div>
    <div class="ap-gallery" id="apGallery"></div>
  </section>
  <section class="sec">
    <div class="sec-head"><span class="eyebrow">Year by year</span><h2>Team photos</h2><p id="apTeamsNote"></p></div>
    <div class="ap-teams" id="apTeams"></div>
  </section>
</main>

<div class="ap-box" id="apBox" hidden role="dialog" aria-modal="true" aria-label="Photo viewer">
  <div class="ap-box-bar"><span id="apBoxN"></span><button type="button" id="apBoxClose">Close</button></div>
  <div class="ap-stage" id="apStage"></div>
  <div class="ap-box-nav"><button type="button" id="apBoxPrev" aria-label="Previous photo">‹</button><span id="apBoxCap"></span><button type="button" id="apBoxNext" aria-label="Next photo">›</button></div>
</div>

<div class="drawer" id="apDrawer" hidden>
  <form class="panel" id="apForm" aria-labelledby="apTitle" novalidate>
    <div class="panel-head"><h2 id="apTitle">Add photos or video</h2><button class="btn small ghost" type="button" id="apClose">Close</button></div>
    <p class="muted" style="margin:0"><b id="apWho"></b>. <span id="apNote"></span></p>
    <label for="apFiles">Photos and videos (up to 12 at a time; videos up to 50 MB)<input id="apFiles" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" multiple></label>
    <label for="apLink">Or a video link<input id="apLink" type="url" maxlength="500" placeholder="https://www.youtube.com/watch?v=… (YouTube, Vimeo or Hudl)"></label>
    <label for="apCap">Caption<input id="apCap" maxlength="200" placeholder="Signing day, 2021"></label>
    <label for="apCredit">Photo credit<input id="apCredit" maxlength="80" placeholder="Photographer or source"></label>
    <label style="display:flex;gap:10px;align-items:flex-start;font-weight:400"><input id="apOk" type="checkbox" style="width:auto;margin-top:3px"><span>I took these photos or videos or have permission to share them, and it's fine for the people in them to appear on this site.</span></label>
    <p class="form-msg" id="apMsg" aria-live="polite"></p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" type="submit" id="apSave">Upload</button><button class="btn ghost" type="button" id="apCancel">Cancel</button></div>
  </form>
</div>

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
athlete = open(teams_js.replace("teams.js", "athlete.js"), encoding="utf-8").read()
logos = open(teams_js.replace("teams.js", "logos.js"), encoding="utf-8").read()
ads = open(teams_js.replace("teams.js", "ads.js"), encoding="utf-8").read()
events = open(teams_js.replace("teams.js", "events.js"), encoding="utf-8").read()
forum = open(teams_js.replace("teams.js", "forum.js"), encoding="utf-8").read()
sportsmenu = open(teams_js.replace("teams.js", "sportsmenu.js"), encoding="utf-8").read()
register = open(teams_js.replace("teams.js", "register.js"), encoding="utf-8").read()
picker = open(teams_js.replace("teams.js", "picker.js"), encoding="utf-8").read()
rank = open(teams_js.replace("teams.js", "rank.js"), encoding="utf-8").read()
phototag = open(teams_js.replace("teams.js", "phototag.js"), encoding="utf-8").read()
spotlight = open(teams_js.replace("teams.js", "spotlight.js"), encoding="utf-8").read()
pages_js = open(teams_js.replace("teams.js", "pages.js"), encoding="utf-8").read()
schedule_js = open(teams_js.replace("teams.js", "schedule.js"), encoding="utf-8").read()
storytags_js = open(teams_js.replace("teams.js", "storytags.js"), encoding="utf-8").read()
nutrition_js = open(teams_js.replace("teams.js", "nutrition.js"), encoding="utf-8").read()
access_js = open(teams_js.replace("teams.js", "access.js"), encoding="utf-8").read()
last = s.rindex("</script>") + len("</script>")
s = s[:last] + "\n\n<script>\n" + logos + "</script>\n\n<script>\n" + teams + "</script>\n\n<script>\n" + athlete + "</script>\n\n<script>\n" + ads + "</script>\n\n<script>\n" + events + "</script>\n\n<script>\n" + forum + "</script>\n\n<script>\n" + sportsmenu + "</script>\n\n<script>\n" + register + "</script>\n\n<script>\n" + picker + "</script>\n\n<script>\n" + rank + "</script>\n\n<script>\n" + phototag + "</script>\n\n<script>\n" + spotlight + "</script>\n\n<script>\n" + pages_js + "</script>\n\n<script>\n" + schedule_js + "</script>\n\n<script>\n" + storytags_js + "</script>\n\n<script>\n" + nutrition_js + "</script>\n\n<script>\n" + access_js + "</script>\n" + s[last:]

# ---------- aligned program cells (high school, college, pro) ----------
def swap_final(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)
swap_final(r'''  function collegeCell(a){
    var wrap=el("div","college");
    if(!a.college){var none=el("div");none.appendChild(el("b",null,a.path==="Pro"?"Professional":a.path==="Coaching"?"Coaching":"—"));none.appendChild(el("small",null,a.proTeam||a.collegeLevel||""));var pb0=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;if(pb0){pb0.classList.add("lead");wrap.appendChild(pb0)}wrap.appendChild(none);return wrap}
    var logo=el("span","clogo",initials(a.college));logo.style.setProperty("--cc",colorFor(a.college));logo.setAttribute("aria-hidden","true");if(window.ALLogos)ALLogos.apply(logo,"college",a.college);
    var t=el("div");t.style.minWidth="0";t.appendChild(el("b",null,a.college));t.appendChild(el("small",null,[a.collegeLevel,a.path&&a.path!=="College"?a.path:""].filter(Boolean).join(" · ")));
    wrap.appendChild(logo);wrap.appendChild(t);if(a.proTeam&&window.ALLogos){var pb=ALLogos.proBadge(a.proTeam);if(pb)wrap.appendChild(pb)}return wrap;
  }
''', r'''  /* program cells share one layout so logos line up in columns: [logo 38px][name][pro logo 30px] */
  function slotBox(cls,text,color){var s=el("span",cls,text);s.setAttribute("aria-hidden","true");if(color)s.style.setProperty("--cc",color);return s}
  function hsCell(a){
    var wrap=el("div","prog-cell hs-cell");
    var crest=a.school?slotBox("clogo",initials(a.school),colorFor(a.school)):slotBox("clogo empty","\u2014");
    if(a.school&&window.ALLogos)ALLogos.apply(crest,"school",a.school);
    var t=el("div","pc-t");t.appendChild(el("b",null,a.school||"\u2014"));t.appendChild(el("small",null,a.city?a.city+", AZ":""));
    wrap.appendChild(crest);wrap.appendChild(t);return wrap;
  }
  function collegeCell(a){
    var wrap=el("div","college prog-cell");
    var logo,t=el("div","pc-t");
    if(a.college){
      logo=slotBox("clogo",initials(a.college),colorFor(a.college));if(window.ALLogos)ALLogos.apply(logo,"college",a.college);
      t.appendChild(el("b",null,a.college));t.appendChild(el("small",null,[a.collegeLevel,a.path&&a.path!=="College"?a.path:""].filter(Boolean).join(" \u00b7 ")));
    }else{
      logo=slotBox("clogo empty","\u2014");
      t.appendChild(el("b",null,a.path==="Pro"?"Professional":a.path==="Coaching"?"Coaching":"\u2014"));t.appendChild(el("small",null,a.proTeam||a.collegeLevel||""));
    }
    var pro=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;
    if(!pro){pro=el("span","plogo empty");pro.setAttribute("aria-hidden","true")}
    wrap.appendChild(logo);wrap.appendChild(t);wrap.appendChild(pro);return wrap;
  }
''')
swap_final(r'''      var w=el("div","aw-who");w.appendChild(athLink(r.a));w.appendChild(el("small",null,[r.a.sport,r.a.school,r.a.city?r.a.city+", AZ":""].filter(Boolean).join(" \u00b7 ")));li.appendChild(w);
      li.appendChild(collegeCell(r.a));ul.appendChild(li);''', r'''      var w=el("div","aw-who");w.appendChild(athLink(r.a));w.appendChild(el("small",null,r.a.sport||""));li.appendChild(w);
      li.appendChild(hsCell(r.a));li.appendChild(collegeCell(r.a));ul.appendChild(li);''')
swap_final(r'''      var c2=el("td");c2.appendChild(el("div",null,a.school||"—"));c2.appendChild(el("small","muted",(a.city?a.city+", AZ":"")));''', r'''      var c2=el("td");c2.appendChild(hsCell(a));''')

# ---------- home: mission card at the top of the right column ----------
swap_final(r'''    <div class="rail-r">
      <section class="card" aria-label="Top headlines">
        <div class="card-h"><span>Top headlines</span><a href="#news">All stories</a></div>
        <ul class="heads" id="topHeads"></ul>
      </section>
      <aside class="ad-slot ad-mr" data-ad-slot="rectangle" aria-label="Advertisement" hidden></aside>
      <section class="card mission">
        <h1>Every Arizona athlete. <em>Every honor.</em></h1>
        <p>One statewide record of high school athletes: where they played, the All-State, All-League and Honorable Mention honors they earned, and where they went next.</p>
        <a class="btn primary" href="#athletes" style="justify-self:start">Open the alumni database</a>
      </section>
    </div>''', r'''    <div class="rail-r">
      <section class="card mission">
        <h1>Every Arizona athlete. <em>Every honor.</em></h1>
        <p>One statewide record of high school athletes: where they played, the All-State, All-League and Honorable Mention honors they earned, and where they went next.</p>
        <a class="btn primary" href="#athletes" style="justify-self:start">Open the alumni database</a>
      </section>
      <section class="card" aria-label="Top headlines">
        <div class="card-h"><span>Top headlines</span><a href="#news">All stories</a></div>
        <ul class="heads" id="topHeads"></ul>
      </section>
      <aside class="ad-slot ad-mr" data-ad-slot="rectangle" aria-label="Advertisement" hidden></aside>
    </div>''')

# ---------- slideshow: arrows on the left and right of the photo ----------
swap_final(r'''      <div class="slides" id="newsSlides" tabindex="0" aria-live="polite"></div>
      <div class="sctrl">
        <div class="dots" id="newsDots" role="group" aria-label="Choose a story"></div>
        <div class="arrows"><button class="btn" type="button" id="newsPrev" aria-label="Previous story">‹</button><button class="btn" type="button" id="newsNext" aria-label="Next story">›</button></div>
      </div>''', r'''      <div class="slides-wrap">
        <div class="slides" id="newsSlides" tabindex="0" aria-live="polite"></div>
        <div class="pic-nav">
          <button class="pic-arrow prev" type="button" id="newsPrev" aria-label="Previous story"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button class="pic-arrow next" type="button" id="newsNext" aria-label="Next story"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </div>
      <div class="sctrl">
        <div class="dots" id="newsDots" role="group" aria-label="Choose a story"></div>
      </div>''')

s = s.replace('</body>', '', 0)
if '<!-- pic-nav -->' not in s:
    s = s.rstrip() + '\n<!-- pic-nav -->\n'+'<script>\n/* keep the slideshow arrows centered on the story photo, whatever the layout */\n(function(){\n  var wrap=document.querySelector(".slides-wrap"),nav=wrap&&wrap.querySelector(".pic-nav"),box=document.getElementById("newsSlides");\n  if(!wrap||!nav||!box)return;\n  function place(){\n    var pic=box.querySelector(".slide-pic");if(!pic)return;\n    var w=wrap.getBoundingClientRect(),p=pic.getBoundingClientRect();\n    nav.style.top=Math.round(p.top-w.top)+"px";nav.style.height=Math.round(p.height)+"px";nav.style.aspectRatio="auto";\n  }\n  place();\n  if(window.ResizeObserver)new ResizeObserver(place).observe(box);else window.addEventListener("resize",place);\n  new MutationObserver(function(){requestAnimationFrame(place)}).observe(box,{childList:true});\n})();\n</script>\n'
# ---------- "College Athletes" replaces "Playing in college" / "In college" ----------
for a, b in [('<span>Playing in college</span>', '<span>College Athletes</span>'),
             ('<p>Alumni playing in college, grouped by level.</p>', '<p>College athletes, grouped by level.</p>'),
             ('every alumnus playing in college', 'every college athlete')]:
    assert a in s, a
    s = s.replace(a, b)

# ---------- Rivalry Talk forum on the Rivalry Games page ----------
swap_final(r'''      <div class="roster away"><h3>Roadrunners alumni</h3><ul id="rosterAway"></ul></div>
    </div>
  </section>
</main>''', r'''      <div class="roster away"><h3>Roadrunners alumni</h3><ul id="rosterAway"></ul></div>
    </div>
  </section>

  <section class="sec rtalk" id="rtalk" aria-labelledby="rtH">
    <div class="db-top">
      <div class="sec-head"><span class="eyebrow">Forum</span><h2 id="rtH">Rivalry Talk</h2><p>Players and fans from both schools talk about the rivalry: predictions, memories, game-day plans.</p></div>
      <button class="btn primary" type="button" id="rtNew" hidden>+ Start a topic</button>
    </div>
    <div class="rt-rules" role="note">
      <b>Keep it clean.</b>
      <span>All language must be safe for work. Profanity, sexual or NSFW content, slurs, threats and harassment aren't allowed. Posts with that language are blocked automatically, anyone can report a post, and <strong>violators will be banned</strong>.</span>
    </div>
    <div class="rt-gate" id="rtGate"></div>
    <div id="rtBody">
      <form class="rt-newform card" id="rtNewForm" hidden novalidate>
        <label>Topic title<input id="rtTitle" maxlength="120" placeholder="e.g. Who wins the Copper Cup this year?"></label>
        <label>First post<textarea id="rtFirst" rows="4" maxlength="2000" placeholder="Keep it clean and keep it about the game."></textarea></label>
        <div class="acts"><button class="btn primary small" type="submit" id="rtNewGo">Post topic</button><button class="btn ghost small" type="button" id="rtNewCancel">Cancel</button></div>
        <p class="rt-msg" id="rtNewMsg"></p>
      </form>
      <div id="rtList"><ul class="rt-topics card" id="rtTopics"></ul></div>
      <div id="rtThread" class="card rt-thread" hidden>
        <div class="rt-th"><button class="rt-link" type="button" id="rtBack">← All topics</button><div class="acts" id="rtTTools"></div></div>
        <h3 id="rtTTitle"></h3>
        <div id="rtPosts"></div>
        <form class="rt-replyf" id="rtReply" novalidate hidden></form>
      </div>
    </div>
  </section>
</main>''')

# ---------- one Sports dropdown in the main menu (replaces the sports row) ----------
swap_final(r'''      <li><a href="#sports" data-nav="sports">Sports</a></li>''', r'''      <li class="has-menu"><a href="#sports" data-nav="sports">Sports</a><button class="nav-caret" type="button" id="sportsMenuBtn" aria-expanded="false" aria-controls="sportsMenu" aria-label="Show all sports"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></li>''')
swap_final(r'''  <div class="subbar"><div class="wrap" role="group" aria-label="Browse athletes by sport"><span>Sports</span><button type="button" data-sport="Basketball">Basketball</button><button type="button" data-sport="Football">Football</button><button type="button" data-sport="Baseball">Baseball</button><button type="button" data-sport="Softball">Softball</button><button type="button" data-sport="Soccer">Soccer</button><button type="button" data-sport="Volleyball">Volleyball</button><button type="button" data-sport="Track &amp; Field">Track &amp; Field</button><button type="button" data-sport="Wrestling">Wrestling</button><button type="button" data-sport="Swimming &amp; Diving">Swimming &amp; Diving</button><button type="button" data-sport="Golf">Golf</button></div></div>
''', r'''  <div class="sports-menu" id="sportsMenu" role="menu" aria-label="Sports" hidden>
    <a class="sm-all" href="#sports" role="menuitem">All sports →</a>
    <ul><li><a href="#athletes/basketball" role="menuitem">Basketball</a></li><li><a href="#athletes/football" role="menuitem">Football</a></li><li><a href="#athletes/baseball" role="menuitem">Baseball</a></li><li><a href="#athletes/softball" role="menuitem">Softball</a></li><li><a href="#athletes/soccer" role="menuitem">Soccer</a></li><li><a href="#athletes/volleyball" role="menuitem">Volleyball</a></li><li><a href="#athletes/track-field" role="menuitem">Track &amp; Field</a></li><li><a href="#athletes/cross-country" role="menuitem">Cross Country</a></li><li><a href="#athletes/wrestling" role="menuitem">Wrestling</a></li><li><a href="#athletes/swimming-diving" role="menuitem">Swimming &amp; Diving</a></li><li><a href="#athletes/tennis" role="menuitem">Tennis</a></li><li><a href="#athletes/golf" role="menuitem">Golf</a></li><li><a href="#athletes/beach-volleyball" role="menuitem">Beach Volleyball</a></li><li><a href="#athletes/lacrosse" role="menuitem">Lacrosse</a></li><li><a href="#athletes/gymnastics" role="menuitem">Gymnastics</a></li><li><a href="#athletes/field-hockey" role="menuitem">Field Hockey</a></li><li><a href="#athletes/ice-hockey" role="menuitem">Ice Hockey</a></li><li><a href="#athletes/cycling" role="menuitem">Cycling</a></li><li><a href="#athletes/archery" role="menuitem">Archery</a></li><li><a href="#athletes/judo" role="menuitem">Judo</a></li><li><a href="#athletes/boxing" role="menuitem">Boxing</a></li><li><a href="#athletes/mixed-martial-arts" role="menuitem">Mixed Martial Arts</a></li><li><a href="#athletes/badminton" role="menuitem">Badminton</a></li></ul>
  </div>
''')
# ---------- home: upcoming events at the top of the left column, quick links below ----------
swap_final(r'''    <div class="rail-l">
    <aside class="card" aria-label="Quick links">
      <div class="card-h">Quick links</div>
      <ul class="quick">
        <li><a href="#athletes"><i></i>Alumni database</a></li>
        <li><a href="#news"><i class="c"></i>All stories</a></li>
        <li><a href="#school"><i class="b"></i>School page</a></li>
        <li><a href="#rivalry"><i class="g"></i>Rivalry games</a></li>
        <li><a href="#awards"><i class="c"></i>Awards</a></li>
        <li><a href="#college"><i class="b"></i>College bound</a></li>
      </ul>
    </aside>
    <section class="card events" aria-labelledby="evH">
      <div class="card-h"><span id="evH">Upcoming events</span></div>
      <ul class="ev-list" id="evList"></ul>
      <p class="ev-ex" id="evEx" hidden><span class="example-flag">Example games</span></p>
      <a class="btn primary ev-cta" href="#rivalry">Get rivalry game tickets</a>
    </section>
''', r'''    <div class="rail-l">
    <section class="card events" aria-labelledby="evH">
      <div class="card-h"><span id="evH">Upcoming events</span></div>
      <ul class="ev-list" id="evList"></ul>
      <p class="ev-ex" id="evEx" hidden><span class="example-flag">Example games</span></p>
      <a class="btn primary ev-cta" href="#rivalry">Get rivalry game tickets</a>
    </section>
    <aside class="card" aria-label="Quick links">
      <div class="card-h">Quick links</div>
      <ul class="quick">
        <li><a href="#athletes"><i></i>Alumni database</a></li>
        <li><a href="#news"><i class="c"></i>All stories</a></li>
        <li><a href="#school"><i class="b"></i>School page</a></li>
        <li><a href="#rivalry"><i class="g"></i>Rivalry games</a></li>
        <li><a href="#awards"><i class="c"></i>Awards</a></li>
        <li><a href="#college"><i class="b"></i>College bound</a></li>
      </ul>
    </aside>
''')

# ---------- Register page and header button ----------
swap_final(r'''<!-- Story reader -->''', r'''<!-- REGISTER -->
<main class="wrap view" id="v-register" hidden>
  <section class="sec reg">
    <div class="sec-head"><span class="eyebrow">Join the league</span><h2>Register</h2><p>Coaches, players and school administrators: tell us about your program and help bring your alumni together.</p></div>
    <div class="rg-gate" id="regGate"></div>
    <form class="rg-form card" id="regForm" novalidate hidden>
      <div class="rg-two">
        <fieldset class="rg-q"><legend>1. I am a</legend><div class="rg-opts"><label class="rg-opt"><input type="radio" name="rgRole" value="Coach"> Coach</label><label class="rg-opt"><input type="radio" name="rgRole" value="Player"> Player</label><label class="rg-opt"><input type="radio" name="rgRole" value="School Administrator"> School Administrator</label></div></fieldset>
        <fieldset class="rg-q"><legend>2. Title</legend><div class="rg-opts"><label class="rg-opt"><input type="radio" name="rgTitle" value="Head Coach"> Head Coach</label><label class="rg-opt"><input type="radio" name="rgTitle" value="Assistant Coach"> Assistant Coach</label><label class="rg-opt"><input type="radio" name="rgTitle" value="Alum"> Alum</label><label class="rg-opt"><input type="radio" name="rgTitle" value="Other"> Other</label></div></fieldset>
      </div>
      <label id="rgOtherWrap" hidden>Your title<input id="rgOther" maxlength="80"></label>
      <div class="rg-two">
        <label>Full name<input id="rgName" maxlength="120" autocomplete="name" required></label>
        <label>3. Email<input id="rgEmail" type="email" readonly aria-describedby="rgEmailHint"><small id="rgEmailHint">From your account.</small></label>
      </div>
      <div class="rg-two">
        <label>4. High school you graduated from<input id="rgSchool" list="regSchools" maxlength="160" autocomplete="off" required></label>
        <label>Graduation year<input id="rgYear" inputmode="numeric" maxlength="4" placeholder="e.g. 2009"></label>
      </div>
      <datalist id="regSchools"></datalist>
      <div class="rg-two">
        <label>5. College<input id="rgCollege" maxlength="160" placeholder="Leave blank if none"></label>
        <label>6. Professional team(s)<input id="rgPro" maxlength="300" placeholder="e.g. Arizona Cardinals, Phoenix Mercury"></label>
      </div>
      <label>7. Awards &amp; honors<textarea id="rgHonors" rows="3" maxlength="2000" placeholder="e.g. All-State 2008, All-Region 2007, team captain"></textarea></label>
      <div class="rg-three">
        <fieldset class="rg-q"><legend>8. Would you play in an alumni game?</legend><div class="rg-opts"><label class="rg-opt"><input type="radio" name="rgPlay" value="Yes"> Yes</label><label class="rg-opt"><input type="radio" name="rgPlay" value="Maybe"> Maybe</label><label class="rg-opt"><input type="radio" name="rgPlay" value="No"> No</label></div></fieldset>
        <fieldset class="rg-q"><legend>9. Would you coach in an alumni game?</legend><div class="rg-opts"><label class="rg-opt"><input type="radio" name="rgCoach" value="Yes"> Yes</label><label class="rg-opt"><input type="radio" name="rgCoach" value="Maybe"> Maybe</label><label class="rg-opt"><input type="radio" name="rgCoach" value="No"> No</label></div></fieldset>
        <fieldset class="rg-q"><legend>10. Would you share fundraising information for your alma mater?</legend><div class="rg-opts"><label class="rg-opt"><input type="radio" name="rgFund" value="Yes"> Yes</label><label class="rg-opt"><input type="radio" name="rgFund" value="Maybe"> Maybe</label><label class="rg-opt"><input type="radio" name="rgFund" value="No"> No</label></div></fieldset>
      </div>
      <fieldset class="rg-q rg-invq"><legend>11. Invite alumni players (1–10)</legend>
        <p class="rg-hint">List former players and their emails, and we'll send each one an invitation to the Alumni League. Only add people who'd expect to hear from you.</p>
        <div id="regInvites"></div>
        <button class="btn small" type="button" id="regAddInv">+ Add another player</button>
      </fieldset>
      <label class="rg-agree"><input type="checkbox" id="rgContact"> The Alumni League can email me about alumni games, events and fundraising for my school.</label>
      <div class="acts"><button class="btn primary" type="submit" id="regGo">Register</button></div>
      <p class="rg-msg" id="regMsg" role="status"></p>
    </form>
  </section>
</main>

<!-- Story reader -->''')
swap_final(r'''  var VIEWS=["home","news","sports","awards","college","athletes","school","rivalry","athlete"];''', r'''  var VIEWS=["home","news","sports","awards","college","athletes","school","rivalry","athlete","register"];''')
swap_final(r'''    <button class="authbtn" type="button" id="authBtn" hidden>Sign in</button>''', r'''    <a class="regbtn" href="#register" data-nav="register">Register</a>
    <button class="authbtn" type="button" id="authBtn" hidden>Sign in</button>''')

# ---------- stories: no Top stories bar; '+ Story' sits before each story's category ----------
swap_final(r'''      <div class="card-h"><span>Top stories</span><button class="btn small primary" type="button" id="newsWrite" hidden>+ Write a story</button></div>
''', r'''''')
swap_final(r'''      <button class="btn primary" type="button" id="newsWrite2" hidden>+ Write a story</button>''', r'''      <button class="btn primary" type="button" id="newsWrite2" hidden aria-label="Write a new story">+ Story</button>''')
swap_final(r'''  ["newsWrite","newsWrite2"].forEach(function(id){$(id).onclick=function(){openEditor(null)}});''', r'''  ["newsWrite2"].forEach(function(id){$(id).onclick=function(){openEditor(null)}});''')
swap_final(r'''$("newsWrite").hidden=!canEdit;$("newsWrite2").hidden=!canEdit;''', r'''$("newsWrite2").hidden=!canEdit;''')
swap_final(r'''var m=el("div","smeta");meta(s,m);b.appendChild(m);''', r'''var m=el("div","smeta");meta(s,m);if(canEdit){var ab=el("button","btn small primary story-add","+ Story");ab.type="button";ab.setAttribute("aria-label","Write a new story");ab.onclick=function(){openEditor(null)};m.insertBefore(ab,m.firstChild)}b.appendChild(m);''')

# ---------- quick-pick programs in the athlete form ----------
swap_final(r'''      <label for="aLevel">College level<select id="aLevel"></select></label>
    </div>''', r'''      <label for="aLevel">College level<select id="aLevel"></select></label>
    </div>
    <div class="row2">
      <label for="aPro">Pro team(s)<input id="aPro" maxlength="120" placeholder="e.g. Arizona Cardinals; Phoenix Suns"></label>
      <span></span>
    </div>''')
swap_final(r'''$("aCity").value=a?a.city||"":"";''', r'''$("aCity").value=a?a.city||"":"";$("aPro").value=a?a.proTeam||"":"";if(window.ALPick&&ALPick.refresh)setTimeout(ALPick.refresh,0);''')
swap_final(r'''collegeLevel:$("aLevel").value,bio:''', r'''collegeLevel:$("aLevel").value,proTeam:$("aPro").value.replace(/[;,\s]+$/,"").trim(),bio:''')

# ---------- All-Time Top 25 voting page ----------
swap_final(r'''<!-- REGISTER -->''', r'''<!-- ALL-TIME TOP 25 -->
<main class="wrap view" id="v-vote" hidden>
  <section class="sec rk">
    <div class="sec-head"><span class="eyebrow">All-Time Top 25</span><h2 id="rkTitle">Top 25</h2><p>Who are the greatest Arizona high school athletes ever? Build your own Top 25 for a sport and position, say why each pick belongs, and see how the community ranks them. A #1 vote earns 25 points, #25 earns 1.</p></div>
    <div class="empty-note" id="rkEx" hidden><span class="example-flag">Example athletes</span><span>Voting uses the athletes on record. These are examples until real alumni are added.</span></div>
    <div class="rk-pickrow">
      <label for="rkSport">Sport<select id="rkSport"></select></label>
      <div class="aw-tabs" id="rkCats" role="group" aria-label="Position group"></div>
    </div>
    <div class="rk-leave" id="rkLeave" hidden role="alert">You have unsaved changes to your ballot. <button class="rt-link danger" type="button" id="rkLeaveYes">Leave without saving</button> <button class="rt-link" type="button" id="rkLeaveNo">Keep editing</button></div>
    <div class="rk-grid">
      <section class="card rk-comm" aria-labelledby="rkCommH">
        <div class="card-h"><span id="rkCommH">Community Top 25</span><small id="rkVoters"></small></div>
        <ol class="rk-list" id="rkList"></ol>
      </section>
      <section class="card rk-mine" aria-labelledby="rkMineH">
        <div class="card-h"><span id="rkMineH">Your Top 25</span><small id="rkCount"></small></div>
        <div class="rk-gate" id="rkGate"></div>
        <div id="rkBallot" hidden>
          <p class="rk-who-line" id="rkWho"></p>
          <ol class="rk-mine-list" id="rkMine"></ol>
          <div class="rk-add" id="rkAddWrap">
            <label for="rkFind">Add an athlete<input id="rkFind" type="search" autocomplete="off" placeholder="Search by name, school or college"></label>
            <small class="muted" id="rkPool"></small>
            <ul class="rk-hits" id="rkHits" hidden></ul>
          </div>
          <div class="acts">
            <button class="btn primary" type="button" id="rkSave">Submit my Top 25</button>
            <button class="btn ghost" type="button" id="rkDel" hidden>Remove my ballot</button>
            <span id="rkDelC" hidden>Remove your ballot for this list? <button class="rt-link danger" type="button" id="rkDelYes">Remove</button> <button class="rt-link" type="button" id="rkDelNo">Keep it</button></span>
          </div>
          <p class="rk-msg" id="rkMsg" role="status"></p>
          <p class="rk-rules">Keep reasons clean: profanity, sexual or NSFW content and slurs are blocked, and violators are banned.</p>
        </div>
      </section>
    </div>
  </section>
</main>

<!-- REGISTER -->''')
swap_final(r'''"rivalry","athlete","register"];''', r'''"rivalry","athlete","register","vote"];''')
swap_final(r'''      <li><a href="#awards" data-nav="awards">Awards</a></li>''', r'''      <li><a href="#awards" data-nav="awards">Awards</a></li>
      <li><a href="#vote" data-nav="vote">Top 25</a></li>''')

# ---------- Alumni Database: more filters, honor types, gender ----------
swap_final(r'''      <label for="fAward">Honor<select id="fAward"><option value="">Any honor</option><option>All-State</option><option>All-League</option><option>Honorable Mention</option></select></label>
      <label for="fLevel">College level<select id="fLevel"><option value="">Any level</option></select></label>
      <label for="fYear">Class of<select id="fYear"><option value="">Any year</option></select></label>
    </div>''', r'''      <label for="fGender">Male/Female<select id="fGender"><option value="">Male &amp; female</option><option>Male</option><option>Female</option></select></label>
      <label for="fYear">Graduation year<select id="fYear"><option value="">Any year</option></select></label>
      <label for="fCollege">College attended<select id="fCollege"><option value="">Any college</option><option value="*">Any college (played in college)</option></select></label>
      <label for="fPro">Professional team<select id="fPro"><option value="">Any pro team</option><option value="*">Any pro team (all pros)</option></select></label>
      <label for="fAward">Honors &amp; awards<select id="fAward"><option value="">Any honor</option>
        <optgroup label="Honors"><option value="t:Player of the Year">Player of the Year</option><option value="t:All-State">All-State</option><option value="t:All-Conference">All-Conference</option><option value="t:All-League">All-League</option><option value="t:All-Region">All-Region</option><option value="team:First Team">First-Team</option><option value="team:Second Team">Second-Team</option><option value="t:Honorable Mention">Honorable Mention</option></optgroup>
        <optgroup label="More accolades"><option value="t:All-American">All-American</option><option value="gatorade">Gatorade Player of the Year</option><option value="t:State Champion">State Champion</option><option value="t:All-City">All-City</option><option value="t:Hall of Fame">Hall of Fame</option><option value="drafted">Drafted by a pro team</option><option value="intl">Olympic / international</option><option value="any">Any honor on record</option></optgroup>
      </select></label>
      <label for="fLevel">College level<select id="fLevel"><option value="">Any level</option></select></label>
      <label for="fSort">Sort by<select id="fSort"><option value="new">Newest class first</option><option value="old">Oldest class first</option><option value="name">Name A–Z</option><option value="honors">Most honors</option></select></label>
      <button class="btn small ghost f-clear" type="button" id="fClear">Clear filters</button>
    </div>''')
swap_final(r'''      <div class="legend"><span class="badge state">All-State</span><span class="badge league">All-League</span><span class="badge hm">Honorable Mention</span></div>''', r'''      <div class="legend"><span class="badge star">Player of the Year</span><span class="badge state">All-State</span><span class="badge league">All-League</span><span class="badge hm">Honorable Mention</span></div>''')
swap_final(r'''  (function(){var s=$("fYear");for(var y=2030;y>=1980;y--){var o=document.createElement("option");o.value=y;o.textContent=y;s.appendChild(o)}})();
  ["fQ","fSport","fAward","fLevel","fYear"].forEach(function(id){$(id).addEventListener("input",renderTable)});''', r'''  ["fQ","fSport","fAward","fLevel","fYear","fGender","fCollege","fPro","fSort"].forEach(function(id){$(id).addEventListener("input",renderTable)});
  $("fClear").onclick=function(){["fQ","fSport","fAward","fLevel","fYear","fGender","fCollege","fPro"].forEach(function(id){$(id).value=""});$("fSort").value="new";renderTable()};
  var filterKey="";
  function proTokens(t){return String(t||"").split(/[;,]/).map(function(x){return x.trim()}).filter(Boolean)}
  function proLabel(t){var p=window.ALPick&&ALPick.find?ALPick.find("pro",t):null;return p&&p.label?p.label:t}
  function fillFilters(){
    var L=real.length?real:athletes(),k=L.length+":"+(window.ALPick&&ALPick.find&&ALPick.find("pro","NFL")?1:0);if(k===filterKey)return;filterKey=k;
    function refill(id,first,items){var s=$(id),v=s.value;while(s.options.length>first)s.remove(first);items.forEach(function(it){var o=document.createElement("option");o.value=it[0];o.textContent=it[1];s.appendChild(o)});s.value=v;if(s.value!==v)s.value=""}
    var ys={};L.forEach(function(a){if(a.gradYear)ys[a.gradYear]=(ys[a.gradYear]||0)+1});
    var years=Object.keys(ys).map(Number).sort(function(a,b){return b-a}),dec={};years.forEach(function(y){dec[Math.floor(y/10)*10]=1});
    refill("fYear",1,Object.keys(dec).map(Number).sort(function(a,b){return b-a}).map(function(d){return ["d"+d,d+"s"]}).concat(years.map(function(y){return [String(y),y+" ("+ys[y]+")"]})));
    var cs={};L.forEach(function(a){if(a.college)cs[a.college]=(cs[a.college]||0)+1});
    refill("fCollege",2,Object.keys(cs).sort(function(a,b){return a.localeCompare(b)}).map(function(c){return [c,c+" ("+cs[c]+")"]}));
    var ps={};L.forEach(function(a){proTokens(a.proTeam).forEach(function(t){var lb=proLabel(t);ps[lb]=(ps[lb]||0)+1})});
    refill("fPro",2,Object.keys(ps).sort(function(a,b){return a.localeCompare(b)}).map(function(c){return [c,c+" ("+ps[c]+")"]}));
  }
  function honorMatch(a,v){
    var W=a.awards||[];
    if(v==="any")return W.length>0||!!a.hsAccolades;
    if(v==="drafted")return !!a.draft&&!/undrafted|\bUDFA\b/i.test(a.draft);
    if(v==="intl")return !!a.international;
    if(v==="gatorade")return W.some(function(w){return w.type==="Player of the Year"&&/gatorade/i.test(w.note||"")})||/gatorade/i.test(a.hsAccolades||"");
    if(v.indexOf("team:")===0){var t=v.slice(5);return W.some(function(w){return w.team===t})}
    var ty=v.slice(2);return W.some(function(w){return w.type===ty})||(ty==="All-League"&&W.some(function(w){return w.type==="All-League"}));
  }''')
swap_final(r'''    if($("fYear").value&&String(a.gradYear)!==$("fYear").value)return false;
    var aw=$("fAward").value;if(aw&&!(a.awards||[]).some(function(w){return w.type===aw}))return false;
    return true;''', r'''    var fy=$("fYear").value;if(fy){if(fy.charAt(0)==="d"){var d=+fy.slice(1);if(!(a.gradYear>=d&&a.gradYear<d+10))return false}else if(String(a.gradYear)!==fy)return false}
    var fg=$("fGender").value;if(fg&&a.gender!==fg)return false;
    var fc=$("fCollege").value;if(fc==="*"){if(!a.college||a.collegeLevel==="Not playing in college")return false}else if(fc&&a.college!==fc)return false;
    var fp=$("fPro").value;if(fp==="*"){if(!(a.proTeam||a.path==="Pro"||a.collegeLevel==="Professional"))return false}else if(fp&&!proTokens(a.proTeam).some(function(t){return t===fp||proLabel(t)===fp}))return false;
    var aw=$("fAward").value;if(aw&&!honorMatch(a,aw))return false;
    return true;''')
swap_final(r'''    var list=athletes().filter(matches).sort(function(x,y){return (y.gradYear||0)-(x.gradYear||0)||String(x.name).localeCompare(y.name)});''', r'''    fillFilters();
    var srt=$("fSort").value,hn=function(a){return (a.awards||[]).length};
    var list=athletes().filter(matches).sort(srt==="old"?function(x,y){return (x.gradYear||9999)-(y.gradYear||9999)||String(x.name).localeCompare(y.name)}:srt==="name"?function(x,y){return String(x.name).localeCompare(y.name)}:srt==="honors"?function(x,y){return hn(y)-hn(x)||(y.gradYear||0)-(x.gradYear||0)||String(x.name).localeCompare(y.name)}:function(x,y){return (y.gradYear||0)-(x.gradYear||0)||String(x.name).localeCompare(y.name)});''')
swap_final(r'''  var AWARD_ORDER={"All-State":0,"All-League":1,"Honorable Mention":2};''', r'''  var AWARD_TYPES=["Player of the Year", "All-American", "All-State", "All-Conference", "All-Region", "All-League", "All-City", "Honorable Mention", "State Champion", "Hall of Fame"];
  var AWARD_ORDER={};AWARD_TYPES.forEach(function(t,i){AWARD_ORDER[t]=i});
  function awardCls(t){return t==="Player of the Year"||t==="All-American"||t==="State Champion"||t==="Hall of Fame"?"star":t==="All-State"?"state":t==="Honorable Mention"?"hm":"league"}
  function awardLabel(w){var tm=w.team==="First Team"?"1st-team ":w.team==="Second Team"?"2nd-team ":w.team==="Third Team"?"3rd-team ":"";return tm+(w.type==="Player of the Year"&&/gatorade/i.test(w.note||"")?"Gatorade POY":w.type)}''')
swap_final(r'''      var cls=w.type==="All-State"?"state":w.type==="All-League"?"league":"hm";
      var s=el("span","badge "+cls,w.type);if(w.year){var y=el("span","yr","’"+String(w.year).slice(-2));s.appendChild(y);s.title=w.type+" "+w.year}''', r'''      var cls=awardCls(w.type);
      var s=el("span","badge "+cls,awardLabel(w));s.title=(w.note||awardLabel(w))+(w.year?" ("+w.year+")":"");if(w.year){var y=el("span","yr","’"+String(w.year).slice(-2));s.appendChild(y)}''')
swap_final(r'''    ["All-State","All-League","Honorable Mention"].forEach(function(t){
      var n=rows.filter(function(r){return r.w.type===t}).length;''', r'''    AWARD_TYPES.filter(function(t){return t==="All-State"||t==="All-League"||t==="Honorable Mention"||rows.some(function(r){return r.w.type===t})}).forEach(function(t){
      var n=rows.filter(function(r){return r.w.type===t}).length;''')
swap_final(r'''        <label for="awType">Honor<select id="awType"><option>All-State</option><option>All-League</option><option>Honorable Mention</option></select></label>''', r'''        <label for="awType">Honor<select id="awType"><option>Player of the Year</option><option>All-American</option><option>All-State</option><option>All-Conference</option><option>All-Region</option><option>All-League</option><option>All-City</option><option>Honorable Mention</option><option>State Champion</option><option>Hall of Fame</option></select></label>
        <label for="awTeam">Team<select id="awTeam"><option value="">—</option><option>First Team</option><option>Second Team</option><option>Third Team</option></select></label>''')
swap_final(r'''      var cls=w.type==="All-State"?"state":w.type==="All-League"?"league":"hm";
      var b=el("button","badge "+cls,w.type+" "+w.year+"  ×");''', r'''      var cls=awardCls(w.type);
      var b=el("button","badge "+cls,awardLabel(w)+(w.year?" "+w.year:"")+"  ×");''')
swap_final(r'''    if(!(y>=1950&&y<=2035)){msg("aMsg","Enter the year the honor was earned, like 2023.","err");return}
    draftAwards.push({type:$("awType").value,year:y});$("awYear").value="";msg("aMsg","");renderDraftAwards();''', r'''    if($("awYear").value&&!(y>=1950&&y<=2035)){msg("aMsg","Enter the year the honor was earned, like 2023, or leave it blank.","err");return}
    draftAwards.push({type:$("awType").value,year:y||null,team:$("awTeam").value||null});$("awYear").value="";$("awTeam").value="";msg("aMsg","");renderDraftAwards();''')
swap_final(r'''    draftAwards=a&&a.awards?a.awards.map(function(w){return {type:w.type,year:w.year}}):[];''', r'''    draftAwards=a&&a.awards?a.awards.map(function(w){return {type:w.type,year:w.year,team:w.team||null,note:w.note||null}}):[];$("aGender").value=a&&a.gender||"";''')
swap_final(r'''      <label for="aPath">Path after high school<select id="aPath"><option>College</option><option>Pro</option><option>Coaching</option><option>Other</option></select></label>''', r'''      <label for="aPath">Path after high school<select id="aPath"><option>College</option><option>Pro</option><option>Coaching</option><option>Other</option></select></label>
      <label for="aGender">Male/Female<select id="aGender"><option value="">Not set</option><option>Male</option><option>Female</option></select></label>''')
swap_final(r'''collegeLevel:$("aLevel").value,proTeam:''', r'''collegeLevel:$("aLevel").value,gender:$("aGender").value,proTeam:''')

# ---------- stories: edit a copy of an example, deep links to a story or its editor ----------
swap_final(r'''        <button class="btn small" type="button" id="rdEdit">Edit story</button>''', r'''        <button class="btn small primary" type="button" id="rdCopy" hidden>Edit a copy</button>
        <button class="btn small" type="button" id="rdEdit">Edit story</button>''')
swap_final(r'''    $("rdTools").hidden=!(canEdit&&!s.ex);delConfirm(false);$("rdMsg").textContent="";''', r'''    $("rdTools").hidden=!canEdit;delConfirm(false);$("rdMsg").textContent="";
    $("rdCopy").hidden=!s.ex;if(s.ex){$("rdEdit").hidden=true;$("rdDel").hidden=true;$("rdMsg").textContent="This is an example story. Edit a copy to post your own version; the examples disappear once your first real story is posted."}''')
swap_final(r'''  $("rdEdit").onclick=function(){var s=current;closeStory();openEditor(s)};''', r'''  $("rdEdit").onclick=function(){var s=current;closeStory();openEditor(s)};
  $("rdCopy").onclick=function(){var s=current;closeStory();openEditor(s,true)};
  function newsFromHash(){
    var m=/^#news\/([0-9a-fA-F-]{36})(\/edit)?$/.exec(location.hash);if(!m)return;
    var s=stories.filter(function(x){return String(x.id)===m[1]})[0];if(!s)return;
    history.replaceState(null,"","#news");if(m[2])openEditor(s);else openStory(s);
  }
  window.addEventListener("hashchange",function(){setTimeout(newsFromHash,0)});''')
swap_final(r'''  function openEditor(s){''', r'''  function openEditor(s,asCopy){''')
swap_final(r'''    editing=s||null;pendingBlob=null;dropPhoto=false;$("nPhoto").value="";
    $("nFormTitle").textContent=s?"Edit story":"Write a story";$("nSave").textContent=s?"Save changes":"Post story";''', r'''    editing=asCopy?null:(s||null);pendingBlob=null;dropPhoto=false;$("nPhoto").value="";
    $("nFormTitle").textContent=asCopy?"Write a story from this example":s?"Edit story":"Write a story";$("nSave").textContent=s&&!asCopy?"Save changes":"Post story";''')
swap_final(r'''    setPreview(s&&s.photoId?mediaSrc(s.photoId):null);''', r'''    setPreview(s&&s.photoId&&!asCopy?mediaSrc(s.photoId):null);if(asCopy){$("nAlt").value="";$("nDate").value=today()}''')
swap_final(r'''  function renderHeads(){''', r'''  function renderHeads(){setTimeout(newsFromHash,0);''')

# ---------- rivalry page: next 10 games above the matchup banner ----------
swap_final(r'''<main class="wrap view" id="v-rivalry" hidden>
  <section class="rival-hero">''', r'''<main class="wrap view" id="v-rivalry" hidden>
  <section class="rv-events" aria-labelledby="rvEvH">
    <div class="rv-head"><h2 id="rvEvH">Upcoming rivalry games</h2><span class="example-flag" id="rvEvEx" hidden>Example games</span></div>
    <ol class="rv-grid" id="rvEvents"></ol>
  </section>
  <section class="rival-hero">''')
head=head.replace('/* ad slots */', '''/* rivalry page: upcoming games grid */
.rv-events{margin:22px 0 18px}
.rv-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.rv-head h2{margin:0;font-family:var(--f-display);font-size:24px;text-transform:uppercase;letter-spacing:.02em}
.rv-grid{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
.rv-grid>li{display:flex;min-width:0}
.rv-ev{all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:grid;grid-template-columns:46px minmax(0,1fr);gap:10px;align-items:start;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--raised);min-width:0;transition:border-color .15s,transform .15s,box-shadow .15s}
.rv-ev:hover{border-color:var(--red);transform:translateY(-2px);box-shadow:0 6px 16px rgba(10,19,34,.12)}
.rv-ev:focus-visible{outline:2px solid var(--red);outline-offset:2px}
.rival-hero{padding-left:84px;padding-right:84px}
.rv-arrow{position:absolute;top:50%;transform:translateY(-50%);width:52px;height:52px;border-radius:50%;border:2px solid rgba(255,255,255,.85);background:rgba(10,19,34,.5);color:#FFFFFF;display:grid;place-items:center;cursor:pointer;padding:0;z-index:3;backdrop-filter:blur(4px);box-shadow:0 6px 18px rgba(0,0,0,.3);transition:background .15s,transform .15s}
.rv-arrow:hover{background:rgba(10,19,34,.8);transform:translateY(-50%) scale(1.06)}
.rv-arrow:focus-visible{outline:3px solid #FFFFFF;outline-offset:3px}
.rv-arrow[hidden]{display:none}
.rv-prev{left:16px}.rv-next{right:16px}
.rv-count{position:absolute;top:18px;right:22px;font-family:var(--f-mono);font-size:12px;letter-spacing:.12em;padding:5px 10px;border-radius:999px;background:rgba(10,19,34,.45)}
.rival-hero:focus{outline:none}
@media (max-width:720px){.rival-hero{padding-left:22px!important;padding-right:22px!important;padding-bottom:84px!important}.rv-arrow{top:auto;bottom:18px;transform:none;width:46px;height:46px}.rv-arrow:hover{transform:scale(1.06)}.rv-prev{left:22px}.rv-next{left:78px;right:auto}}
.rv-tx{display:grid;gap:3px;min-width:0}
.rv-t{font-size:14px;line-height:1.25;color:var(--ink)}
.rv-m{font-size:12.5px;color:var(--muted);line-height:1.3}
.rv-when{display:flex;flex-wrap:wrap;gap:2px 8px;font-size:12.5px;font-weight:700;color:var(--ink);margin-top:2px}
.rv-time{color:var(--red)}
@media (max-width:1100px){.rv-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:720px){.rv-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:440px){.rv-grid{grid-template-columns:1fr}}
/* ad slots */''',1)

swap_final(r'''  <p style="margin-top:12px"><span class="example-flag">Example event and alumni</span></p>''', r'''  <p style="margin-top:12px" id="rvHeroEx"><span class="example-flag">Example event and alumni</span></p>''')

# ---------- alumni database: readable table, cards on narrow screens ----------
head=head.replace('/* program logos */', '''/* alumni database table: whole words only, cards on narrow screens */
.table-wrap table{min-width:0}
#rows td{word-break:normal;overflow-wrap:normal;hyphens:manual;line-height:1.35}
#rows .prog-cell .pc-t b{overflow-wrap:normal;word-break:normal}
#rows .prog-cell .pc-t small{display:block;line-height:1.35;margin-top:2px}
#rows .prog-cell{min-width:180px}
#rows td.ath{min-width:160px}
#rows td.ath>b{display:block}
#rows td:nth-child(3){white-space:nowrap}
#rows td:nth-child(4){min-width:200px}
#rows .prog-cell .pc-t{min-width:0}
#rows td:last-child{white-space:nowrap;width:1%}
@media (max-width:1240px){
  .table-wrap{overflow:visible;border:0;background:none;border-radius:0}
  .table-wrap table,.table-wrap tbody{display:block;width:100%}
  .table-wrap thead{display:none}
  #rows tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px 22px;padding:18px;border:1px solid var(--line);border-radius:14px;background:var(--raised);margin-bottom:12px}
  #rows td{display:block;padding:0;border:0;min-width:0!important;width:auto!important;white-space:normal}
  #rows td.ath{grid-column:1/-1;order:0;font-size:15px}
  #rows td.ath>b{white-space:normal}
  #rows td:nth-child(2){order:1}#rows td:nth-child(5){order:2}#rows td:nth-child(3){order:3}#rows td:nth-child(4){order:4}
  #rows td:last-child{grid-column:1/-1;order:5}
  #rows td:last-child:not(:has(.row-actions>*)){display:none}
  #rows td:last-child .row-actions{justify-content:flex-start}
  #rows td[data-l]::before{content:attr(data-l);display:block;font-family:var(--f-mono);font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
  #rows .prog-cell{min-width:0}
}
@media (max-width:560px){#rows tr{grid-template-columns:minmax(0,1fr);gap:14px;padding:16px}}
/* program logos */''',1)
swap_final(r'''[c1,c2,c3,c4,c5,c6].forEach(function(c){tr.appendChild(c)});''', r'''c2.dataset.l="School";c3.dataset.l="Sport";c4.dataset.l="Honors";c5.dataset.l="College";[c1,c2,c3,c4,c5,c6].forEach(function(c){tr.appendChild(c)});''')
swap_final(r'''[a.collegeLevel,a.path&&a.path!=="College"?a.path:""]''', r'''[a.collegeLevel==="College (level not listed)"?"":a.collegeLevel,a.path&&a.path!=="College"?a.path:""]''')

# ---------- alumni database: honors column shows the latest award + link ----------
swap_final(r'''      var c4=el("td");c4.appendChild(badgeList(a.awards));''', r'''      var c4=el("td");c4.appendChild(latestHonor(a));''')
swap_final(r'''  function athLink(a){''', r'''  function latestHonor(a){
    var aw=(a.awards||[]).slice().sort(function(x,y){return ((y.year||0)-(x.year||0))||((AWARD_ORDER[x.type]||99)-(AWARD_ORDER[y.type]||99))});
    var b=el("div","badges honor-latest");
    if(!aw.length){b.appendChild(el("span","muted","\u2014"));return b}
    var w=aw[0],s=el("span","badge "+awardCls(w.type),awardLabel(w));s.title=(w.note||awardLabel(w))+(w.year?" ("+w.year+")":"");
    if(w.year){s.appendChild(el("span","yr","\u2019"+String(w.year).slice(-2)))}
    b.appendChild(s);
    if(aw.length>1){var m=el("a","honor-more","+"+(aw.length-1)+" more");m.href="#athlete/"+encodeURIComponent(a.id);
      m.setAttribute("aria-label","See all "+aw.length+" honors on "+a.name+"\u2019s profile");m.title="See all "+aw.length+" honors";b.appendChild(m)}
    return b;
  }
  function athLink(a){''')
head=head.replace('/* program logos */', '''/* honors column: latest award + link to the rest */
.honor-latest{flex-wrap:wrap;align-items:center;gap:6px}
.honor-more{display:inline-flex;align-items:center;white-space:nowrap;font-size:12px;font-weight:700;color:var(--copper);text-decoration:none;padding:3px 9px;border:1px solid currentColor;border-radius:999px;line-height:1.3}
.honor-more:hover{background:var(--copper);color:#FFFFFF}
.honor-more:focus-visible{outline:2px solid var(--copper);outline-offset:2px}
/* program logos */''',1)

# ---------- profile: college + pro chips ----------
head=head.replace('/* program logos */', '''/* profile: college and pro chips side by side */
.ap-orgs{display:flex;flex-wrap:wrap;gap:10px 26px;align-items:center}
.ap-org{display:flex;align-items:center;gap:10px;min-width:0}
.ap-org-mark{flex:none}
.ap-org-t{display:grid;gap:1px;min-width:0}
.ap-org-t b{font-size:14.5px;font-weight:600;line-height:1.25;color:var(--ink)}
.ap-org-t small{font-size:12px;color:var(--muted);line-height:1.3}
/* program logos */''',1)

# ---------- profile: 2x2 section grid ----------
swap_final(r'''  <section class="sec">
    <div class="sec-head"><span class="eyebrow">Bio</span><h2>About</h2></div>''', r'''  <div class="ap-quad">
  <section class="sec">
    <div class="sec-head"><span class="eyebrow">Bio</span><h2>About</h2></div>''')
swap_final(r'''    <div class="ap-teams" id="apTeams"></div>
  </section>''', r'''    <div class="ap-teams" id="apTeams"></div>
  </section>
  </div>''')
head=head.replace('/* program logos */', '''/* profile: 2x2 grid (About | About this record, Photos & video | Team photos) */
.ap-quad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 48px;align-items:start}
.ap-quad>.sec{min-width:0}
.ap-quad .sec-head .eyebrow:empty{display:block}
.ap-quad .sec-head .eyebrow:empty::before{content:"Gallery"}
.ap-quad>.sec:first-child:has(+ #apRecord[hidden]){grid-column:1/-1}
.ap-quad .ap-gallery,.ap-quad .ap-teams{min-width:0}
@media (max-width:900px){.ap-quad{grid-template-columns:minmax(0,1fr)}}
/* program logos */''',1)

# ---------- team photo viewer styles ----------
head=head.replace('/* program logos */', '''/* team photo viewer with player tags */
html.pt-lock{overflow:hidden}
.pt-box{position:fixed;inset:0;z-index:2147483000;background:#0B1019;display:grid;grid-template-rows:auto minmax(0,1fr) auto;color:#FFFFFF}
.pt-box[hidden]{display:none}
.pt-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 18px}
.pt-title{font-size:16px;margin-right:auto}
.pt-acts{display:flex;gap:8px;flex-wrap:wrap}
.pt-acts .btn:not(.primary){background:rgba(255,255,255,.1);color:#FFFFFF;border-color:rgba(255,255,255,.3)}
.pt-stage{display:grid;place-items:center;padding:6px 14px;min-height:0;overflow:auto}
.pt-frame{position:relative;display:inline-block;line-height:0;max-width:100%}
.pt-frame img{display:block;max-width:min(1400px,100%);max-height:calc(100vh - 210px);width:auto;height:auto;border-radius:10px;user-select:none}
.pt-frame.tagging img{cursor:crosshair;outline:3px dashed rgba(255,208,138,.9);outline-offset:3px}
.pt-spot{position:absolute;inset:0;border-radius:10px;pointer-events:none;background:radial-gradient(circle at var(--sx) var(--sy),transparent 0,transparent 7%,rgba(0,0,0,.62) 13%)}
.pt-dots{position:absolute;inset:0;pointer-events:none}
.pt-dot{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:3px solid #FFFFFF;background:rgba(224,49,43,.85);box-shadow:0 0 0 2px rgba(0,0,0,.35),0 4px 12px rgba(0,0,0,.4);cursor:pointer;pointer-events:auto;padding:0;line-height:1}
.pt-dot:focus-visible{outline:3px solid #FFD08A;outline-offset:3px}
.pt-lab{position:absolute;left:50%;top:calc(100% + 6px);transform:translateX(-50%);white-space:nowrap;font:700 12.5px/1.2 var(--f-body,system-ui);color:#FFFFFF;background:rgba(10,19,34,.88);padding:4px 8px;border-radius:6px;opacity:0;transition:opacity .15s;pointer-events:none}
.pt-dot:hover .pt-lab,.pt-dot:focus-visible .pt-lab,.pt-dot.pt-hl .pt-lab,.pt-dot.pt-open .pt-lab,.pt-frame.tagging .pt-lab{opacity:1}
.pt-dot.pt-hl{width:64px;height:64px;margin:-32px 0 0 -32px;background:transparent;border:4px solid #FFD08A;box-shadow:0 0 0 3px rgba(0,0,0,.4),0 0 24px rgba(255,208,138,.7)}
.pt-dot.pt-hl .pt-lab{background:#FFD08A;color:#0A1322;font-size:14px}
.pt-dot.pt-wait{background:rgba(255,255,255,.25);border-style:dashed;cursor:default}
.pt-dot.pt-new{background:#FFD08A;pointer-events:none}
.pt-card,.pt-pick{position:absolute;z-index:3;transform:translate(18px,-50%);width:min(290px,78vw);background:#FFFFFF;color:#0A1322;border-radius:12px;padding:14px;box-shadow:0 14px 40px rgba(0,0,0,.45);line-height:1.35;display:grid;gap:6px}
.pt-card.pt-left,.pt-pick.pt-left{transform:translate(calc(-100% - 18px),-50%)}
.pt-card[hidden],.pt-pick[hidden]{display:none}
.pt-card b{font-size:16px}
.pt-card small{color:#5B6472;font-size:12.5px}
.pt-card-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.pt-pick label{display:grid;gap:6px;font-size:13px;font-weight:700}
.pt-pick input{font:inherit;font-weight:400;font-size:15px;padding:9px 11px;border:1px solid #CBD2DC;border-radius:8px;width:100%;box-sizing:border-box}
.pt-res{display:grid;gap:2px;max-height:230px;overflow:auto}
.pt-opt{all:unset;box-sizing:border-box;display:grid;gap:1px;padding:7px 9px;border-radius:8px;cursor:pointer}
.pt-opt:hover,.pt-opt:focus-visible{background:#F1F3F6;outline:none}
.pt-opt b{font-size:14px}.pt-opt small{font-size:12px;color:#5B6472}
.pt-none{margin:4px 0;font-size:13px;color:#5B6472}
.pt-foot{padding:8px 18px 16px;display:grid;gap:8px;justify-items:center;text-align:center}
.pt-hint{margin:0;font-size:13.5px;color:#C9CED6}
.pt-list{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center}
.pt-in{font-size:12.5px;color:#C9CED6;margin-right:4px}
.pt-chip{all:unset;cursor:pointer;font-size:13px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.12);color:#FFFFFF}
.pt-chip:hover,.pt-chip:focus-visible{background:rgba(255,255,255,.24)}
.pt-chip.on{background:#FFD08A;color:#0A1322}
.pt-msg{margin:0;font-size:13.5px;min-height:1em}
.pt-msg.ok{color:#9BE3B5}.pt-msg.err{color:#FFB4AE}
.pt-msg .btn{margin-left:6px}
.th-tagview{all:unset;cursor:pointer;display:inline-block;margin-top:8px;font-size:12.5px;font-weight:700;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.16);color:#FFFFFF;border:1px solid rgba(255,255,255,.45)}
.th-tagview:hover,.th-tagview:focus-visible{background:rgba(255,255,255,.3)}
.ap-team{cursor:zoom-in}
@media (max-width:640px){.pt-card,.pt-pick{transform:none!important;left:8px!important;right:8px;width:auto;top:auto!important;bottom:8px;position:absolute}.pt-frame img{max-height:calc(100vh - 260px)}}
/* program logos */''',1)

# ---------- profile: player crops from tagged team photos ----------
swap_final(r'''<div class="ap-bio" id="apBio"></div>''', r'''<div class="ap-crops" id="apCrops" hidden></div>
    <div class="ap-bio" id="apBio"></div>''')
head=head.replace('/* program logos */', '''/* profile: the player cut out of tagged team photos */
.ap-crops{margin:0 0 18px}
.ap-crops[hidden]{display:none}
.ap-crops-h{display:block;font-family:var(--f-mono);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
.ap-crops-row{display:flex;flex-wrap:wrap;gap:12px}
.ap-crop-btn{all:unset;cursor:zoom-in;display:grid;justify-items:center;gap:5px;font-size:12px;color:var(--muted)}
.ap-crop-btn:focus-visible .ap-crop{outline:3px solid var(--copper);outline-offset:2px}
.ap-crop{position:relative;display:block;overflow:hidden;border-radius:50%;background:var(--surface);box-shadow:0 0 0 3px #FFD08A,0 4px 12px rgba(10,19,34,.18)}
.ap-crop img{position:absolute;max-width:none;opacity:0;transition:opacity .2s}
.ap-crop-btn:hover .ap-crop{box-shadow:0 0 0 3px var(--copper),0 6px 16px rgba(10,19,34,.25)}
.ap-photo.from-team{position:relative;cursor:zoom-in;overflow:hidden}
.ap-photo.from-team .ap-crop{border-radius:inherit;box-shadow:none;width:100%!important;height:100%!important}
.ap-photo-tag{position:absolute;left:8px;right:8px;bottom:8px;font-size:11px;font-weight:700;text-align:center;color:#FFFFFF;background:rgba(10,19,34,.72);padding:4px 6px;border-radius:6px;line-height:1.2}
/* program logos */''',1)

# ---------- awards page: Sport / Honors / Year menus ----------
swap_final(r'''    <div class="aw-tabs" role="group" aria-label="Choose an honor" id="awTabs"></div>
    <ul class="aw-list" id="awList"></ul>''', r'''    <div class="filters aw-filters" role="search" aria-label="Filter awards">
      <label for="awfSport">Sport<select id="awfSport"><option value="">All sports</option></select></label>
      <label for="awfType">Honors<select id="awfType"><option value="">All honors</option></select></label>
      <label for="awfYear">Year<select id="awfYear"><option value="">All years</option></select></label>
      <button class="btn small ghost aw-clear" type="button" id="awfClear">Clear filters</button>
    </div>
    <p class="count-line" id="awfCount" aria-live="polite"></p>
    <ul class="aw-list" id="awList"></ul>
    <div class="aw-more"><button class="btn" type="button" id="awfMore" hidden>Show more</button></div>''')
swap_final(r'''  var awType="All-State";
  function renderAwards(){
    var tabs=$("awTabs"),ul=$("awList");tabs.textContent="";ul.textContent="";
    var rows=[];athletes().forEach(function(a){(a.awards||[]).forEach(function(w){rows.push({a:a,w:w})})});
    AWARD_TYPES.filter(function(t){return t==="All-State"||t==="All-League"||t==="Honorable Mention"||rows.some(function(r){return r.w.type===t})}).forEach(function(t){
      var n=rows.filter(function(r){return r.w.type===t}).length;
      var b=el("button","aw-tab"+(t===awType?" on":""),t+" \u00b7 "+n);b.type="button";b.setAttribute("aria-pressed",t===awType?"true":"false");
      b.onclick=function(){awType=t;renderAwards()};tabs.appendChild(b);
    });
    var list=rows.filter(function(r){return r.w.type===awType}).sort(function(x,y){return (y.w.year||0)-(x.w.year||0)||String(x.a.name).localeCompare(y.a.name)});
    if(!list.length){var li=el("li");li.appendChild(el("span","muted","No "+awType+" honors on record yet."));li.style.display="block";ul.appendChild(li);return}
    list.forEach(function(r){
      var li=el("li");li.appendChild(el("span","aw-yr num",String(r.w.year||"\u2014")));
      var w=el("div","aw-who");w.appendChild(athLink(r.a));w.appendChild(el("small",null,r.a.sport||""));li.appendChild(w);
      li.appendChild(hsCell(r.a));li.appendChild(collegeCell(r.a));ul.appendChild(li);
    });
  }
''', r'''  var awShow=50,awOpen={};
  /* pro team: logo + name, like the high school and college cells */
  function proCell(a){
    var wrap=el("div","prog-cell pro-cell"),parts=String(a.proTeam||"").split(/\s*;\s*/).filter(Boolean);
    if(!parts.length){wrap.className="pro-cell pro-none";wrap.setAttribute("aria-hidden","true");return wrap}
    var L=window.ALLogos,inf=parts.length&&L&&L.info?L.info("pro",parts[0]):null,name=parts.length?(inf&&inf.name?inf.name:parts[0]):"";
    var crest=name?slotBox("clogo",initials(name),colorFor(name)):slotBox("clogo empty","\u2014");
    if(inf&&inf.src&&L.fill)L.fill(crest,inf.src);
    var t=el("div","pc-t");t.appendChild(el("b",null,name||"\u2014"));var pl=inf&&inf.place;t.appendChild(el("small",null,parts.length?(pl||"Pro")+(parts.length>1?" \u00b7 +"+(parts.length-1)+" more":""):"No pro team"));
    wrap.appendChild(crest);wrap.appendChild(t);return wrap;
  }
  function renderAwards(){
    var ul=$("awList");ul.textContent="";
    var rows=[];athletes().forEach(function(a){(a.awards||[]).forEach(function(w){rows.push({a:a,w:w})})});
    var fs=$("awfSport").value,ft=$("awfType").value,fy=$("awfYear").value;
    function ok(r,skip){return (skip==="s"||!fs||r.a.sport===fs)&&(skip==="t"||!ft||r.w.type===ft)&&(skip==="y"||!fy||String(r.w.year||"")===fy)}
    function fill(sel,label,vals,cur,key){
      sel.textContent="";var o0=el("option",null,label);o0.value="";sel.appendChild(o0);
      vals.forEach(function(v){var n=rows.filter(function(r){return ok(r,key)&&(key==="s"?r.a.sport===v:key==="t"?r.w.type===v:String(r.w.year||"")===v)}).length;
        var o=el("option",null,v+" ("+n+")");o.value=v;if(!n&&v!==cur)o.disabled=true;sel.appendChild(o)});
      sel.value=vals.indexOf(cur)>=0?cur:"";
    }
    var sports=[];rows.forEach(function(r){if(r.a.sport&&sports.indexOf(r.a.sport)<0)sports.push(r.a.sport)});sports.sort();
    var types=AWARD_TYPES.filter(function(t){return rows.some(function(r){return r.w.type===t})});
    var years=[];rows.forEach(function(r){var y=r.w.year?String(r.w.year):"";if(y&&years.indexOf(y)<0)years.push(y)});years.sort(function(a,b){return b-a});
    fill($("awfSport"),"All sports",sports,fs,"s");fill($("awfType"),"All honors",types,ft,"t");fill($("awfYear"),"All years",years,fy,"y");
    fs=$("awfSport").value;ft=$("awfType").value;fy=$("awfYear").value;
    $("awfClear").hidden=!(fs||ft||fy);
    var list=rows.filter(function(r){return ok(r)}).sort(function(x,y){return (y.w.year||0)-(x.w.year||0)||((AWARD_ORDER[x.w.type]||99)-(AWARD_ORDER[y.w.type]||99))||String(x.a.name).localeCompare(y.a.name)});
    /* one row per player: newest matching honor first, the rest in a collapsible list */
    var groups=[],byId={};
    list.forEach(function(r){var k=String(r.a.id);if(!byId[k]){byId[k]={a:r.a,ws:[]};groups.push(byId[k])}byId[k].ws.push(r.w)});
    $("awfCount").textContent=groups.length?"Showing "+Math.min(groups.length,awShow)+" of "+groups.length+(groups.length===1?" athlete":" athletes")+" \u00b7 "+list.length+(list.length===1?" honor":" honors"):"";
    $("awfMore").hidden=groups.length<=awShow;
    if(!groups.length){var li=el("li");li.appendChild(el("span","muted","No honors match these filters."));li.style.display="block";ul.appendChild(li);return}
    groups.slice(0,awShow).forEach(function(g){
      var r={a:g.a,w:g.ws[0]},li=el("li");li.appendChild(el("span","aw-yr num",String(r.w.year||"\u2014")));
      var w=el("div","aw-who");w.appendChild(athLink(r.a));
      var bd=el("span","badge "+awardCls(r.w.type)+" aw-badge",awardLabel(r.w));if(r.w.note)bd.title=r.w.note;
      var sub=el("small");sub.appendChild(bd);sub.appendChild(document.createTextNode(" "+(r.a.sport||"")));w.appendChild(sub);
      if(g.ws.length>1){
        var id="awx-"+String(r.a.id).replace(/[^a-z0-9-]/gi,""),open=!!awOpen[r.a.id];
        var tg=el("button","aw-toggle",(open?"Hide":"+"+(g.ws.length-1)+" more")+(g.ws.length-1===1?" honor":" honors"));tg.type="button";tg.setAttribute("aria-expanded",open?"true":"false");tg.setAttribute("aria-controls",id);
        var more=el("ul","aw-all");more.id=id;more.hidden=!open;
        g.ws.forEach(function(x){var it=el("li");it.appendChild(el("span","aw-all-yr num",String(x.year||"\u2014")));var b2=el("span","badge "+awardCls(x.type),awardLabel(x));it.appendChild(b2);if(x.note&&x.note!==awardLabel(x))it.appendChild(el("span","aw-all-note",x.note));more.appendChild(it)});
        tg.onclick=function(){var o=more.hidden;more.hidden=!o;awOpen[r.a.id]=o;tg.setAttribute("aria-expanded",o?"true":"false");tg.textContent=(o?"Hide":"+"+(g.ws.length-1)+" more")+(g.ws.length-1===1?" honor":" honors")};
        w.appendChild(tg);w.appendChild(more);
      }
      li.appendChild(w);
      li.appendChild(hsCell(r.a));if(r.a.college){li.appendChild(collegeCell(r.a,true))}else{var nc=el("div","college pro-none");nc.setAttribute("aria-hidden","true");li.appendChild(nc)}li.appendChild(proCell(r.a));ul.appendChild(li);
    });
  }
  ["awfSport","awfType","awfYear"].forEach(function(id){$(id).addEventListener("change",function(){awShow=50;renderAwards()})});
  $("awfClear").onclick=function(){$("awfSport").value=$("awfType").value=$("awfYear").value="";awShow=50;renderAwards()};
  $("awfMore").onclick=function(){awShow+=50;renderAwards()};
''')
head=head.replace('/* program logos */', '''/* awards page: sport / honors / year menus */
.aw-filters{grid-template-columns:repeat(3,minmax(0,1fr)) auto!important;align-items:end;margin-bottom:6px}
.aw-clear{align-self:end;height:44px}
.aw-clear[hidden]{display:none}
.aw-badge{margin-right:4px;vertical-align:middle}
.aw-more{display:flex;justify-content:center;margin-top:14px}
@media (max-width:720px){.aw-filters{grid-template-columns:1fr 1fr!important}.aw-clear{grid-column:1/-1;height:auto}}
@media (max-width:440px){.aw-filters{grid-template-columns:1fr!important}}
/* program logos */''',1)
s=s.replace('<p>All-State, All-League and Honorable Mention honors earned by Arizona athletes, newest first.</p>','<p>Every honor earned by Arizona athletes, newest first. Narrow the list by sport, honor and year.</p>',1)

# ---------- awards pro column + sport card numbers ----------
head=head.replace('/* program logos */', '''/* awards rows: high school | college | pro, each logo + name */
.aw-list li{grid-template-columns:64px minmax(0,1fr) minmax(0,230px) minmax(0,230px) minmax(0,230px)!important}
.aw-list li .pro-cell .pc-t small{white-space:nowrap}
@media (max-width:700px){.aw-list li .pro-none{display:none}}
@media (max-width:1100px){.aw-list li{grid-template-columns:52px repeat(3,minmax(0,1fr))!important}.aw-list li .aw-who{grid-column:2/5!important}.aw-list li .hs-cell{grid-column:2!important}.aw-list li .college{grid-column:3!important}.aw-list li .pro-cell{grid-column:4!important}}
@media (max-width:700px){.aw-list li{grid-template-columns:52px minmax(0,1fr)!important}.aw-list li .aw-who,.aw-list li .hs-cell,.aw-list li .college,.aw-list li .pro-cell{grid-column:2!important}}
/* sports cards: long numbers fit their columns */
.sport-nums.mid .sport-stat strong{font-size:26px}
.sport-nums.long .sport-stat strong{font-size:18px;letter-spacing:-.01em}
.sport-stat{min-width:0}
/* program logos */''',1)

# ---------- college line: city, state (or the real level), never 'Pro · Pro' ----------
swap_final(r'''[a.collegeLevel==="College (level not listed)"?"":a.collegeLevel,a.path&&a.path!=="College"?a.path:""].filter(Boolean).join(" \u00b7 ")''', r'''(window.ALLogos&&ALLogos.place?ALLogos.place("college",a.college):"")||(/^(Pro|Professional|College \(level not listed\)|Not playing in college)$/.test(a.collegeLevel||"")?"":a.collegeLevel||"")''')

# ---------- awards: group by player ----------
head=head.replace('/* program logos */', '''/* awards: one row per player, all honors in a collapsible list */
.aw-toggle{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;margin:6px 0 0 6px;font-size:12.5px;font-weight:700;color:var(--copper);padding:3px 10px;border:1px solid currentColor;border-radius:999px;line-height:1.3}
.aw-toggle:hover{background:var(--copper);color:#FFFFFF}
.aw-toggle:focus-visible{outline:2px solid var(--copper);outline-offset:2px}
.aw-toggle[aria-expanded="true"]{background:var(--copper);color:#FFFFFF}
.aw-list li .aw-all{list-style:none;margin:10px 0 2px;padding:10px 12px;display:grid;gap:7px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}
.aw-list li .aw-all[hidden]{display:none}
.aw-list li .aw-all li{display:flex!important;flex-wrap:wrap;align-items:center;gap:8px;padding:0!important;border:0!important;grid-template-columns:none!important}
.aw-all-yr{font-weight:800;font-size:14px;min-width:38px}
.aw-all-note{font-size:12.5px;color:var(--muted)}
.aw-list>li{align-items:start!important}
.aw-list>li>.aw-yr,.aw-list>li>.prog-cell{margin-top:4px}
/* program logos */''',1)

# ---------- short display names + one pro logo on Awards ----------
head=head.replace('</head>', '''<script>/* display names: "High School" -> "HS", "University" -> "Univ", "Preparatory" -> "Prep", "Northwest" -> "NW", "Southwest" -> "SW" (stored names stay full) */window.ALShort=function(n){return n==null?n:String(n).replace(/\\bHigh School\\b/g,"HS").replace(/\\bUniversity\\b(?! (Park|Place|City|Heights|Hills|Gardens|Center),)/g,"Univ").replace(/\\bPreparatory\\b/g,"Prep").replace(/\\bNorthwest\\b/g,"NW").replace(/\\bSouthwest\\b/g,"SW")};</script>
</head>''',1)
swap_final(r'''var t=el("div","pc-t");t.appendChild(el("b",null,a.school||"\u2014"));''', r'''var t=el("div","pc-t");t.appendChild(el("b",null,ALShort(a.school)||"\u2014"));''')
swap_final(r'''t.appendChild(el("b",null,a.college));t.appendChild(el("small",null,(window.ALLogos''', r'''t.appendChild(el("b",null,ALShort(a.college)));t.appendChild(el("small",null,(window.ALLogos''')
swap_final(r'''t.appendChild(el("small",null,[a.sport,a.school,"Class of "''', r'''t.appendChild(el("small",null,[a.sport,ALShort(a.school),"Class of "''')
swap_final(r'''  function collegeCell(a){
    var wrap=el("div","college prog-cell");''', r'''  function collegeCell(a,noPro){
    var wrap=el("div","college prog-cell");''')
swap_final(r'''    var pro=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;
    if(!pro){pro=el("span","plogo empty");pro.setAttribute("aria-hidden","true")}
    wrap.appendChild(logo);wrap.appendChild(t);wrap.appendChild(pro);return wrap;''', r'''    if(noPro){wrap.appendChild(logo);wrap.appendChild(t);return wrap}
    var pro=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;
    if(!pro){pro=el("span","plogo empty");pro.setAttribute("aria-hidden","true")}
    wrap.appendChild(logo);wrap.appendChild(t);wrap.appendChild(pro);return wrap;''')
swap_final(r'''t.appendChild(el("b",null,a.path==="Pro"?"Professional":a.path==="Coaching"?"Coaching":"\u2014"));t.appendChild(el("small",null,a.proTeam||a.collegeLevel||""));''', r'''t.appendChild(el("b",null,noPro?"\u2014":a.path==="Pro"?"Professional":a.path==="Coaching"?"Coaching":"\u2014"));t.appendChild(el("small",null,noPro?"No college":a.proTeam||a.collegeLevel||""));''')

# ---------- short names in the College filter menu ----------
swap_final(r'''.map(function(c){return [c,c+" ("+cs[c]+")"]}));''', r'''.map(function(c){return [c,ALShort(c)+" ("+cs[c]+")"]}));''')

# ---------- college bound: Awards badge instead of the honors list ----------
swap_final(r'''c.appendChild(collegeCell(a));c.appendChild(badgeList(a.awards));cards.appendChild(c)''', r'''c.appendChild(collegeCell(a));var na=(a.awards||[]).length;if(na){var ab=el("a","cb-awards","Awards \u00b7 "+na);ab.href="#athlete/"+encodeURIComponent(a.id);ab.setAttribute("aria-label",a.name+": "+na+(na===1?" award":" awards")+", open profile");c.appendChild(ab)}cards.appendChild(c)''')
head=head.replace('/* program logos */', '''/* college bound: one Awards badge linking to the profile */
.cb-awards{display:inline-flex;align-items:center;align-self:flex-start;justify-self:start;gap:4px;font-size:12.5px;font-weight:700;padding:4px 11px;border-radius:999px;background:#FDE9B6;color:#5B3B00;text-decoration:none;border:1px solid #F1CF7A}
.cb-awards:hover{background:#F8D981}
.cb-awards:focus-visible{outline:2px solid var(--copper);outline-offset:2px}
/* program logos */''',1)

# ---------- header: no 'Arizona' under the name; name lines up with the tabs ----------
import re as _re2
_n0=len(s)
s=_re2.sub(r'(<a class="brand"[^>]*>)\s*<svg\b.*?</svg>', r'\1', s, count=1, flags=_re2.S)
assert len(s)<_n0, 'brand icon not found'
swap_final(r'''aria-label="Alumni League Arizona home"''', r'''aria-label="Arizona Alumni League home"''')
swap_final(r'''<span><b>Alumni League</b><small>Arizona</small></span>''', r'''<span class="brand-name"><b>Arizona</b></span>''')
head=head.replace('/* program logos */', '''.brand-name{display:flex;align-items:center}
@media (max-width:1100px){.top nav .nav{margin-left:-12px}}
@media (min-width:1101px) and (max-width:1560px){
  .hsearch{position:relative;flex:0 0 36px!important;width:36px;min-width:36px!important;max-width:36px;height:36px}
  .hsearch button{display:none!important}
  .hsearch input{position:absolute;right:0;top:0;width:34px;padding:0 0 0 36px;color:transparent;cursor:pointer;z-index:5;transition:width .2s ease,padding .2s ease;
    background:#2A2D32 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='11' cy='11' r='6.5' fill='none' stroke='%23FFFFFF' stroke-width='2.2'/%3E%3Cpath d='M16 16l4.5 4.5' stroke='%23FFFFFF' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat 9px 50%/18px 18px}
  .hsearch input::placeholder{color:transparent}
  .hsearch input::-webkit-search-cancel-button{display:none}
  .hsearch input:focus,.hsearch input:not(:placeholder-shown){width:300px;padding:0 14px 0 36px;color:#FFFFFF;cursor:text;box-shadow:0 8px 24px rgba(0,0,0,.45)}
  .hsearch input:focus::placeholder{color:#9AA1AB}
}
.brand-name b{display:block;line-height:1;padding-top:2px}
/* program logos */''',1)

# ---------- home page labels ----------
swap_final(r'''<a class="btn primary ev-cta" href="#rivalry">Get rivalry game tickets</a>''', r'''<a class="btn primary ev-cta" href="#rivalry">Rivalry Games</a>''')
swap_final(r'''<li><a href="#athletes"><i></i>Alumni database</a></li>''', r'''<li><a href="#athletes"><i></i>Alumni Database</a></li>''')
swap_final(r'''<li><a href="#rivalry"><i class="g"></i>Rivalry games</a></li>''', r'''<li><a href="#rivalry"><i class="g"></i>Rivalry Games</a></li>''')
swap_final(r'''href="#athletes" style="justify-self:start">Open the alumni database</a>''', r'''href="#athletes" style="justify-self:start">Alumni Database</a>''')
swap_final(r'''var go=el("button","btn primary","Read the story →");''', r'''var go=el("button","btn primary","Read Story");go.setAttribute("aria-label","Read story: "+s.title);''')

# ---------- home Spotlight 4x2 under the Game Day (leaderboard) ad ----------
swap_final(r'''  <aside class="ad-slot ad-lb" data-ad-slot="leaderboard" aria-label="Advertisement" hidden></aside>
''', r'''  <aside class="ad-slot ad-lb" data-ad-slot="leaderboard" aria-label="Advertisement" hidden></aside>

  <section class="sec spot-sec" id="spotSec" aria-labelledby="spotH" hidden>
    <div class="sec-head spot-head"><span class="eyebrow">Spotlight</span><h2 id="spotH">Spotlight players</h2></div>
    <p class="spot-note" id="spotNote" hidden></p>
    <div class="spot-grid" id="spotGrid"></div>
    <button class="btn small spot-more" type="button" id="spotMore" hidden>Show all</button>
  </section>
''')
head=head.replace('/* program logos */', '''/* spotlight */
.ap-main-tools{display:contents}
.ap-main-tools[hidden]{display:none}
.spot-sec{display:grid;gap:12px}
.spot-head{margin-bottom:0}
.spot-note{margin:0;font-size:13.5px;color:var(--muted)}
.spot-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.spot{position:relative;display:grid;gap:10px;align-content:start;text-decoration:none;color:var(--ink);padding:10px;border-radius:16px;background:var(--raised);box-shadow:0 1px 3px rgba(0,0,0,.12),0 0 0 1px color-mix(in srgb,var(--ink) 7%,transparent);transition:transform .15s ease,box-shadow .15s ease}
.spot:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(0,0,0,.14),0 0 0 1px color-mix(in srgb,var(--ink) 10%,transparent)}
.spot-ph{position:relative;display:grid;place-items:center;aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--pc,#1D2B45);color:#FFFFFF}
.spot-ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;display:block}
.spot-in{font-family:var(--f-display);font-weight:800;font-size:clamp(40px,5vw,72px);letter-spacing:.02em;opacity:.95}
.spot-as{position:absolute;left:8px;bottom:8px;font-size:10.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:999px;background:var(--state);color:var(--state-ink)}
.spot-t{display:grid;gap:2px;text-align:center;padding:0 4px 4px;min-width:0}
.spot-t b{font-family:var(--f-display);font-size:21px;text-transform:uppercase;line-height:1.05;overflow-wrap:anywhere}
.spot-t small{font-size:13px;color:var(--muted);line-height:1.3}
.spot-more{justify-self:center}
@media (max-width:700px){.spot-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.spot{padding:7px}.spot-t b{font-size:17px}.spot-t small{font-size:12px}}
.spot-star{position:absolute;top:16px;right:16px;z-index:2;width:30px;height:30px;border-radius:50%;border:0;display:grid;place-items:center;background:rgba(5,10,20,.55);color:#FFFFFF;cursor:pointer;padding:0}
.spot-star svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.spot-star.on{color:#F5B301}.spot-star.on svg{fill:currentColor}
.spot-star:hover{background:rgba(5,10,20,.8)}
.spot-star:focus-visible{outline:3px solid #FFFFFF;outline-offset:1px}
.ap-star{display:inline-flex;align-items:center;gap:6px;margin-left:12px;vertical-align:middle;font:700 13px/1 var(--f-body,system-ui);padding:7px 12px;border-radius:999px;border:1.5px solid var(--line,#D5D9DF);background:var(--surface,#FFF);color:var(--ink,#111);cursor:pointer;text-transform:none;letter-spacing:0}
.ap-star svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.ap-star.on{border-color:#F5B301;background:#FFF6D6}.ap-star.on svg{fill:#F5B301;stroke:#B98500}
.ap-star:disabled{opacity:.6;cursor:default}
/* program logos */''',1)

# ---------- footer: 3x3 menu and its pages ----------
_pdir = teams_js.replace("teams.js", "")
swap_final('<footer>\n  <div class="wrap"><span>Alumni League Arizona · A permanent home for every program\'s alumni</span><span>Privacy-conscious student data · Works with school and AIA guidelines</span></div>\n</footer>',
  open(_pdir + "pages.html", encoding="utf-8").read() + """
<footer class="site-foot">
  <div class="wrap">
    <div class="ft-brand"><b>Arizona</b><span>Alumni League · Home to Arizona athletes, alumni and awards.</span></div>
    <nav class="ft-menu" aria-label="Footer">
      <ul><li><a href="#terms">Terms of Use</a></li><li><a href="#privacy">Privacy Policy</a></li><li><a href="#faq">FAQ</a></li></ul>
      <ul><li><a href="#about">About Us</a></li><li><a href="#rivalry">Rivalry Games</a></li><li><a href="#contact">Contact Us</a></li><li><a href="#join">Join Us</a></li></ul>
      <ul><li><a href="#schedule">Schedule</a></li><li><a href="#fundraiser">Fundraiser</a></li><li><a href="#nutrition">Nutrition</a></li><li><a href="#fitness">Fitness</a></li></ul>
    </nav>
    <div class="ft-bottom"><span>© 2026 Alumni League. All rights reserved.</span><span>Privacy-conscious student data · Works with school and AIA guidelines</span></div>
  </div>
</footer>""")
swap_final('"register","vote"];', '"register","vote","terms","privacy","faq","about","contact","join","fundraiser","fitness","schedule","nutrition","access"];')
head=head.replace('/* program logos */', open(_pdir + "pages.css", encoding="utf-8").read() + '\n/* program logos */',1)

# ---------- every page sits above the footer (Vote and Register were added after it) ----------
import re as _re2
_f = s.find('<footer class="site-foot">')
if _f >= 0:
    _tail = s[_f:]; _blks = []
    def _take(m):
        _blks.append(m.group(0).rstrip("\n") + "\n\n"); return ""
    _tail = _re2.sub(r'<main class="wrap view[^"]*" id="v-[a-z]+"[^>]*>.*?</main>\n?', _take, _tail, flags=_re2.S)
    s = s[:_f] + "".join(_blks) + _tail

# ---------- News page headline ----------
swap_final('<main class="wrap view" id="v-news" hidden>\n  <section class="sec">\n    <div class="db-top">\n      <div class="sec-head">\n        <h2>League news</h2>',
           '<main class="wrap view" id="v-news" hidden>\n  <section class="sec">\n    <div class="db-top">\n      <div class="sec-head">\n        <h2>Latest News</h2>')

# ---------- story tags + news API for the Nutrition page ----------
swap_final('function renderNews(){renderSlides();renderCards();renderHeads()}',
  'function renderNews(){renderSlides();renderCards();renderHeads();try{document.dispatchEvent(new Event("al:news"))}catch(_){}}\n  window.ALNews={list:function(){return sortStories(list())},real:function(){return stories.length>0},open:function(s){openStory(s)},write:function(){openEditor(null)},picture:function(s,b){picture(s,b)}};')
swap_final('$("nFeatured").checked=s?s.featured!==false:true;',
  '$("nFeatured").checked=s?s.featured!==false:true;if(window.ALStoryTags)ALStoryTags.load(s);')
swap_final('featured:$("nFeatured").checked,updatedAt:now};',
  'featured:$("nFeatured").checked,updatedAt:now};if(window.ALStoryTags){var _tg=ALStoryTags.read();body.tags=_tg.tags;body.tagAthletes=_tg.tagAthletes;body.tagSchools=_tg.tagSchools}')
swap_final('$("rdTitle").textContent=s.title;$("rdSum").textContent=s.summary||"";',
  'if(window.ALStoryTags)ALStoryTags.show(s,$("rdMeta"));$("rdTitle").textContent=s.title;$("rdSum").textContent=s.summary||"";')

# ---------- wording: "Professional" -> "Pro" everywhere on the site ----------
import re as _re
s=_re.sub(r"\bProfessional\b","Pro",s);s=_re.sub(r"\bprofessional\b","pro",s);s=_re.sub(r"\bPROFESSIONAL\b","PRO",s)
head=_re.sub(r"\bProfessional\b","Pro",head);head=_re.sub(r"\bprofessional\b","pro",head)

# ---------- no college: no icon, dash or marker (only a pro badge if there is a pro team) ----------
_old_nc = """    }else{
      logo=slotBox("clogo empty","\\u2014");
      t.appendChild(el("b",null,noPro?"\\u2014":a.path==="Pro"?"Pro":a.path==="Coaching"?"Coaching":"\\u2014"));t.appendChild(el("small",null,noPro?"No college":a.proTeam||a.collegeLevel||""));
    }
    if(noPro){wrap.appendChild(logo);wrap.appendChild(t);return wrap}
    var pro=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;
    if(!pro){pro=el("span","plogo empty");pro.setAttribute("aria-hidden","true")}
    wrap.appendChild(logo);wrap.appendChild(t);wrap.appendChild(pro);return wrap;"""
_new_nc = """    }else{
      logo=null;t=null;wrap.classList.add("no-college");
    }
    if(noPro){if(logo){wrap.appendChild(logo);wrap.appendChild(t)}return wrap}
    var pro=a.proTeam&&window.ALLogos?ALLogos.proBadge(a.proTeam):null;
    if(!pro&&logo){pro=el("span","plogo empty");pro.setAttribute("aria-hidden","true")}
    if(logo){wrap.appendChild(logo);wrap.appendChild(t)}if(pro)wrap.appendChild(pro);return wrap;"""
assert s.count(_old_nc) == 1, "college cell block not found"
s = s.replace(_old_nc, _new_nc)

# ---------- profile: Accolades replaces Sources; Sources moves to the bottom, admins only ----------
_old_rec = """  <section class="sec ap-record" id="apRecord" hidden>
    <div class="sec-head"><span class="eyebrow">Sources</span><h2>About this record</h2></div>
    <p class="muted" id="apVerify" style="margin:0"></p>
    <ul class="ap-srcs" id="apSrcs"></ul>
    <p class="muted" id="apNotes" style="margin:0;font-size:13.5px"></p>
  </section>"""
_new_rec = """  <section class="sec ap-record" id="apRecord" hidden>
    <div class="sec-head"><span class="eyebrow">Honors</span><h2>Accolades</h2></div>
    <div class="ap-accs" id="apAccs"></div>
  </section>"""
assert s.count(_old_rec) == 1, "record section not found"
s = s.replace(_old_rec, _new_rec)
_old_end = """    <div class="ap-teams" id="apTeams"></div>
  </section>
  </div>
</main>"""
_new_end = """    <div class="ap-teams" id="apTeams"></div>
  </section>
  </div>
  <section class="sec ap-sources" id="apSources" hidden>
    <div class="sec-head"><span class="eyebrow">Admin only</span><h2>Sources</h2><p>Only admins see this section.</p></div>
    <p class="muted" id="apVerify" style="margin:0"></p>
    <ul class="ap-srcs" id="apSrcs"></ul>
    <p class="muted" id="apNotes" style="margin:0;font-size:13.5px"></p>
  </section>
</main>"""
assert s.count(_old_end) == 1, "profile end not found"
s = s.replace(_old_end, _new_end)

open(out, "w", encoding="utf-8").write(head + s.strip() + "\n</body>\n</html>\n")
print("ok", len(head + s))
