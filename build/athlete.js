/* ---------- Athlete profile: bio, photo gallery and team photos ---------- */
(function(){
  "use strict";
  var $=function(id){return document.getElementById(id)};
  /* long paragraphs show their first ~200 characters with a Read more toggle */
  var CLAMP=200,clampId=0;
  function clampPara(tag,text){
    var p=el(tag,"ap-par");text=String(text||"").trim();
    if(text.length<=CLAMP+40){p.textContent=text;return p}
    var cut=text.lastIndexOf(" ",CLAMP);if(cut<CLAMP*0.6)cut=CLAMP;
    var short=text.slice(0,cut).replace(/[\s,;:.\u2013\u2014-]+$/,"")+"\u2026",id="apMore"+(++clampId);
    var body=el("span","ap-par-text",short);body.id=id;p.appendChild(body);
    var b=el("button","ap-more","Read more");b.type="button";b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls",id);
    b.onclick=function(){var open=b.getAttribute("aria-expanded")!=="true";body.textContent=open?text:short;b.textContent=open?"Show less":"Read more";b.setAttribute("aria-expanded",open?"true":"false")};
    p.appendChild(document.createTextNode(" "));p.appendChild(b);return p;
  }
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
  var AL=window.AL||{demo:true};
  function slugify(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}
  function initials(n){var w=String(n||"").trim().split(/\s+/);return ((w[0]||"?")[0]+(w.length>1?w[w.length-1][0]:"")).toUpperCase()}
  function uuid(){return crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2)}
  function real(a){return a&&!AL.demo&&AL.sb&&!/^ex/.test(String(a.id))}
  var MAXV=50*1024*1024;
  function embedFor(u){
    var m;u=String(u||"");
    if((m=/^https:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)([\w-]{6,20})/.exec(u))||(m=/^https:\/\/youtu\.be\/([\w-]{6,20})/.exec(u)))return {kind:"YouTube",src:"https://www.youtube-nocookie.com/embed/"+m[1]+"?rel=0"};
    if((m=/^https:\/\/(?:www\.)?vimeo\.com\/(\d{5,12})/.exec(u)))return {kind:"Vimeo",src:"https://player.vimeo.com/video/"+m[1]};
    if(/^https:\/\/(?:www\.)?hudl\.com\//.test(u))return {kind:"Hudl",src:null};
    return {kind:"Video link",src:null};
  }
  function photosOnly(){return cur.photos.filter(function(p){return (p.media_type||"photo")==="photo"})}
  var cur={id:null,a:null,photos:[],teams:[],box:0,loading:null};

  function find(id){var L=window.ALData?window.ALData.athletes():[];for(var i=0;i<L.length;i++)if(String(L[i].id)===id)return L[i];return null}
  function parse(){var p=(location.hash||"").slice(1).split("/");return p[0]==="athlete"&&p[1]?decodeURIComponent(p[1]):null}

  function render(){
    var id=parse();if(!id)return;
    var a=find(id);
    if(!a){$("apName").textContent=window.ALData?"Athlete not found":"Loading…";["apMeta","apCollege","apBadges","apBio","apGallery","apTeams"].forEach(function(k){$(k).textContent=""});$("apEx").hidden=true;$("apActions").hidden=true;return}
    var changed=cur.id!==id;cur.id=id;cur.a=a;
    paintHead(a);
    if(changed){cur.photos=[];cur.teams=[];load(a)}
    paintGallery();paintTeams();
  }
  window.addEventListener("hashchange",function(){cur.id=null;render()});   // always fetch fresh photos and tags when a profile opens
  document.addEventListener("al:data",function(){if(parse())render()});

  function load(a){
    cur.loading=a.id;
    if(!real(a)){paintGallery();paintTeams();return}
    AL.sb.from("athlete_photos").select("id,media_type,image_path,video_url,caption,credit,sort,created_at").eq("athlete_id",a.id).order("sort").order("created_at").then(function(r){
      if(cur.loading!==a.id)return;cur.photos=(r&&r.data)||[];paintGallery();paintHead(a);
    });
    if(!a.school_slug||!a.sport){cur.teams=[];paintTeams();return}
    AL.sb.from("team_slides").select("*").eq("school_slug",a.school_slug).eq("sport_slug",slugify(a.sport)).order("season_year").then(function(r){
      if(cur.loading!==a.id)return;
      var gy=a.gradYear||0;
      cur.teams=((r&&r.data)||[]).filter(function(p){
        var tagged=(p.athletes||[]).some(function(x){return String(x.id)===String(a.id)});
        p.tagged=tagged;return tagged||(gy&&p.season_year>=gy-3&&p.season_year<=gy);
      });
      paintTeams();
    });
  }

  /* college and pro teams side by side: logo (or initials) with the name next to it */
  var ORG_COLORS=["#13336B","#7A2E2A","#3F7D5C","#5B3E8C","#B8632A","#1F5F7A","#6B4E16","#8A2D5E"];
  function orgChip(kind,name,sub){
    var L=window.ALLogos,inf=L&&L.info?L.info(kind,name):null,shown=kind==="pro"&&inf&&inf.name?inf.name:name;
    var chip=el("div","ap-org"),h=0;for(var i=0;i<name.length;i++)h=(h*31+name.charCodeAt(i))>>>0;
    var mark=el("span","clogo ap-org-mark",initials(shown).slice(0,3));mark.style.background=ORG_COLORS[h%ORG_COLORS.length];mark.setAttribute("aria-hidden","true");
    if(inf&&inf.src&&L.fill)L.fill(mark,inf.src);
    var t=el("div","ap-org-t");t.appendChild(el("b",null,(window.ALShort?ALShort(shown):shown)));var pl=inf&&inf.place;if(pl||sub)t.appendChild(el("small",null,pl||sub));
    chip.appendChild(mark);chip.appendChild(t);return chip;
  }
  function orgRow(a){
    var row=el("div","ap-orgs"),lvl=a.collegeLevel&&!/^(Pro|Professional|College \(level not listed\)|Not playing in college)$/.test(a.collegeLevel)?a.collegeLevel:"";
    String(a.college||"").split(/\s*;\s*/).filter(Boolean).forEach(function(n){row.appendChild(orgChip("college",n,lvl?"College \u00b7 "+lvl:"College"))});
    String(a.proTeam||"").split(/\s*;\s*/).filter(Boolean).forEach(function(n){row.appendChild(orgChip("pro",n,"Pro"))});
    return row.children.length?row:null;
  }
  function paintHead(a){
    var D=window.ALData;
    $("apEx").hidden=!/^ex/.test(String(a.id));
    $("apEyebrow").textContent=[a.sport,a.position].filter(Boolean).join(" \u00b7 ");
    $("apName").textContent=a.name;
    if(window.AL&&AL.isAdmin&&!/^ex/.test(String(a.id))&&window.ALFeature){
      var on=!!a.featuredAt,st=el("button","ap-star"+(on?" on":""));st.type="button";st.innerHTML=(window.ALStarSvg||"")+"<span></span>";
      st.lastChild.textContent=on?"In Spotlight":"Add to Spotlight";st.setAttribute("aria-pressed",on?"true":"false");st.title=on?"Remove from the home page Spotlight":"Feature on the home page Spotlight";
      st.onclick=function(){st.disabled=true;window.ALFeature(a,!on).then(function(){paintHead(a)},function(err){st.disabled=false;st.lastChild.textContent=err.message})};
      $("apName").appendChild(st);
    }
    var m=$("apMeta");m.textContent="";
    if(a.school){var s=a.school_slug?el("a",null,(window.ALShort?ALShort(a.school):a.school)):el("b",null,(window.ALShort?ALShort(a.school):a.school));if(a.school_slug)s.href="#school/"+encodeURIComponent(a.school_slug)+"/"+slugify(a.sport);m.appendChild(s)}
    if(a.city)m.appendChild(el("span",null,a.city+", AZ"));
    if(a.gradYear)m.appendChild(el("span",null,"Class of "+a.gradYear));
    var c=$("apCollege");c.textContent="";var orgs=orgRow(a);if(orgs)c.appendChild(orgs);else if(D)c.appendChild(D.collegeCell(a));
    var b=$("apBadges");b.textContent="";if(D)b.appendChild(D.badgeList(a.awards));
    var vt=$("apVitals");vt.textContent="";
    if(a.heightIn){var d1=el("div");d1.appendChild(el("b",null,Math.floor(a.heightIn/12)+"\u2032"+(a.heightIn%12)+"\u2033"));d1.appendChild(el("span",null,"Height"));vt.appendChild(d1)}
    if(a.weightLb){var d2=el("div");d2.appendChild(el("b",null,String(a.weightLb)));d2.appendChild(el("span",null,"Weight (lb)"));vt.appendChild(d2)}
    vt.hidden=!vt.children.length;
    var so=$("apSocials");so.textContent="";var NAMES={instagram:"Instagram",x:"X",tiktok:"TikTok",youtube:"YouTube",hudl:"Hudl",facebook:"Facebook",website:"Website"};
    Object.keys(NAMES).forEach(function(k){var u=a.socials&&a.socials[k];if(!u||!/^https:\/\//.test(u))return;var l=el("a",null,NAMES[k]);l.href=u;l.target="_blank";l.rel="noopener noreferrer nofollow ugc";so.appendChild(l)});
    so.hidden=!so.children.length;
    var ph=$("apPhoto");ph.textContent="";
    var first=photosOnly()[0],main=first&&AL.mediaUrl(first.image_path)||(a.photoPath&&AL.mediaUrl(a.photoPath));
    if(main){var im=el("img");im.src=main;im.alt=a.name;ph.appendChild(im);ph.onclick=function(){if(first)openBox(cur.photos.indexOf(first))};ph.classList.add("has")}
    var mt=$("apMainTools");if(!mt){mt=el("span","ap-main-tools");mt.id="apMainTools";$("apActions").appendChild(mt)}
    mt.textContent="";mt.hidden=!(AL.isAdmin&&first);
    if(AL.isAdmin&&first){var rmm=el("button","btn small ghost","Remove main photo");rmm.type="button";rmm.onclick=function(){if(confirm("Remove "+a.name+"'s main photo? The next photo becomes the main one."))removePhoto(first)};mt.appendChild(rmm)}
    else{ph.appendChild(el("span",null,initials(a.name)));ph.onclick=null;ph.classList.remove("has");ph.classList.remove("from-team");ph.removeAttribute("role");ph.removeAttribute("tabindex");ph.setAttribute("aria-hidden","true");setTimeout(paintCrops,0)}
    var bio=$("apBio");bio.textContent="";
    if(a.bio)String(a.bio).split(/\n{2,}/).forEach(function(par){par=par.trim();if(par)bio.appendChild(clampPara("p",par))});
    else bio.appendChild(el("p","muted",real(a)?"No bio yet.":"Bios appear here once athletes are added to the database."));
    /* Accolades (right of About): honors on record, high school accolades, draft, international */
    var acc=$("apAccs");if(acc){acc.textContent="";
      var W=(a.awards||[]).slice().sort(function(x,y){return (y.year||0)-(x.year||0)});
      if(W.length){var ul=el("ul","ap-acc-list");W.forEach(function(w){var li=el("li");
        li.appendChild(el("b",null,w.note||[w.team,w.type].filter(Boolean).join(" ")));
        var meta=[w.year?String(w.year):"",w.note&&w.type?w.type+(w.team&&!/1st Team|First Team|2nd Team|3rd Team/i.test(w.note)?" · "+w.team:""):""].filter(Boolean).join(" · ");
        if(meta)li.appendChild(el("small",null,meta));ul.appendChild(li)});acc.appendChild(ul)}
      [["High school accolades",a.hsAccolades],["Draft",a.draft],["Olympic / international",a.international]].forEach(function(x){if(!x[1])return;var d=el("div","ap-acc");d.appendChild(el("b",null,x[0]));
        var parts=String(x[1]).split(/\s*;\s*/).filter(Boolean);
        if(parts.length>1){var l=el("ul","ap-acc-items");parts.forEach(function(p){l.appendChild(el("li",null,p))});d.appendChild(l)}else d.appendChild(clampPara("p",x[1]));acc.appendChild(d)});
      /* Read more, like About: show the first 3 honors/blocks, the rest on request */
      var units=[].slice.call(acc.querySelectorAll(".ap-acc-list>li")).concat([].slice.call(acc.querySelectorAll(":scope>.ap-acc"))),SHOWN=3;
      if(units.length>SHOWN){var extra=units.slice(SHOWN);extra.forEach(function(u){u.hidden=true});
        var ul0=acc.querySelector(".ap-acc-list");if(ul0&&!ul0.querySelector("li:not([hidden])"))ul0.hidden=true;
        var mb=el("button","ap-more","Read more");mb.type="button";mb.setAttribute("aria-expanded","false");mb.setAttribute("aria-controls","apAccs");
        mb.onclick=function(){var open=mb.getAttribute("aria-expanded")!=="true";extra.forEach(function(u){u.hidden=!open});if(ul0)ul0.hidden=false;mb.textContent=open?"Show less":"Read more";mb.setAttribute("aria-expanded",open?"true":"false")};
        var wrapMore=el("p","ap-acc-more");wrapMore.appendChild(mb);acc.appendChild(wrapMore)}
      $("apRecord").hidden=!acc.children.length;}
    /* Sources: bottom of the profile, admins only */
    var srcs=(a.sources||[]).filter(function(u){return /^https:\/\//.test(u)}),ul2=$("apSrcs");ul2.textContent="";
    srcs.slice(0,12).forEach(function(u){var li=el("li"),l=el("a",null,u.replace(/^https:\/\/(www\.)?/,"").replace(/\/$/,""));l.href=u;l.target="_blank";l.rel="noopener noreferrer nofollow";li.appendChild(l);ul2.appendChild(li)});
    $("apVerify").textContent=a.verification?"Record based on: "+a.verification+".":"";
    $("apNotes").textContent=a.recordNotes||"";
    $("apSources").hidden=!(AL.isAdmin&&(srcs.length||a.verification||a.recordNotes));
    $("apActions").hidden=!real(a);
  }

  function paintGallery(){
    var g=$("apGallery");g.textContent="";var a=cur.a;if(!a)return;
    var main=photosOnly()[0],rest=cur.photos.filter(function(p){return p!==main});   // the main photo shows once, at the top of the profile
    var np=photosOnly().length-(main?1:0),nv=cur.photos.length-photosOnly().length;
    $("apPhotoCount").textContent=[np?np+(np===1?" photo":" photos"):"",nv?nv+(nv===1?" video":" videos"):""].filter(Boolean).join(" \u00b7 ");
    if(!rest.length){g.appendChild(el("p","muted",main?"No more photos or videos yet. Add game, signing-day or college photos, highlight videos or YouTube links.":real(a)?"No photos or videos yet. Add game, signing-day or college photos, highlight videos or YouTube links.":"Photos and videos appear here once athletes are added to the database."));return}
    cur.photos.forEach(function(p,i){
      if(p===main)return;
      var t=p.media_type||"photo";
      var f=el("figure","ap-tile"),btn=el("button","ap-open");btn.type="button";btn.setAttribute("aria-label","Open "+(t==="photo"?"photo":"video")+" "+(i+1)+(p.caption?": "+p.caption:""));
      if(t==="photo"){var im=el("img");im.loading="lazy";im.src=AL.mediaUrl(p.image_path);im.alt=p.caption||a.name;btn.appendChild(im)}
      else if(t==="video"){var vd=el("video");vd.preload="metadata";vd.muted=true;vd.playsInline=true;vd.src=AL.mediaUrl(p.image_path)+"#t=0.5";btn.appendChild(vd);btn.appendChild(el("span","ap-play","\u25B6"))}
      else{var e=embedFor(p.video_url),lt=el("span","ap-linktile");lt.appendChild(el("span",null,"\u25B6 "+e.kind));lt.appendChild(el("small",null,e.src?"Plays here":"Opens on "+e.kind));btn.appendChild(lt)}
      btn.onclick=function(){openBox(i)};f.appendChild(btn);
      if(p.caption)f.appendChild(el("figcaption",null,p.caption));
      if(AL.isAdmin){
        var tools=el("div","ap-tools");
        if(t==="photo"||i>0){var mk=el("button","btn small",t==="photo"?"Make main photo":"Move to front");mk.type="button";mk.onclick=function(){setMain(p)};tools.appendChild(mk)}
        var rm=el("button","btn small ghost","Remove");rm.type="button";rm.onclick=function(){if(confirm("Remove this "+(t==="photo"?"photo":"video")+" from "+a.name+"'s profile?"))removePhoto(p)};tools.appendChild(rm);
        f.appendChild(tools);
      }
      g.appendChild(f);
    });
  }
  function setMain(p){
    var min=Math.min.apply(null,cur.photos.map(function(x){return x.sort||0}));
    AL.sb.from("athlete_photos").update({sort:min-1}).eq("id",p.id).then(function(r){if(!r.error){cur.id=null;render()}});
  }
  function removePhoto(p){
    AL.sb.from("athlete_photos").delete().eq("id",p.id).then(function(r){
      if(r.error)return;if(p.image_path)AL.sb.storage.from("media").remove([p.image_path]);cur.id=null;render();
    });
  }

  /* ---------- the player cut out of tagged team photos ---------- */
  function spotted(a){
    return (cur.teams||[]).map(function(t){var me=(t.athletes||[]).filter(function(x){return String(x.id)===String(a.id)&&x.x!=null&&x.y!=null})[0];return me?{t:t,x:me.x,y:me.y}:null})
      .filter(Boolean).sort(function(m,n){return n.t.season_year-m.t.season_year});
  }
  function cropEl(src,x,y,size,zoom){
    var c=el("span","ap-crop");c.style.width=c.style.height=size+"px";var im=el("img");im.alt="";im.decoding="async";im.draggable=false;
    im.onload=function(){var W=size*zoom,H=W*im.naturalHeight/Math.max(1,im.naturalWidth);
      im.style.width=W+"px";im.style.height=H+"px";
      im.style.left=Math.min(0,Math.max(size-W,size/2-x*W))+"px";im.style.top=Math.min(0,Math.max(size-H,size/2-y*H))+"px";im.style.opacity=1};
    im.src=src;c.appendChild(im);return c;
  }
  function openSpot(s,a,from){if(window.ALTag)ALTag.open(s.t,{highlight:a.id,title:s.t.season_year+" "+(a.school||"")+" "+(s.t.sport||""),link:"#school/"+encodeURIComponent(s.t.school_slug)+"/"+s.t.sport_slug+"/"+s.t.season_year,returnFocus:from,onChange:function(){paintTeams()}})}
  function paintCrops(){
    var a=cur.a,box=$("apCrops");if(!box||!a)return;box.textContent="";
    var L=real(a)?spotted(a):[];box.hidden=!L.length;
    if(L.length){
      box.appendChild(el("span","ap-crops-h","Seen in team photos"));var row=el("div","ap-crops-row");
      L.slice(0,6).forEach(function(s){var b=el("button","ap-crop-btn");b.type="button";b.appendChild(cropEl(AL.mediaUrl(s.t.image_path),s.x,s.y,84,6));
        b.appendChild(el("small",null,s.t.season_year+" team"));b.setAttribute("aria-label","Open the "+s.t.season_year+" team photo with "+a.name+" highlighted");b.onclick=function(){openSpot(s,a,b)};row.appendChild(b)});
      box.appendChild(row);
    }
    var ph=$("apPhoto");
    if(ph&&!ph.querySelector("img")&&L.length){var s=L[0];ph.textContent="";ph.classList.add("has","from-team");
      var size=Math.round(ph.getBoundingClientRect().width)||180;ph.appendChild(cropEl(AL.mediaUrl(s.t.image_path),s.x,s.y,size,5));
      var tg=el("span","ap-photo-tag","From "+s.t.season_year+" team photo");ph.appendChild(tg);ph.onclick=function(){openSpot(s,a,ph)};ph.setAttribute("aria-hidden","false");ph.setAttribute("role","button");ph.tabIndex=0;ph.setAttribute("aria-label","Open the "+s.t.season_year+" team photo with "+a.name+" highlighted")}
  }
  function paintTeams(){
    paintCrops();
    var box=$("apTeams");box.textContent="";var a=cur.a;if(!a)return;
    $("apTeamsNote").textContent=a.school&&a.gradYear?"Team photos from "+(window.ALShort?ALShort(a.school):a.school)+" "+(a.sport||"")+" during "+(a.gradYear-3)+"\u2013"+a.gradYear+", and any photo this athlete is tagged in.":"";
    if(!real(a)){box.appendChild(el("p","muted","Team photos appear here once schools add them."));return}
    if(!a.school_slug){box.appendChild(el("p","muted","This athlete's school isn't linked to a school page yet, so team photos can't be matched."));return}
    if(!cur.teams.length){var p=el("p","muted","No team photos from these seasons yet. ");var l=el("a",null,"Add one on the school page");l.href="#school/"+encodeURIComponent(a.school_slug)+"/"+slugify(a.sport);p.appendChild(l);box.appendChild(p);return}
    cur.teams.slice().reverse().forEach(function(t){
      var c=el("a","ap-team");c.href="#school/"+encodeURIComponent(t.school_slug)+"/"+t.sport_slug+"/"+t.season_year;
      var im=el("img");im.loading="lazy";im.src=AL.mediaUrl(t.image_path);im.alt=(t.caption||t.sport+" team, "+t.season_year+" season");c.appendChild(im);
      var cap=el("span","ap-team-cap");cap.appendChild(el("b","num",String(t.season_year)));cap.appendChild(el("span",null,t.tagged?"In this photo":"Team photo"));c.appendChild(cap);
      if(window.ALTag)c.onclick=function(e){e.preventDefault();ALTag.open(t,{highlight:a.id,title:t.season_year+" "+(a.school||"")+" "+(t.sport||""),link:c.href,returnFocus:c,
        onChange:function(p){t.tagged=(p.athletes||[]).some(function(x){return String(x.id)===String(a.id)});paintTeams()}})};
      c.setAttribute("aria-label",t.season_year+" team photo"+(t.tagged?", "+a.name+" is in this photo":"")+". Opens the photo with player tags.");
      box.appendChild(c);
    });
  }

  /* ---------- lightbox ---------- */
  function openBox(i){
    var p=cur.photos[i];if(!p)return;
    var e=(p.media_type==="link")?embedFor(p.video_url):null;
    if(e&&!e.src){window.open(p.video_url,"_blank","noopener");return}
    cur.box=i;paintBox();$("apBox").hidden=false;$("apBoxClose").focus();
  }
  function closeBox(){$("apBox").hidden=true;$("apStage").textContent=""}
  function paintBox(){
    var p=cur.photos[cur.box];if(!p)return;
    var st=$("apStage");st.textContent="";var t=p.media_type||"photo";
    if(t==="photo"){var im=el("img");im.src=AL.mediaUrl(p.image_path);im.alt=p.caption||(cur.a?cur.a.name:"");st.appendChild(im)}
    else if(t==="video"){var v=el("video");v.controls=true;v.playsInline=true;v.preload="metadata";v.src=AL.mediaUrl(p.image_path);st.appendChild(v)}
    else{var e=embedFor(p.video_url);
      if(e.src){var f=el("iframe");f.src=e.src;f.title=(p.caption||"Video")+" ("+e.kind+")";f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";st.appendChild(f)}
      else{var l=el("a","btn primary","Open on "+e.kind);l.href=p.video_url;l.target="_blank";l.rel="noopener noreferrer nofollow";st.appendChild(l)}}
    $("apBoxCap").textContent=[p.caption,p.credit?"Photo: "+p.credit:""].filter(Boolean).join(" \u00b7 ");
    $("apBoxN").textContent=(cur.box+1)+" / "+cur.photos.length;
    $("apBoxPrev").hidden=$("apBoxNext").hidden=cur.photos.length<2;
  }
  function step(d){var n=cur.photos.length;if(!n)return;
    for(var k=1;k<=n;k++){var j=(cur.box+d*k+n*k)%n,q=cur.photos[j];if(q.media_type!=="link"||embedFor(q.video_url).src){cur.box=j;break}}
    paintBox()}
  $("apBoxClose").onclick=closeBox;$("apBoxPrev").onclick=function(){step(-1)};$("apBoxNext").onclick=function(){step(1)};
  $("apBox").addEventListener("click",function(e){if(e.target===$("apBox"))closeBox()});
  document.addEventListener("keydown",function(e){
    if($("apBox").hidden)return;
    if(e.key==="Escape")closeBox();else if(e.key==="ArrowLeft")step(-1);else if(e.key==="ArrowRight")step(1);
  });

  /* ---------- edit and add photos ---------- */
  $("apEdit").onclick=function(){if(cur.a&&window.ALData&&window.ALData.openForm)window.ALData.openForm(cur.a)};
  function pmsg(t,k){var m=$("apMsg");m.textContent=t;m.className="form-msg"+(k?" "+k:"")}
  $("apAdd").onclick=function(){
    var a=cur.a;if(!real(a))return;
    if(!AL.session){AL.openSignIn("Sign in or create an account to add photos. Photos are reviewed by a league admin before they appear.");return}
    $("apFiles").value="";$("apLink").value="";$("apCap").value="";$("apCredit").value="";$("apOk").checked=false;
    $("apWho").textContent=a.name;$("apNote").textContent=AL.isAdmin?"You're an admin, so they go live right away.":"Everything is reviewed by the league before it appears.";
    pmsg("");$("apDrawer").hidden=false;setTimeout(function(){$("apFiles").focus()},30);
  };
  function closeDrawer(){$("apDrawer").hidden=true}
  $("apClose").onclick=closeDrawer;$("apCancel").onclick=closeDrawer;
  $("apDrawer").addEventListener("click",function(e){if(e.target===$("apDrawer"))closeDrawer()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("apDrawer").hidden)closeDrawer()});
  function shrink(file){
    return new Promise(function(res,rej){
      var url=URL.createObjectURL(file),img=new Image();
      img.onload=function(){var m=2400,w=img.naturalWidth,h=img.naturalHeight,k=Math.min(1,m/Math.max(w,h));var c=document.createElement("canvas");c.width=Math.round(w*k);c.height=Math.round(h*k);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(function(b){b?res(b):rej(new Error("resize"))},"image/jpeg",0.86)};
      img.onerror=function(){URL.revokeObjectURL(url);rej(new Error("read"))};img.src=url;
    });
  }
  $("apForm").addEventListener("submit",function(e){
    e.preventDefault();
    var a=cur.a,files=[].slice.call($("apFiles").files||[]),link=$("apLink").value.trim();
    if(!real(a))return;
    if(!files.length&&!link){pmsg("Choose photos or videos, or paste a video link.","err");return}
    if(files.length>12){pmsg("Add up to 12 files at a time.","err");return}
    if(link&&!/^https:\/\/[^\s<>"]+$/.test(link)){pmsg("Video links must start with https://","err");return}
    var big=files.filter(function(f){return /^video\//.test(f.type)&&f.size>MAXV})[0];
    if(big){pmsg(big.name+" is over 50 MB. Trim it, or upload it to YouTube and paste the link instead.","err");return}
    var odd=files.filter(function(f){return !/^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime))$/.test(f.type)})[0];
    if(odd){pmsg(odd.name+" isn't a supported type. Use JPEG, PNG or WebP photos, or MP4, WebM or MOV videos.","err");return}
    if(!$("apOk").checked){pmsg("Please confirm you have permission to share these.","err");return}
    var admin=AL.isAdmin,cap=$("apCap").value.trim(),credit=$("apCredit").value.trim(),done=0,failed=0;
    var base=cur.photos.length?Math.max.apply(null,cur.photos.map(function(x){return x.sort||0}))+1:0;
    $("apSave").disabled=true;
    var chain=Promise.resolve();
    var total=files.length+(link?1:0);
    files.forEach(function(file,i){
      chain=chain.then(function(){
        pmsg("Uploading "+(i+1)+" of "+files.length+"…");
        var isVid=/^video\//.test(file.type),ext=isVid?(file.type==="video/webm"?"webm":file.type==="video/quicktime"?"mov":"mp4"):"jpg";
        var path=(admin?"athletes/"+a.id+"/":AL.session.user.id+"/")+uuid()+"."+ext;
        return (isVid?Promise.resolve(file):shrink(file)).then(function(blob){return AL.sb.storage.from(admin?"media":"inbox").upload(path,blob,{contentType:isVid?file.type:"image/jpeg"})})
          .then(function(r){
            if(r.error)throw r.error;
            var type=isVid?"video":"photo";
            if(admin)return AL.sb.from("athlete_photos").insert({athlete_id:a.id,media_type:type,image_path:path,caption:cap||null,credit:credit||null,sort:base+i,created_by:AL.session.user.id});
            return AL.sb.from("submissions").insert({kind:"athlete_photo",target_id:a.id,payload:{athlete_id:a.id,athlete:a.name,media_type:type,image_path:path,caption:cap,credit:credit,rights_confirmed:true},
              summary:a.name+" · "+type,origin:"user",submitted_by:AL.session.user.id});
          }).then(function(r){if(r&&r.error)throw r.error;done++}).catch(function(){failed++});
      });
    });
    if(link)chain=chain.then(function(){
      var q=admin?AL.sb.from("athlete_photos").insert({athlete_id:a.id,media_type:"link",video_url:link,caption:cap||null,credit:credit||null,sort:base+files.length,created_by:AL.session.user.id}):
        AL.sb.from("submissions").insert({kind:"athlete_photo",target_id:a.id,payload:{athlete_id:a.id,athlete:a.name,media_type:"link",video_url:link,caption:cap,credit:credit,rights_confirmed:true},
          summary:a.name+" · video link",origin:"user",submitted_by:AL.session.user.id});
      return q.then(function(r){if(r.error)throw r.error;done++}).catch(function(){failed++});
    });
    chain.then(function(){
      $("apSave").disabled=false;
      if(!done){pmsg("Couldn't upload those. Check the files and your connection, and try again.","err");return}
      pmsg((admin?"Added "+done+" of "+total+".":"Thanks! "+done+" sent to the league for review.")+(failed?" "+failed+" couldn't be uploaded.":""),failed?"err":"ok");
      if(admin){cur.id=null;render();if(AL.refresh)AL.refresh("athletes")}
      if(!failed)setTimeout(closeDrawer,1800);
    });
  });

  render();
})();
