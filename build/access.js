/* ---------- Admin access requests (#access) ----------
   Members request School Admin, Sport Admin or Player Admin (public.request_role).
   A site admin approves in admin.html#access. Approved roles only label uploads in the
   review queue; nothing they upload skips review.
   Deep link: #access/player/<athlete id> or #access/school/<school name> prefills the form. */
(function(){
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var ROLE={school:"School Admin",sport:"Sport Admin",player:"Player Admin"},STATUS={pending:"Waiting for approval",approved:"Approved",rejected:"Not approved",revoked:"Removed"};
  function athletes(){var D=window.ALData;return D&&D.athletes?D.athletes().filter(function(a){return !/^ex/.test(String(a.id))}):[]}
  function label(a){return a.name+" · "+[a.sport,a.school,a.gradYear].filter(Boolean).join(", ")}
  function role(){var r=document.querySelector('input[name="acRole"]:checked');return r?r.value:"school"}
  function sync(){var r=role();$("acSchoolL").hidden=r==="player";$("acSportL").hidden=r!=="sport";$("acPlayerL").hidden=r!=="player"}
  function say(t,k){var m=$("acMsg");m.textContent=t;m.className="form-msg"+(k?" "+k:"")}
  function fillSports(){var s=$("acSport");if(s.options.length>1)return;var seen={};
    athletes().forEach(function(a){if(a.sport)seen[a.sport]=1});
    ["Baseball","Basketball","Cross Country","Football","Golf","Lacrosse","Soccer","Softball","Swimming & Diving","Tennis","Track & Field","Volleyball","Wrestling"].forEach(function(n){seen[n]=1});
    Object.keys(seen).sort().forEach(function(n){s.appendChild(new Option(n,n))})}
  function loadMine(){
    var box=$("acMine"),ul=$("acList");if(!box)return;
    if(!(window.AL&&AL.sb&&AL.session)){box.hidden=true;return}
    AL.sb.from("delegated_roles").select("id,role,status,created_at,schools(name,slug),sport_slug,athlete_id,athletes(name)").order("created_at",{ascending:false}).then(function(r){
      if(r.error||!(r.data||[]).length){box.hidden=true;return}
      ul.textContent="";box.hidden=false;
      r.data.forEach(function(d){var li=el("li");li.appendChild(el("b",null,ROLE[d.role]));
        var what=d.role==="player"?((d.athletes&&d.athletes.name)||"Player"):((d.schools&&d.schools.name)||"School")+(d.role==="sport"&&d.sport_slug?" "+d.sport_slug.replace(/-/g," ").replace(/\b\w/g,function(c){return c.toUpperCase()}):"");
        var link=d.role==="player"&&d.athlete_id?"#athlete/"+encodeURIComponent(d.athlete_id):d.schools&&d.schools.slug?"#school/"+encodeURIComponent(d.schools.slug):null;
        if(link){var a=el("a",null,window.ALShort?ALShort(what):what);a.href=link;li.appendChild(a)}else li.appendChild(document.createTextNode(what));
        li.appendChild(el("span","ac-st "+d.status,STATUS[d.status]||d.status));ul.appendChild(li)});
    });
  }
  function prefill(){
    var h=(location.hash||"").slice(1).split("/");if(h[0]!=="access")return;
    var r=h[1],v=decodeURIComponent(h.slice(2).join("/")||"");
    if(ROLE[r]){var inp=document.querySelector('input[name="acRole"][value="'+r+'"]');if(inp){inp.checked=true;sync()}}
    if(r==="player"&&v){var a=athletes().filter(function(x){return x.id===v})[0];if(a)$("acPlayer").value=label(a)}
    if((r==="school"||r==="sport")&&v)$("acSchool").value=v;
  }
  function gate(){var signed=!!(window.AL&&AL.session);$("acSignin").hidden=signed;$("acGo").disabled=!signed;
    if(signed){var u=AL.session.user,n=u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name);if(n&&!$("acName").value)$("acName").value=n}}
  /* "Request admin access" links on school pages and player profiles */
  function entryLinks(){
    var h=(location.hash||"").slice(1).split("/");
    if(h[0]==="school"&&h[1]){var meta=$("spMeta");if(!meta)return;var l=$("acSchoolLink");
      if(!l){l=el("a","ac-entry");l.id="acSchoolLink";meta.parentNode.appendChild(l)}
      var nm=($("spName")&&$("spName").textContent)||"",sport=h[2]?decodeURIComponent(h[2]).replace(/-/g," ").replace(/\b\w/g,function(c){return c.toUpperCase()}):"";
      l.textContent=sport?"Coach or staff? Request Sport Admin access":"Staff? Request School Admin access";l.href="#access/"+(sport?"sport":"school")+"/"+encodeURIComponent(nm);l.hidden=!nm||!!(window.AL&&AL.isAdmin);l.dataset.sport=sport}
    if(h[0]==="athlete"&&h[1]){var act=$("apActions");if(!act)return;var p=$("acPlayerLink");
      if(!p){p=el("a","ac-entry");p.id="acPlayerLink";p.textContent="Is this you or your child? Request Player Admin access";act.parentNode.insertBefore(p,act.nextSibling)}
      p.href="#access/player/"+h[1];p.hidden=/^ex/.test(h[1])||!!(window.AL&&AL.isAdmin)}
  }
  function init(){
    window.addEventListener("hashchange",function(){setTimeout(entryLinks,400)});setTimeout(entryLinks,1200);
    if(window.AL&&AL.ready&&AL.ready.then)AL.ready.then(function(){setTimeout(entryLinks,600)});
    document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("#acSchoolLink");if(a&&a.dataset.sport){setTimeout(function(){var s=$("acSport");if(s){s.value=a.dataset.sport}},300)}});
    if(!$("acForm"))return;
    [].forEach.call(document.querySelectorAll('input[name="acRole"]'),function(r){r.onchange=sync});sync();fillSports();
    $("acSigninLink").onclick=function(e){e.preventDefault();if(window.AL&&AL.openSignIn)AL.openSignIn("Sign in or create an account to request admin access.")};
    $("acPlayer").addEventListener("input",function(){var q=$("acPlayer").value.trim().toLowerCase(),dl=$("acPlayerList");dl.textContent="";if(q.length<2)return;
      athletes().filter(function(a){return String(a.name).toLowerCase().indexOf(q)>=0}).slice(0,12).forEach(function(a){var o=el("option");o.value=label(a);dl.appendChild(o)})});
    $("acForm").onsubmit=function(e){
      e.preventDefault();if(!(window.AL&&AL.sb&&AL.session)){AL.openSignIn&&AL.openSignIn("Sign in or create an account to request admin access.");return}
      var r=role(),aid=null;
      if(r==="player"){var v=$("acPlayer").value.trim(),a=athletes().filter(function(x){return label(x)===v})[0];if(!a){say("Pick the player from the list as you type.","err");$("acPlayer").focus();return}aid=a.id}
      if(r!=="player"&&!$("acSchool").value.trim()){say("Pick a school from the list as you type.","err");$("acSchool").focus();return}
      if(r==="sport"&&!$("acSport").value){say("Choose a sport.","err");$("acSport").focus();return}
      if($("acName").value.trim().length<2){say("Add your name.","err");$("acName").focus();return}
      if($("acTitle").value.trim().length<2){say("Say how you're connected, for example Athletic Director, Head Coach or Parent.","err");$("acTitle").focus();return}
      $("acGo").disabled=true;say("Sending…");
      AL.sb.rpc("request_role",{p_role:r,p_school:r==="player"?null:$("acSchool").value.trim(),p_sport:r==="sport"?$("acSport").value:null,p_athlete:aid,p_title:$("acTitle").value.trim(),p_name:$("acName").value.trim(),p_note:$("acNote").value.trim()}).then(function(x){
        $("acGo").disabled=false;
        if(x.error){say(/request_role|schema cache|delegated/.test(x.error.message||"")?"Admin access requests aren't open yet. Please try again soon.":x.error.message,"err");return}
        say("Thanks! Your request was sent. A site administrator will review it, and you'll see its status here.","ok");$("acNote").value="";loadMine();
      },function(){$("acGo").disabled=false;say("Couldn't send. Check your connection and try again.","err")});
    };
    gate();loadMine();prefill();
    if(window.AL&&AL.ready&&AL.ready.then)AL.ready.then(function(){gate();loadMine();prefill()});
    window.addEventListener("hashchange",function(){if(location.hash.indexOf("#access")===0){prefill();loadMine()}});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
