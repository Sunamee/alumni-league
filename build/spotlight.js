/* ---------- Home page Spotlight: 8x8 grid of starred athletes under the Game Day ad ----------
   Admins turn the star on or off on a player's profile (or on a card here).
   Until any athlete is starred, the grid shows the most decorated athletes on record. */
(function(){
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var MAX=64;
  function hue(s){var h=0;s=String(s||"");for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return "hsl("+(h%360)+" 38% 30%)"}
  function aS(a){return (a.awards||[]).filter(function(w){return w.type==="All-State"}).length}
  function score(a){return (a.photoPath?1000:0)+aS(a)*60+(a.awards||[]).length*15+(a.proTeam?40:0)+(a.college?20:0)}
  function short(x){return window.ALShort?ALShort(x):x}
  var STAR='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
  window.ALStarSvg=STAR;

  /* turn a star on or off; resolves with the new featuredAt (or null) */
  window.ALFeature=function(a,on){
    if(!window.AL||!AL.sb||!AL.isAdmin)return Promise.reject(new Error("Only admins can feature athletes."));
    return AL.sb.rpc("set_featured",{p_id:a.id,p_on:!!on}).then(function(r){
      if(r.error)throw new Error(/set_featured|schema cache/.test(r.error.message||"")?"The Spotlight is still being set up.":r.error.message);
      a.featuredAt=r.data||null;
      if(AL.refresh)AL.refresh("athletes");
      paint();document.dispatchEvent(new Event("al:spotlight"));
      return a.featuredAt;
    });
  };

  var showAll=false;
  function paint(){
    var box=$("spotGrid");if(!box)return;
    var D=window.ALData,L=D&&D.athletes?D.athletes():[];
    var admin=!!(window.AL&&AL.isAdmin);
    var starred=L.filter(function(a){return a.featuredAt}).sort(function(x,y){return String(y.featuredAt).localeCompare(String(x.featuredAt))}).slice(0,MAX);
    var picks=starred.length?starred:L.slice().sort(function(x,y){return score(y)-score(x)||String(x.name).localeCompare(y.name)}).slice(0,MAX);
    var note=$("spotNote");
    note.textContent=admin?(starred.length?starred.length+" of "+MAX+" spots starred. Tap a star to remove an athlete, or star athletes on their profiles.":"No athletes starred yet, so the most decorated athletes show here. Star athletes on their profiles to choose who appears."):"";
    note.hidden=!admin;
    box.textContent="";
    var narrow=window.matchMedia&&matchMedia("(max-width: 700px)").matches,limit=narrow&&!showAll?16:MAX;
    picks.slice(0,limit).forEach(function(a){
      var c=el("a","spp spot");c.href="#athlete/"+encodeURIComponent(a.id);c.style.setProperty("--pc",hue(a.name));
      if(a.photoPath&&window.AL&&AL.mediaUrl){var im=new Image();im.alt="";im.loading="lazy";im.decoding="async";im.src=AL.mediaUrl(a.photoPath);c.appendChild(im)}
      else{var ini=el("span","spp-in",String(a.name||"?").split(/\s+/).map(function(w){return w[0]||""}).slice(0,2).join("").toUpperCase());ini.setAttribute("aria-hidden","true");c.appendChild(ini)}
      if(aS(a))c.appendChild(el("span","spp-as","All-State"));
      var t=el("span","spp-t");t.appendChild(el("b",null,a.name));
      t.appendChild(el("small",null,[a.sport,a.gradYear?"\u2019"+String(a.gradYear).slice(-2):""].filter(Boolean).join(" \u00b7 ")));
      var where=short(a.college)||(a.proTeam?short(a.proTeam):"")||short(a.school);if(where)t.appendChild(el("small",null,where));
      c.appendChild(t);
      c.setAttribute("aria-label",a.name+", "+[a.sport,a.gradYear?"class of "+a.gradYear:"",a.school].filter(Boolean).join(", ")+". Open profile.");
      if(admin&&!/^ex/.test(String(a.id))){
        var on=!!a.featuredAt,s=el("button","spot-star"+(on?" on":""));s.type="button";s.innerHTML=STAR;
        s.setAttribute("aria-pressed",on?"true":"false");s.setAttribute("aria-label",(on?"Remove ":"Feature ")+a.name+(on?" from":" in")+" the Spotlight");s.title=on?"Remove from Spotlight":"Feature in Spotlight";
        s.onclick=function(e){e.preventDefault();e.stopPropagation();s.disabled=true;window.ALFeature(a,!on).catch(function(err){s.disabled=false;note.hidden=false;note.textContent=err.message})};
        c.appendChild(s);
      }
      box.appendChild(c);
    });
    var more=$("spotMore");more.hidden=!(narrow&&picks.length>16);more.textContent=showAll?"Show fewer":"Show all "+picks.length;
    $("spotSec").hidden=!picks.length;
  }
  function init(){
    if(!$("spotGrid"))return;
    $("spotMore").onclick=function(){showAll=!showAll;paint()};
    document.addEventListener("al:data",paint);
    if(window.AL&&AL.ready&&AL.ready.then)AL.ready.then(paint);
    window.addEventListener("resize",function(){clearTimeout(init.t);init.t=setTimeout(paint,200)});
    paint();setTimeout(paint,1500);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
