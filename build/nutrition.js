/* ---------- Nutrition page (#nutrition) ----------
   A slideshow and a grid of every story tagged "Nutrition". Admins add or tag stories in
   admin.html#stories (or with "Write a nutrition story" here). Until a real story is tagged
   Nutrition, labeled example stories show. */
(function(){
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var EX=[
    {id:"nu1",ex:true,art:"a1",cat:"Alumni spotlight",date:"2026-12-20",tags:["Nutrition"],title:"Eating like an athlete after the last season",summary:"Former players share the simple habits that kept them fueled once team meals and practice schedules ended.",body:"When the season ends, so do the pregame meals, the team dinners and the coach reminding everyone to drink water. Alumni we talked to said the biggest change was structure.\n\nTheir advice was simple: plan meals around the times you train, keep a water bottle within reach, and build plates around vegetables, a lean protein and a whole-grain or starchy side.\n\nThis story shares general experiences, not medical advice. Talk with a doctor or registered dietitian before changing how you eat."},
    {id:"nu2",ex:true,art:"a2",cat:"Events",date:"2026-12-08",tags:["Nutrition","Fitness"],title:"Game-day fueling for alumni games",summary:"What to eat and drink before and after an alumni rivalry game, from the players who still compete.",body:"Alumni games come with the same nerves as the real thing. Players said a familiar meal a few hours before tip-off, water through the day and a snack with carbohydrates and protein afterward helped them feel ready.\n\nEveryone is different, so try new foods on a practice day, not game day.\n\nThis story is general information, not medical advice."},
    {id:"nu3",ex:true,art:"a3",cat:"Community",date:"2026-11-22",tags:["Nutrition"],title:"Team meals, reinvented",summary:"Groups of former teammates are meeting for monthly potlucks that put healthy eating and old friendships on the same table.",body:"Some of the best memories from high school sports happened around a table. Former teammates are bringing that back with monthly potlucks where everyone brings a dish built around whole foods.\n\nWant to start one for your class? Tell us on the Join Us page and we'll help spread the word."}
  ];
  var cur=0,timer=null,paused=false,reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tagged(){var N=window.ALNews;if(!N)return [];return N.list().filter(function(s){return (s.tags||[]).some(function(t){return /^nutrition$/i.test(t)})})}
  function items(){var L=tagged();return L.length?L:EX}
  function fmt(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||"");return m?new Date(+m[1],+m[2]-1,+m[3]).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"}):""}
  function pic(s,box){box.textContent="";if(window.ALNews&&!s.ex)ALNews.picture(s,box);else{var a=el("div","art "+(s.art||"a1"));a.setAttribute("aria-hidden","true");box.appendChild(a)}}
  function open(s){if(s.ex){if(window.ALNews&&ALNews.open)ALNews.open(Object.assign({},s));return}if(window.ALNews)ALNews.open(s)}
  function metaLine(s,box){box.appendChild(el("span","chip","Nutrition"));var d=fmt(s.date);if(d)box.appendChild(el("span",null,d));if(s.ex)box.appendChild(el("span","example-flag","Example"))}
  function paint(){
    var sl=$("nuSlides"),dots=$("nuDots"),grid=$("nuCards");if(!sl)return;
    var L=items(),real=tagged().length>0,top=L.slice(0,6);
    sl.textContent="";dots.textContent="";grid.textContent="";
    top.forEach(function(s,i){
      var f=el("figure","nu-slide");f.setAttribute("aria-roledescription","slide");f.setAttribute("aria-label",(i+1)+" of "+top.length);f.hidden=i!==cur;
      var p=el("div","nu-pic");pic(s,p);f.appendChild(p);
      var b=el("figcaption","nu-body"),m=el("div","smeta");metaLine(s,m);b.appendChild(m);b.appendChild(el("h2",null,s.title));if(s.summary)b.appendChild(el("p",null,s.summary));
      var go=el("button","btn primary","Read Story");go.type="button";go.onclick=function(){open(s)};b.appendChild(go);f.appendChild(b);sl.appendChild(f);
      var d=el("button","dot"+(i===cur?" on":""));d.type="button";d.setAttribute("aria-label","Story "+(i+1)+": "+s.title);d.setAttribute("aria-current",i===cur?"true":"false");d.onclick=function(){show(i);paused=true};dots.appendChild(d);
    });
    $("nuPrev").disabled=$("nuNext").disabled=top.length<2;
    L.forEach(function(s){var c=el("button","ncard");c.type="button";var p=el("div","pic");pic(s,p);c.appendChild(p);
      var t=el("div","txt"),m=el("div","smeta");metaLine(s,m);t.appendChild(m);t.appendChild(el("h3",null,s.title));if(s.summary)t.appendChild(el("p",null,s.summary));c.appendChild(t);c.onclick=function(){open(s)};grid.appendChild(c)});
    $("nuCount").textContent=real?L.length+" "+(L.length===1?"story":"stories"):"";
    var admin=!!(window.AL&&AL.isAdmin);$("nuNote").hidden=real;$("nuNote").textContent=admin?"These are example stories. Tag a story “Nutrition” in admin → Stories, or write one here, and it appears on this page.":"These are example stories. Real nutrition stories appear here as they're published.";
    $("nuWrite").hidden=!admin;
  }
  function show(i){var s=$("nuSlides").children,n=s.length;if(!n)return;cur=(i+n)%n;[].forEach.call(s,function(f,k){f.hidden=k!==cur});[].forEach.call($("nuDots").children,function(d,k){d.classList.toggle("on",k===cur);d.setAttribute("aria-current",k===cur?"true":"false")})}
  function init(){
    if(!$("nuSlides"))return;
    $("nuPrev").onclick=function(){show(cur-1);paused=true};$("nuNext").onclick=function(){show(cur+1);paused=true};
    $("nuShow").addEventListener("keydown",function(e){if(e.key==="ArrowRight"){show(cur+1);paused=true}else if(e.key==="ArrowLeft"){show(cur-1);paused=true}});
    $("nuShow").addEventListener("pointerenter",function(){paused=true});$("nuShow").addEventListener("pointerleave",function(){paused=false});$("nuShow").addEventListener("focusin",function(){paused=true});
    $("nuWrite").onclick=function(){if(window.ALNews&&ALNews.write)ALNews.write()};
    document.addEventListener("al:news",function(){cur=0;paint()});
    if(!reduce)timer=setInterval(function(){if(paused||document.hidden||$("v-nutrition").hidden)return;show(cur+1)},7000);
    paint();if(window.AL&&AL.ready&&AL.ready.then)AL.ready.then(paint);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
