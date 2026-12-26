/* ---------- Schools: directory, school pages and year-by-year team photo slideshows ---------- */
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id)};
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
  var AL=window.AL||{demo:true};
  var CFG=window.AL_CONFIG||{};
  var SHOW_EX=AL.demo||CFG.showExamples!==false;
  var SPORTS=["Basketball","Football","Baseball","Softball","Soccer","Volleyball","Track & Field","Cross Country","Wrestling","Swimming & Diving","Tennis","Golf","Beach Volleyball","Lacrosse","Gymnastics","Field Hockey","Ice Hockey","Cycling","Archery","Judo","Boxing","Mixed Martial Arts","Badminton"];
  var CONFS=["6A","5A","4A","3A","2A","1A"];
  var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  function slugify(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}
  function sportBySlug(sl){for(var i=0;i<SPORTS.length;i++)if(slugify(SPORTS[i])===sl)return SPORTS[i];return null}
  function hue(name){var h=0,s=String(name||"");for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return "var(--c"+((h%6)+1)+")"}
  function initials(n){var w=String(n||"").replace(/\b(high|school|academy|the|of)\b/gi," ").trim().split(/\s+/).filter(Boolean);return (w.length>1?w[0][0]+w[1][0]:(w[0]||"?").slice(0,2)).toUpperCase()}

  /* Example schools and photos: shown only while the database has none, always labeled. */
  var EX_SCHOOLS=[
    {slug:"cholla-springs-high-school",name:"Cholla Springs High School",city:"Gilbert",conference:"6A",region:"East Valley",mascot:"Coyotes",colors:"Navy & Copper",ex:true,c:["#13336B","#C0682C"]},
    {slug:"agave-ridge-high-school",name:"Agave Ridge High School",city:"Chandler",conference:"6A",region:"East Valley",mascot:"Roadrunners",colors:"Maroon & Gold",ex:true,c:["#7A1F2B","#D9A53A"]},
    {slug:"sonoran-vista-high-school",name:"Sonoran Vista High School",city:"Tucson",conference:"5A",region:"Southern",mascot:"Javelinas",colors:"Teal & Sand",ex:true,c:["#1E5E86","#C8A97A"]},
    {slug:"red-butte-high-school",name:"Red Butte High School",city:"Flagstaff",conference:"4A",region:"Grand Canyon",mascot:"Pines",colors:"Forest & White",ex:true,c:["#1F5F4A","#E9E4D8"]},
    {slug:"palo-fierro-high-school",name:"Palo Fierro High School",city:"Yuma",conference:"4A",region:"Desert West",mascot:"Scorpions",colors:"Black & Orange",ex:true,c:["#2A2A2A","#E0782B"]}
  ];
  function exArt(school,sport,year){
    var c=school.c||["#13336B","#C0682C"],rows="",n=0;
    for(var r=0;r<3;r++){for(var k=0;k<7-r;k++){var x=220+k*100+r*50,y=300-r*62;rows+='<circle cx="'+x+'" cy="'+(y-58)+'" r="22" fill="'+(n%2?c[1]:"#F3EBDD")+'" opacity=".92"/><rect x="'+(x-34)+'" y="'+(y-34)+'" width="68" height="92" rx="24" fill="'+(r%2?c[1]:c[0])+'" stroke="#FFFFFF" stroke-opacity=".35"/>';n++}}
    var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+c[0]+'"/><stop offset="1" stop-color="#0B1220"/></linearGradient></defs>'+
      '<rect width="1100" height="520" fill="url(#g)"/><rect y="360" width="1100" height="160" fill="#C9A36B" opacity=".55"/><path d="M0 360H1100" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="3"/>'+
      rows+'</svg>';
    return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
  }
  function exSlides(s){
    var out=[],plan={"Basketball":[2016,2017,2018,2019,2020,2021,2022,2023,2024],"Football":[2018,2019,2021,2022,2023],"Volleyball":[2020,2021,2022],"Soccer":[2021,2022,2023],"Baseball":[2017,2018,2019],"Track & Field":[2022,2023]};
    Object.keys(plan).forEach(function(sp){plan[sp].forEach(function(y){out.push({ex:true,sport:sp,sport_slug:slugify(sp),season_year:y,src:exArt(s,sp,y),caption:"Example team photo for the "+y+" season.",credit:"Example image"})})});
    return out;
  }

  var schools=[],schoolsReal=false,schoolsLoaded=false,filterConf="",filterQ="";
  var cur={slug:null,sport:null,slides:[],idx:0,timer:null,paused:false,school:null,loadingFor:null};

  function athletes(){return window.ALData?window.ALData.athletes():[]}
  function atSchool(s,list){var n=s.name.toLowerCase();return (list||athletes()).filter(function(a){return a.school_slug===s.slug||(a.school||"").trim().toLowerCase()===n})}

  /* ---------- loading ---------- */
  function loadSchools(){
    if(AL.demo||!AL.sb){schools=SHOW_EX?EX_SCHOOLS:[];schoolsLoaded=true;fillDatalist();render();return}
    AL.sb.from("schools").select("slug,name,city,conference,region,mascot,colors,website,logo_path").order("name").limit(2000).then(function(r){
      var rows=(r&&r.data)||[];schoolsReal=rows.length>0;
      schools=rows.length?rows:(SHOW_EX?EX_SCHOOLS:[]);schoolsLoaded=true;fillDatalist();render();
    });
  }
  function loadSlides(s){
    cur.loadingFor=s.slug;
    if(s.ex||AL.demo||!AL.sb){cur.slides=SHOW_EX&&s.ex?exSlides(s):[];paintSchool();return}
    AL.sb.from("team_slides").select("*").eq("school_slug",s.slug).order("season_year").limit(1000).then(function(r){
      if(cur.loadingFor!==s.slug)return;
      cur.slides=((r&&r.data)||[]).map(function(p){p.src=AL.mediaUrl(p.image_path);return p});
      paintSchool();
    });
  }
  function fillDatalist(){
    var dl=$("schoolList");if(!dl||!schoolsReal)return;
    var have={};[].forEach.call(dl.options,function(o){have[o.value]=1});
    schools.forEach(function(s){if(!have[s.name]){var o=document.createElement("option");o.value=s.name;dl.appendChild(o)}});
  }

  /* ---------- routing ---------- */
  function parse(){var p=(location.hash||"").slice(1).split("/");if(p[0]!=="school")return null;return {slug:p[1]?decodeURIComponent(p[1]):null,sport:p[2]?decodeURIComponent(p[2]):null,year:p[3]?parseInt(p[3],10):null}}
  function render(){
    var r=parse();stop();
    if(!r)return;
    $("schoolDir").hidden=!!r.slug;$("schoolPage").hidden=!r.slug;
    if(!r.slug){paintDir();return}
    if(!schoolsLoaded){$("spName").textContent="Loading…";return}
    var s=schools.filter(function(x){return x.slug===r.slug})[0];
    if(!s){$("spName").textContent="School not found";$("spMeta").textContent="";$("spTabs").textContent="";$("thStage").textContent="";$("thYears").textContent="";$("spCards").textContent="";$("spGlance").textContent="";return}
    if(cur.slug!==s.slug){cur.slug=s.slug;cur.school=s;cur.slides=[];cur.idx=0;loadSlides(s)}
    cur.sport=sportBySlug(r.sport)||null;
    if(r.year){cur.wantYear=r.year;cur.paused=true}
    paintSchool();
  }
  window.addEventListener("hashchange",render);
  document.addEventListener("al:data",function(){var r=parse();if(!r)return;if(r.slug)paintSchool();else paintDir()});

  /* ---------- directory ---------- */
  function paintDir(){
    var chips=$("sdConfs");chips.textContent="";
    ["All"].concat(CONFS).forEach(function(c){var v=c==="All"?"":c;var b=el("button","aw-tab"+(filterConf===v?" on":""),c);b.type="button";b.setAttribute("aria-pressed",filterConf===v?"true":"false");b.onclick=function(){filterConf=v;paintDir()};chips.appendChild(b)});
    $("sdEx").hidden=!(schools.length&&schools[0].ex);
    var q=filterQ.toLowerCase(),L=athletes();
    var list=schools.filter(function(s){return (!filterConf||s.conference===filterConf)&&(!q||[s.name,s.city,s.mascot,s.region].join(" ").toLowerCase().indexOf(q)>=0)});
    var box=$("sdGrid");box.textContent="";
    $("sdCount").textContent=schoolsLoaded?list.length+(list.length===1?" school":" schools"):"Loading schools…";
    if(schoolsLoaded&&!schools.length){box.appendChild(el("p","muted","No schools yet. They appear here after an admin approves the AI's school list."));return}
    list.forEach(function(s){
      var a=el("a","sd-card");a.href="#school/"+encodeURIComponent(s.slug);
      var cr=el("span","sd-crest",initials(s.name));cr.style.background=s.c?s.c[0]:hue(s.name);cr.setAttribute("aria-hidden","true");if(window.ALLogos)ALLogos.applyKey(cr,"school",s.slug);a.appendChild(cr);
      var t=el("span","sd-t");t.appendChild(el("b",null,(window.ALShort?ALShort(s.name):s.name)));t.appendChild(el("small",null,[s.city?s.city+", AZ":"",s.conference,s.mascot].filter(Boolean).join(" · ")));a.appendChild(t);
      var n=atSchool(s,L).length;a.appendChild(el("span","sd-n",n?(n===1?"1 alum":n+" alumni"):""));
      box.appendChild(a);
    });
  }
  $("sdQ").addEventListener("input",function(){filterQ=this.value.trim();paintDir()});

  /* ---------- school page ---------- */
  function sportsFor(s){
    var have={};cur.slides.forEach(function(p){have[p.sport]=(have[p.sport]||0)+1});
    atSchool(s).forEach(function(a){if(a.sport&&!have[a.sport])have[a.sport]=0});
    var list=SPORTS.filter(function(sp){return sp in have});
    return list.length?list:["Basketball","Football"];
  }
  function paintSchool(){
    var s=cur.school;if(!s)return;
    var sports=sportsFor(s);
    var AS=atSchool(s),most=sports.slice().sort(function(x,y){var nx=AS.filter(function(a){return a.sport===x}).length,ny=AS.filter(function(a){return a.sport===y}).length;return ny-nx})[0];
    var sport=cur.sport&&sports.indexOf(cur.sport)>=0?cur.sport:(cur.sport||sports.filter(function(sp){return cur.slides.some(function(p){return p.sport===sp})})[0]||most||sports[0]);
    if(cur.sport&&sports.indexOf(cur.sport)<0)sports.push(cur.sport);
    cur.sport=sport;
    $("spEx").hidden=!s.ex;
    var cr=$("spCrest");cr.classList.remove("has-logo");cr.textContent=initials(s.name);cr.style.background=s.c?s.c[0]:hue(s.name);if(window.ALLogos)ALLogos.applyKey(cr,"school",s.slug);
    $("spName").textContent=s.mascot?s.name.replace(/\s+High School$/i,"")+" "+s.mascot:s.name;
    var meta=$("spMeta");meta.textContent="";
    [[s.city?s.city+", AZ":"",""],[s.conference,"AIA Conference "],[s.region,"Region "],[s.colors,"Colors "]].forEach(function(p){if(!p[0])return;var sp=el("span");if(p[1])sp.appendChild(document.createTextNode(p[1]));sp.appendChild(el("b",null,p[0]));meta.appendChild(sp)});
    if(s.website&&/^https:\/\//.test(s.website)){var w=el("a",null,"School website");w.href=s.website;w.rel="noopener";w.target="_blank";meta.appendChild(w)}
    var tabs=$("spTabs");tabs.textContent="";
    sports.forEach(function(sp){var a=el("a","sp-tab"+(sp===sport?" on":""),sp);a.href="#school/"+encodeURIComponent(s.slug)+"/"+slugify(sp);if(sp===sport)a.setAttribute("aria-current","page");tabs.appendChild(a)});
    var slides=cur.slides.filter(function(p){return p.sport===sport}).sort(function(a,b){return a.season_year-b.season_year});
    paintHero(s,sport,slides);
    paintAlumni(s,sport);
  }

  function paintHero(s,sport,slides){
    stop();
    var stage=$("thStage"),years=$("thYears");stage.textContent="";years.textContent="";
    var team=(s.mascot?s.mascot+" ":"")+sport;
    $("thPlay").hidden=$("thPrev").hidden=$("thNext").hidden=slides.length<2;
    $("thTag").hidden=!(AL.isAdmin&&slides.length&&!slides[0].ex);
    if(!slides.length){
      var e=el("div","th-empty");
      e.appendChild(el("span","eyebrow","Team photos"));e.appendChild(el("h2",null,team));
      e.appendChild(el("p",null,"No "+sport.toLowerCase()+" team photos yet. Coaches, parents and alumni can send one in for each season."));
      var b=el("button","btn primary","Submit a team photo");b.type="button";b.onclick=function(){openPhotoForm(sport)};e.appendChild(b);
      stage.appendChild(e);$("thLive").textContent="";return;
    }
    if(cur.wantYear){var wi=slides.map(function(p){return p.season_year}).indexOf(cur.wantYear);if(wi>=0)cur.idx=wi;if(cur.slides.length||s.ex)cur.wantYear=null}
    cur.idx=Math.min(cur.idx,slides.length-1);cur.shown=slides;
    slides.forEach(function(p,i){
      var f=el("figure","th-slide"+(i===cur.idx?" on":""));f.setAttribute("aria-roledescription","slide");f.setAttribute("aria-label",p.season_year+" season, "+(i+1)+" of "+slides.length);if(i!==cur.idx)f.setAttribute("aria-hidden","true");
      var im=el("img");im.alt=p.caption||(team+" team photo, "+p.season_year+" season");im.loading=Math.abs(i-cur.idx)<=1?"eager":"lazy";im.decoding="async";im.src=p.src;f.appendChild(im);
      if(p.ex)f.appendChild(el("span","example-flag ex","Example photo"));
      var cap=el("figcaption","th-cap");
      cap.appendChild(el("span","th-year num",String(p.season_year)));
      var t=el("div");t.appendChild(el("span","eyebrow",p.season_year+" season"));t.appendChild(el("h2",null,team));
      if(p.caption&&!p.ex)t.appendChild(el("p",null,p.caption));
      if(p.credit)t.appendChild(el("small",null,"Photo: "+p.credit));
      if(p.athletes&&p.athletes.length){var tg=el("small","th-tags");tg.appendChild(document.createTextNode("In this photo: "));
        p.athletes.forEach(function(x,k){if(k)tg.appendChild(document.createTextNode(", "));var l=el("a",null,x.name);l.href="#athlete/"+encodeURIComponent(x.id);tg.appendChild(l)});t.appendChild(tg)}
      if(!p.ex&&window.ALTag){var tb=el("button","th-tagview");tb.type="button";var nPlaced=(p.athletes||[]).filter(function(x){return x.x!=null}).length;
        tb.textContent=nPlaced?"See who's in this photo ("+nPlaced+")":"Tag players in this photo";
        tb.onclick=function(){stop();cur.paused=true;setPlay();ALTag.open(p,{title:p.season_year+" "+team,returnFocus:tb,onChange:function(){cur.wantYear=p.season_year;cur.slug=null;render()}})};t.appendChild(tb);
        im.style.cursor="zoom-in";im.onclick=function(){tb.click()}}
      cap.appendChild(t);f.appendChild(cap);stage.appendChild(f);
      var y=el("button","th-y"+(i===cur.idx?" on":""),String(p.season_year));y.type="button";y.setAttribute("aria-label","Show the "+p.season_year+" team");if(i===cur.idx)y.setAttribute("aria-current","true");
      y.onclick=function(){go(i,slides);cur.paused=true;setPlay()};years.appendChild(y);
    });
    var add=el("button","th-y add","+ Add a season");add.type="button";add.onclick=function(){openPhotoForm(sport)};years.appendChild(add);
    $("thPrev").onclick=function(){go(cur.idx-1,slides)};$("thNext").onclick=function(){go(cur.idx+1,slides)};
    $("thPlay").onclick=function(){cur.paused=!cur.paused;setPlay();if(!cur.paused)start(slides)};
    setPlay();announce(slides);
    if(!cur.paused&&!reduce)start(slides);
  }
  function go(i,slides){
    var n=slides.length;if(!n)return;cur.idx=(i+n)%n;
    var figs=$("thStage").querySelectorAll(".th-slide"),ys=$("thYears").querySelectorAll(".th-y:not(.add)");
    [].forEach.call(figs,function(f,k){var on=k===cur.idx;f.classList.toggle("on",on);if(on)f.removeAttribute("aria-hidden");else f.setAttribute("aria-hidden","true");if(Math.abs(k-cur.idx)<=1){var im=f.querySelector("img");if(im)im.loading="eager"}});
    [].forEach.call(ys,function(y,k){var on=k===cur.idx;y.classList.toggle("on",on);if(on){y.setAttribute("aria-current","true");var c=$("thYears");if(y.offsetLeft<c.scrollLeft||y.offsetLeft+y.offsetWidth>c.scrollLeft+c.clientWidth)c.scrollLeft=y.offsetLeft-c.clientWidth/2+y.offsetWidth/2}else y.removeAttribute("aria-current")});
    announce(slides);
  }
  function announce(slides){var p=slides[cur.idx];$("thLive").textContent=p?p.season_year+" team photo":""}
  function start(slides){stop();if(slides.length<2||reduce||cur.paused)return;cur.timer=setInterval(function(){if(!document.hidden)go(cur.idx+1,slides)},5000)}
  function stop(){if(cur.timer){clearInterval(cur.timer);cur.timer=null}}
  function setPlay(){var b=$("thPlay");b.textContent=cur.paused||reduce?"Play":"Pause";b.setAttribute("aria-label",cur.paused||reduce?"Play the slideshow":"Pause the slideshow")}
  var hero=$("teamHero");
  hero.addEventListener("mouseenter",stop);hero.addEventListener("focusin",stop);
  hero.addEventListener("mouseleave",function(){if(!hero.contains(document.activeElement))resume()});
  hero.addEventListener("focusout",function(e){if(!hero.contains(e.relatedTarget))resume()});
  function resume(){if(cur.paused||!cur.school)return;start(cur.slides.filter(function(p){return p.sport===cur.sport}))}

  function paintAlumni(s,sport){
    var D=window.ALData,L=atSchool(s).filter(function(a){return a.sport===sport});
    var g=$("spGlance");g.textContent="";
    [[L.length,"Alumni on record"],[D?D.inCollege(L):0,"College Athletes"],[D?D.inPros(L):0,"Pros"],[D?D.countAwards(L,"All-State"):0,"All-State honors"]].forEach(function(p){var d=el("div");d.appendChild(el("b","num",String(p[0])));d.appendChild(el("span",null,p[1]));g.appendChild(d)});
    paintPlayers(L,sport);
    $("spAlumniH").textContent=sport+" alumni";
    var box=$("spCards");box.textContent="";
    if(!L.length){box.appendChild(el("p","muted","No "+sport.toLowerCase()+" alumni from this school on record yet. Add them from the Alumni Database."));return}
    L.sort(function(a,b){return (b.gradYear||0)-(a.gradYear||0)}).forEach(function(a){
      var c=el("article","acard"),t=el("div","ath"),nb=el("b"),nl=el("a","ath-link",a.name);nl.href="#athlete/"+encodeURIComponent(a.id);nb.appendChild(nl);t.appendChild(nb);t.appendChild(el("small",null,[a.position,"Class of "+(a.gradYear||"\u2014")].filter(Boolean).join(" \u00b7 ")));c.appendChild(t);
      if(D){c.appendChild(D.collegeCell(a));c.appendChild(D.badgeList(a.awards))}box.appendChild(c);
    });
  }

  /* 3x3 player cards beside the team photos: athletes with a photo first, then honors, college or pro, then newest */
  function paintPlayers(L,sport){
    var box=$("spPlayers");box.textContent="";
    var D=window.ALData,aS=function(a){return (a.awards||[]).filter(function(w){return w.type==="All-State"}).length};
    var rank=function(a){return (a.photoPath?1000:0)+aS(a)*60+((a.awards||[]).length)*15+(a.proTeam?40:0)+(a.college?20:0)};
    var top=L.slice().sort(function(a,b){return rank(b)-rank(a)||(b.gradYear||0)-(a.gradYear||0)||String(a.name).localeCompare(b.name)}).slice(0,9);
    $("spPlH").textContent=sport+" players";
    var all=$("spPlAll");all.hidden=!L.length;all.textContent=L.length>9?"All "+L.length+" alumni \u2193":"All alumni \u2193";
    all.onclick=function(e){e.preventDefault();var h=$("spAlumniH");if(h)h.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"})};
    top.forEach(function(a){
      var c=el("a","spp");c.href="#athlete/"+encodeURIComponent(a.id);c.style.setProperty("--pc",hue(a.name));
      if(a.photoPath&&window.AL&&AL.mediaUrl){var im=new Image();im.alt="";im.loading="lazy";im.decoding="async";im.src=AL.mediaUrl(a.photoPath);c.appendChild(im)}
      else{var ini=el("span","spp-in",String(a.name||"?").split(/\s+/).map(function(w){return w[0]||""}).slice(0,2).join("").toUpperCase());ini.setAttribute("aria-hidden","true");c.appendChild(ini)}
      if(aS(a)){var t0=el("span","spp-as","All-State");c.appendChild(t0)}
      var t=el("span","spp-t");t.appendChild(el("b",null,a.name));
      t.appendChild(el("small",null,[a.gradYear?"Class of "+a.gradYear:"",(window.ALShort?ALShort(a.college):a.college)||(a.proTeam?"Pro":"")].filter(Boolean).join(" \u00b7 ")));c.appendChild(t);
      c.setAttribute("aria-label",a.name+(a.gradYear?", class of "+a.gradYear:"")+(a.college?", "+a.college:"")+". Open profile.");
      box.appendChild(c);
    });
    for(var i=top.length;i<9;i++){
      if(i===top.length){var add=el("button","spp empty add","+ Add an athlete");add.type="button";
        add.onclick=function(){if(D&&D.openForm)D.openForm(null);else location.hash="#athletes"};box.appendChild(add)}
      else{var e=el("span","spp empty");e.setAttribute("aria-hidden","true");box.appendChild(e)}
    }
  }

  /* ---------- tag athletes in a team photo (admins) ---------- */
  $("thTag").onclick=function(){var p=(cur.shown||[])[cur.idx];if(p)openTags(p)};
  function openTags(p){
    stop();cur.paused=true;setPlay();
    var s=cur.school,have={};(p.athletes||[]).forEach(function(x){have[x.id]=1});
    var L=atSchool(s).filter(function(a){return a.sport===p.sport&&!/^ex/.test(String(a.id))});
    function fits(a){return a.gradYear&&p.season_year>=a.gradYear-3&&p.season_year<=a.gradYear}
    L.sort(function(x,y){return (fits(y)-fits(x))||String(x.name).localeCompare(y.name)});
    $("tgTitle").textContent="Who's in the "+p.season_year+" photo?";
    var box=$("tgList");box.textContent="";
    if(!L.length)box.appendChild(el("p","muted","No "+p.sport.toLowerCase()+" alumni from this school in the database yet. Add them in the Alumni Database first."));
    L.forEach(function(a){
      var lb=el("label","tg-row"),cb=el("input");cb.type="checkbox";cb.value=a.id;cb.checked=!!have[a.id];lb.appendChild(cb);
      var t=el("span");t.appendChild(el("b",null,a.name));t.appendChild(el("small",null,"Class of "+(a.gradYear||"\u2014")+(fits(a)?" \u00b7 played that season":"")));lb.appendChild(t);box.appendChild(lb);
    });
    $("tgMsg").textContent="";$("tgDrawer").hidden=false;$("tgDrawer").dataset.photo=p.id;
  }
  function closeTags(){$("tgDrawer").hidden=true}
  $("tgClose").onclick=closeTags;$("tgCancel").onclick=closeTags;
  $("tgDrawer").addEventListener("click",function(e){if(e.target===$("tgDrawer"))closeTags()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("tgDrawer").hidden)closeTags()});
  $("tgForm").addEventListener("submit",function(e){
    e.preventDefault();
    var pid=$("tgDrawer").dataset.photo,p=(cur.shown||[]).filter(function(x){return x.id===pid})[0];if(!p)return;
    var before={};(p.athletes||[]).forEach(function(x){before[x.id]=1});
    var after={};[].forEach.call($("tgList").querySelectorAll("input:checked"),function(c){after[c.value]=1});
    var add=Object.keys(after).filter(function(k){return !before[k]}),rem=Object.keys(before).filter(function(k){return !after[k]});
    $("tgSave").disabled=true;$("tgMsg").className="form-msg";$("tgMsg").textContent="Saving…";
    var jobs=[];
    if(add.length)jobs.push(AL.sb.from("team_photo_athletes").insert(add.map(function(id){return {team_photo_id:pid,athlete_id:id}})));
    if(rem.length)jobs.push(AL.sb.from("team_photo_athletes").delete().eq("team_photo_id",pid).in("athlete_id",rem));
    Promise.all(jobs).then(function(rs){
      $("tgSave").disabled=false;
      if(rs.some(function(r){return r.error})){$("tgMsg").className="form-msg err";$("tgMsg").textContent="Couldn't save the tags. Try again.";return}
      cur.wantYear=p.season_year;cur.slug=null;closeTags();render();
    });
  });

  /* ---------- submit a team photo ---------- */
  var pending=null;
  function pmsg(t,k){var m=$("tpMsg");m.textContent=t;m.className="form-msg"+(k?" "+k:"")}
  function openPhotoForm(sport){
    var s=cur.school;if(!s)return;
    if(!s.ex&&!AL.demo&&!AL.session){AL.openSignIn("Sign in or create an account to send a team photo. Photos are reviewed by a league admin before they appear.");return}
    var sel=$("tpSport");sel.textContent="";SPORTS.forEach(function(sp){var o=document.createElement("option");o.textContent=sp;if(sp===sport)o.selected=true;sel.appendChild(o)});
    $("tpSchool").textContent=s.name;$("tpYear").value="";$("tpCap").value="";$("tpCredit").value="";$("tpFile").value="";$("tpOk").checked=false;pending=null;
    $("tpNote").textContent=AL.isAdmin?"You're an admin, so the photo goes live right away.":"Photos are reviewed by the league before they appear.";
    pmsg(s.ex?"This is an example school, so photos can't be added to it.":"");$("tpSave").disabled=!!s.ex;
    $("tpDrawer").hidden=false;setTimeout(function(){$("tpYear").focus()},30);
  }
  function closePhotoForm(){$("tpDrawer").hidden=true;pending=null}
  $("tpClose").onclick=closePhotoForm;$("tpCancel").onclick=closePhotoForm;
  $("tpDrawer").addEventListener("click",function(e){if(e.target===$("tpDrawer"))closePhotoForm()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("tpDrawer").hidden)closePhotoForm()});
  function shrink(file){
    return new Promise(function(res,rej){
      var url=URL.createObjectURL(file),img=new Image();
      img.onload=function(){var m=2400,w=img.naturalWidth,h=img.naturalHeight,k=Math.min(1,m/Math.max(w,h));var c=document.createElement("canvas");c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(function(b){b?res(b):rej(new Error("resize"))},"image/jpeg",0.86)};
      img.onerror=function(){URL.revokeObjectURL(url);rej(new Error("read"))};img.src=url;
    });
  }
  function uuid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2)}
  $("tpForm").addEventListener("submit",function(e){
    e.preventDefault();
    var s=cur.school,year=parseInt($("tpYear").value,10),file=$("tpFile").files[0],sport=$("tpSport").value;
    if(!s||s.ex)return;
    if(AL.demo||!AL.sb){pmsg("The database isn't connected yet, so photos can't be saved.","err");return}
    if(!(year>=1900&&year<=2100)){pmsg("Add the season year, for example 2019.","err");return}
    if(!file){pmsg("Choose a photo.","err");return}
    if(!$("tpOk").checked){pmsg("Please confirm you have permission to share this photo.","err");return}
    if(!AL.session){AL.openSignIn("Sign in to submit a team photo. Your email isn't shown on the site.");return}
    $("tpSave").disabled=true;pmsg("Preparing photo…");
    var admin=AL.isAdmin,bucket=admin?"media":"inbox";
    var path=(admin?"teams/"+s.slug+"/"+slugify(sport)+"/":AL.session.user.id+"/")+year+"-"+uuid()+".jpg";
    shrink(file).then(function(blob){pmsg("Uploading…");return AL.sb.storage.from(bucket).upload(path,blob,{contentType:"image/jpeg"})})
    .then(function(r){
      if(r.error)throw r.error;
      var payload={school_slug:s.slug,school:s.name,sport:sport,season_year:year,image_path:path,caption:$("tpCap").value.trim(),credit:$("tpCredit").value.trim(),rights_confirmed:true};
      return AL.sb.from("submissions").insert({kind:"team_photo",payload:payload,summary:s.name+" · "+sport+" · "+year,origin:"user",submitted_by:AL.session.user.id}).select("id").single();
    }).then(function(r){
      if(r.error)throw r.error;
      if(!admin)return "queued";
      return AL.sb.rpc("approve_submission",{p_id:r.data.id,p_payload:null}).then(function(x){if(x.error)throw x.error;return "live"});
    }).then(function(state){
      if(state==="live"){pmsg("Added. It's in the slideshow now.","ok");cur.slug=null;render()}
      else pmsg("Thanks! The league will review your photo before it appears.","ok");
      setTimeout(closePhotoForm,1800);
    }).catch(function(err){pmsg(/mime|type/i.test(err&&err.message||"")?"That file type can't be uploaded. Use a JPEG, PNG or WebP photo.":"Couldn't send the photo. Check your connection and try again.","err")})
    .then(function(){$("tpSave").disabled=false});
  });

  (AL.ready&&AL.ready.then?AL.ready:Promise.resolve()).then(loadSchools);
  render();
})();
