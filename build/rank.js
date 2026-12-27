/* All-Time Top 25: pick a sport and position group, see the community ranking, and build your own ballot.
   #1 earns 25 points, #25 earns 1. Voting needs an account; every pick needs a reason. */
(function(){
  var root=document.getElementById("v-vote");if(!root)return;
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function slug(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}
  function msg(t,k){var m=$("rkMsg");m.textContent=t||"";m.className="rk-msg"+(k?" "+k:"")}
  var ALL="All positions";
  var CATS={
    "Football":[["Quarterbacks",["QB"]],["Running backs",["RB","HB","FB","TB"]],["Wide receivers",["WR"]],["Tight ends",["TE"]],["Offensive line",["OL","OT","OG","T","G","C","LT","RT"]],["Defensive line",["DL","DE","DT","NT"]],["Linebackers",["LB","ILB","OLB","MLB"]],["Defensive backs",["DB","CB","S","FS","SS"]],["Kickers & punters",["K","P","PK","LS"]]],
    "Basketball":[["Guards",["G","PG","SG"]],["Forwards",["F","SF","PF"]],["Centers",["C"]]],
    "Baseball":[["Pitchers",["P","RHP","LHP","SP","RP"]],["Catchers",["C"]],["Infielders",["IF","INF","1B","2B","3B","SS"]],["Outfielders",["OF","LF","CF","RF"]]],
    "Softball":[["Pitchers",["P"]],["Catchers",["C"]],["Infielders",["IF","INF","1B","2B","3B","SS"]],["Outfielders",["OF","LF","CF","RF"]]],
    "Soccer":[["Goalkeepers",["GK"]],["Defenders",["D","DF","CB","FB"]],["Midfielders",["M","MF","CM","DM","AM"]],["Forwards",["F","FW","ST"]]],
    "Volleyball":[["Setters",["S"]],["Hitters",["OH","OPP","MB","RS"]],["Liberos & defensive specialists",["L","DS"]]]
  };
  function cats(sport){return [[ALL,null]].concat(CATS[sport]||[])}
  function fits(a,codes){if(!codes)return true;var t=String(a.position||"").toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);return t.some(function(x){return codes.indexOf(x)>=0})}
  var D=function(){return window.ALData},sb=window.AL&&AL.sb&&!AL.demo?AL.sb:null;
  var pendingHash=null,lastKey=null;
  var state={sport:"Football",cat:"Quarterbacks"},me=null,name=null,banned=false,admin=false,ballot=[],saved=null,dirty=false;

  function sportsList(){var D0=D(),L=D0?D0.athletes():[],n={};L.forEach(function(a){if(a.sport)n[a.sport]=(n[a.sport]||0)+1});return Object.keys(n).sort(function(a,b){return n[b]-n[a]})}
  function pool(){var D0=D(),c=cats(state.sport).filter(function(x){return x[0]===state.cat})[0];var codes=c?c[1]:null;return (D0?D0.athletes():[]).filter(function(a){return a.sport===state.sport&&fits(a,codes)})}
  function byId(id){var D0=D();return (D0?D0.athletes():[]).filter(function(a){return a.id===id})[0]}
  function sub(a){return [a.position,(window.ALShort?ALShort(a.school):a.school),a.gradYear?"Class of "+a.gradYear:""].filter(Boolean).join(" · ")}
  function logoBox(kind,name){var b=el("span","clogo rk-logo",String(name||"?").replace(/\b(high|school|university|college|of|the)\b/gi," ").trim().split(/\s+/).map(function(w){return w[0]||""}).slice(0,3).join("").toUpperCase());b.setAttribute("aria-hidden","true");if(name&&window.ALLogos)ALLogos.apply(b,kind,name);return b}

  /* ---------- picker row: sport and category ---------- */
  function paintPick(){
    var ss=$("rkSport");ss.textContent="";var L=sportsList();if(L.indexOf(state.sport)<0&&L.length)L.unshift(state.sport);
    L.forEach(function(sp){var o=el("option",null,sp);o.value=sp;if(sp===state.sport)o.selected=true;ss.appendChild(o)});
    var tabs=$("rkCats");tabs.textContent="";
    cats(state.sport).forEach(function(c){var b=el("button","aw-tab"+(c[0]===state.cat?" on":""),c[0]);b.type="button";b.setAttribute("aria-pressed",c[0]===state.cat?"true":"false");b.onclick=function(){go(state.sport,c[0])};tabs.appendChild(b)});
    $("rkTitle").textContent=state.sport+" \u2192 Top 25 \u2192 "+state.cat;
  }
  $("rkSport").onchange=function(){var sp=this.value;go(sp,cats(sp)[1]?cats(sp)[1][0]:ALL)};
  function go(sport,cat){
    var h="#vote/"+slug(sport)+"/"+slug(cat);
    if(dirty){pendingHash=h;$("rkLeave").hidden=false;return}
    if(location.hash!==h)location.hash=h;else load(true);
  }
  function fromHash(){
    var p=location.hash.split("/");if(p[0]!=="#vote")return false;
    var sp=sportsList().concat(Object.keys(CATS)).filter(function(s){return slug(s)===p[1]})[0]||state.sport;
    var c=cats(sp).filter(function(x){return slug(x[0])===p[2]})[0];
    state.sport=sp;state.cat=c?c[0]:(cats(sp)[1]?cats(sp)[1][0]:ALL);return true;
  }

  /* ---------- community Top 25 ---------- */
  function paintResults(){
    var box=$("rkList");box.textContent="";
    if(!sb){box.appendChild(el("li","rk-empty","Voting opens once the site's database is connected."));return}
    box.appendChild(el("li","rk-empty","Loading…"));
    Promise.all([sb.rpc("rank_results",{p_sport:state.sport,p_category:state.cat}),sb.rpc("rank_counts")]).then(function(r){
      box.textContent="";
      if(r[0].error){box.appendChild(el("li","rk-empty",/does not exist|schema cache|404/i.test(r[0].error.message||"")?"Voting is being set up. Check back soon.":"Couldn't load the rankings. Try again in a moment."));return}
      var n=((r[1].data||[]).filter(function(x){return x.sport===state.sport&&x.category===state.cat})[0]||{}).ballots||0;
      $("rkVoters").textContent=n?(n===1?"1 fan has voted":n+" fans have voted"):"No votes yet";
      var rows=(r[0].data||[]).map(function(x){x.a=byId(x.athlete_id);return x}).filter(function(x){return x.a});
      if(!rows.length){box.appendChild(el("li","rk-empty","No ballots yet for this list. Be the first: build your Top 25 and say why each pick belongs."));return}
      rows.forEach(function(x,i){
        var li=el("li","rk-row"),btn=el("button","rk-res");btn.type="button";btn.setAttribute("aria-expanded","false");
        btn.appendChild(el("span","rk-n num",String(i+1)));
        btn.appendChild(logoBox("school",x.a.school));
        var t=el("span","rk-who");var nm=el("b",null,x.a.name);t.appendChild(nm);t.appendChild(el("small",null,sub(x.a)));btn.appendChild(t);
        if(x.a.college)btn.appendChild(logoBox("college",x.a.college));else btn.appendChild(el("span","rk-sp"));
        var pts=el("span","rk-pts");pts.appendChild(el("b",null,x.points+" pts"));pts.appendChild(el("small",null,(x.ballots===1?"1 ballot":x.ballots+" ballots")+(x.first_place?" · "+x.first_place+" first":"")));btn.appendChild(pts);
        var why=el("div","rk-why");why.hidden=true;
        btn.onclick=function(){var open=why.hidden;why.hidden=!open;btn.setAttribute("aria-expanded",open?"true":"false");if(open&&!why.children.length)reasons(x.a,why)};
        li.appendChild(btn);li.appendChild(why);box.appendChild(li);
      });
    });
  }
  function reasons(a,box){
    box.appendChild(el("p","muted","Loading why fans picked "+a.name+"…"));
    sb.from("rank_picks").select("rank,reason,ballot_id,rank_ballots!inner(voter_name,sport,category,status,updated_at)").eq("athlete_id",a.id).eq("rank_ballots.sport",state.sport).eq("rank_ballots.category",state.cat).eq("rank_ballots.status","visible").limit(50).then(function(r){
      box.textContent="";
      var L=(r.data||[]).sort(function(x,y){return x.rank-y.rank});
      if(!L.length){box.appendChild(el("p","muted","No reasons yet."));return}
      L.slice(0,8).forEach(function(p){var q=el("blockquote");q.appendChild(el("p",null,p.reason));var c=el("cite",null,p.rank_ballots.voter_name+" ranked "+a.name+" #"+p.rank);q.appendChild(c);
        if(admin){var h=el("button","rt-link danger","Hide this ballot");h.type="button";h.onclick=function(){sb.rpc("rank_moderate",{p_ballot:p.ballot_id,p_hide:true}).then(function(){paintResults()})};q.appendChild(h)}
        box.appendChild(q)});
      if(L.length>8)box.appendChild(el("p","muted","…and "+(L.length-8)+" more."));
      var l=el("a","rk-prof","Open "+a.name+"'s profile \u2192");l.href="#athlete/"+encodeURIComponent(a.id);box.appendChild(l);
    });
  }

  /* ---------- your ballot ---------- */
  function paintGate(){
    var g=$("rkGate");g.textContent="";$("rkBallot").hidden=true;
    if(!sb){return}
    if(!me){g.appendChild(el("p",null,"Sign in to vote. You'll rank up to 25 athletes and say why each one belongs."));var b=el("button","btn primary","Sign in to vote");b.type="button";b.onclick=function(){AL.openSignIn("Sign in to vote in the All-Time Top 25.")};g.appendChild(b);return}
    if(banned){g.appendChild(el("p","rt-banned","This account is banned from voting and Rivalry Talk for breaking the language rules."));return}
    if(!name){
      var f=el("form","rt-name");f.noValidate=true;f.appendChild(el("b",null,"Choose the name shown with your ballot"));
      var lab=el("label",null,"Display name");var inp=el("input");inp.maxLength=30;inp.placeholder="e.g. Coyotes Class of '09";lab.appendChild(inp);f.appendChild(lab);
      var ck=el("label","rt-agree");var cb=el("input");cb.type="checkbox";ck.appendChild(cb);ck.appendChild(document.createTextNode(" I'll keep my reasons clean: no profanity, sexual or NSFW content, or slurs. Violators are banned."));f.appendChild(ck);
      var go=el("button","btn primary small","Continue");go.type="submit";f.appendChild(go);var m=el("p","rt-msg");f.appendChild(m);
      f.onsubmit=function(e){e.preventDefault();if(!cb.checked){m.textContent="Check the box to agree.";m.className="rt-msg err";return}
        sb.rpc("forum_set_name",{p_name:inp.value}).then(function(r){if(r.error){m.textContent=r.error.message;m.className="rt-msg err";return}name=r.data;paintGate()})};
      g.appendChild(f);return;
    }
    $("rkBallot").hidden=false;$("rkWho").textContent="Voting as "+name;paintBallot();
  }
  function loadBallot(){
    saved=null;ballot=[];dirty=false;
    if(!sb||!me){paintGate();return}
    sb.from("rank_ballots").select("id,status,updated_at,rank_picks(rank,athlete_id,reason)").eq("user_id",me).eq("sport",state.sport).eq("category",state.cat).maybeSingle().then(function(r){
      saved=r.data||null;
      if(saved)ballot=(saved.rank_picks||[]).sort(function(a,b){return a.rank-b.rank}).map(function(p){return {id:p.athlete_id,reason:p.reason}});
      paintGate();
      if(saved&&saved.status==="pending")msg("Your Top 25 is waiting for approval. It counts toward the rankings once an admin approves it.");
      else if(saved&&saved.status==="hidden")msg("An admin didn't approve this ballot. You can edit it and send it again.","err");
    });
  }
  function paintBallot(){
    var ol=$("rkMine");ol.textContent="";
    $("rkCount").textContent=ballot.length+" of 25";
    $("rkDel").hidden=!saved;$("rkSave").textContent=saved?"Save changes":"Submit my Top 25";
    if(!ballot.length)ol.appendChild(el("li","rk-empty","Add athletes below, then put them in order."));
    ballot.forEach(function(p,i){
      var a=byId(p.id);if(!a)return;
      var li=el("li","rk-pick"),h=el("div","rk-ph");
      h.appendChild(el("span","rk-n num",String(i+1)));h.appendChild(logoBox("school",a.school));
      var t=el("span","rk-who");t.appendChild(el("b",null,a.name));t.appendChild(el("small",null,sub(a)));h.appendChild(t);
      var tools=el("span","rk-tools");
      var up=el("button","rk-mv","\u2191");up.type="button";up.disabled=i===0;up.setAttribute("aria-label","Move "+a.name+" up");up.onclick=function(){swap(i,i-1)};
      var dn=el("button","rk-mv","\u2193");dn.type="button";dn.disabled=i===ballot.length-1;dn.setAttribute("aria-label","Move "+a.name+" down");dn.onclick=function(){swap(i,i+1)};
      var rm=el("button","rk-mv","\u00d7");rm.type="button";rm.setAttribute("aria-label","Remove "+a.name);rm.onclick=function(){ballot.splice(i,1);dirty=true;paintBallot()};
      tools.appendChild(up);tools.appendChild(dn);tools.appendChild(rm);h.appendChild(tools);li.appendChild(h);
      var lab=el("label","rk-reason");lab.appendChild(document.createTextNode("Why "+a.name+" is Top 25"));
      var ta=el("textarea");ta.rows=2;ta.maxLength=500;ta.value=p.reason||"";ta.placeholder="e.g. Four-year starter, state title in 2009, still holds the school passing record.";
      ta.oninput=function(){p.reason=ta.value;dirty=true;cnt.textContent=ta.value.trim().length+"/500"};
      var cnt=el("small",null,(p.reason||"").trim().length+"/500");lab.appendChild(ta);lab.appendChild(cnt);li.appendChild(lab);
      ol.appendChild(li);
    });
    $("rkAddWrap").hidden=ballot.length>=25;
  }
  function swap(i,j){var t=ballot[i];ballot[i]=ballot[j];ballot[j]=t;dirty=true;paintBallot();var b=$("rkMine").children[j];if(b){var q=b.querySelectorAll(".rk-mv")[j<i?0:1];if(q&&!q.disabled)q.focus()}}
  /* search to add */
  $("rkFind").addEventListener("input",function(){
    var q=this.value.trim().toLowerCase(),box=$("rkHits");box.textContent="";if(q.length<2){box.hidden=true;return}
    var have={};ballot.forEach(function(p){have[p.id]=1});
    var L=pool().filter(function(a){return !have[a.id]&&[a.name,a.school,a.college,a.city].join(" ").toLowerCase().indexOf(q)>=0}).slice(0,8);
    if(!L.length){box.appendChild(el("li","rk-empty","No "+state.sport.toLowerCase()+" athletes in "+state.cat.toLowerCase()+" match. Try another name."))}
    L.forEach(function(a){var li=el("li"),b=el("button","rk-hit");b.type="button";b.appendChild(logoBox("school",a.school));var t=el("span","rk-who");t.appendChild(el("b",null,a.name));t.appendChild(el("small",null,sub(a)));b.appendChild(t);b.appendChild(el("span","rk-addt","+ Add"));
      b.onclick=function(){if(ballot.length>=25)return;ballot.push({id:a.id,reason:""});dirty=true;$("rkFind").value="";box.hidden=true;paintBallot();var last=$("rkMine").lastChild;if(last){var ta=last.querySelector("textarea");if(ta)ta.focus()}};li.appendChild(b);box.appendChild(li)});
    box.hidden=false;
  });
  $("rkSave").onclick=function(){
    if(!ballot.length){msg("Add at least one athlete.","err");return}
    for(var i=0;i<ballot.length;i++){if((ballot[i].reason||"").trim().length<10){msg("Say why #"+(i+1)+" "+byId(ballot[i].id).name+" belongs (at least 10 characters).","err");var ta=$("rkMine").children[i].querySelector("textarea");if(ta)ta.focus();return}}
    var b=this;b.disabled=true;msg("Saving your ballot…");
    sb.rpc("rank_save",{p_sport:state.sport,p_category:state.cat,p_picks:ballot.map(function(p){return {athlete_id:p.id,reason:p.reason.trim()}})}).then(function(r){
      b.disabled=false;
      if(r.error){msg(r.error.message||"Couldn't save your ballot. Try again.","err");return}
      if(!r.data.ok){msg(r.data.banned?"That ballot broke the language rules again. This account is now banned from voting and Rivalry Talk.":"One of your reasons uses language that isn't allowed (profanity, sexual or NSFW content, or slurs). Please rewrite it."+(r.data.left?" "+(r.data.left===1?"One more blocked post":r.data.left+" more blocked posts")+" in 24 hours and this account will be banned.":""),"err");if(r.data.banned){banned=true;paintGate()}return}
      dirty=false;saved={id:r.data.id,status:r.data.pending?"pending":"visible"};msg(r.data.pending?"Thanks! Your Top 25 was sent for review. It counts toward the rankings once an admin approves it.":"Your Top 25 is in. Thanks for voting!","ok");paintBallot();paintResults();
    });
  };
  $("rkDel").onclick=function(){
    var c=$("rkDelC");if(c.hidden){c.hidden=false;return}
  };
  $("rkDelYes").onclick=function(){sb.rpc("rank_delete",{p_sport:state.sport,p_category:state.cat}).then(function(){$("rkDelC").hidden=true;msg("Your ballot was removed.","ok");loadBallot();paintResults()})};
  $("rkDelNo").onclick=function(){$("rkDelC").hidden=true};
  $("rkLeaveYes").onclick=function(){dirty=false;$("rkLeave").hidden=true;if(pendingHash)location.hash=pendingHash;paintPick()};
  $("rkLeaveNo").onclick=function(){$("rkLeave").hidden=true;paintPick()};

  function meta(){var D0=D();$("rkEx").hidden=!(D0&&D0.usingExamples&&D0.usingExamples());var n=pool().length;$("rkPool").textContent=n===1?"1 athlete in this list":n+" athletes in this list"}
  function load(force){
    if(!fromHash())return;
    var k=state.sport+"|"+state.cat;
    if(!force&&k===lastKey){paintPick();paintResults();meta();if(!dirty)paintGate();return}
    lastKey=k;
    paintPick();msg("");$("rkDelC").hidden=true;
    meta();paintResults();loadBallot();
  }
  function who(){
    if(!sb)return Promise.resolve();
    return AL.ready.then(function(){
      me=AL.session&&AL.session.user?AL.session.user.id:null;admin=AL.isAdmin===true;if(!me)return;
      return Promise.all([sb.from("forum_names").select("display_name").eq("user_id",me).maybeSingle(),sb.from("forum_bans").select("user_id").eq("user_id",me).maybeSingle()]).then(function(r){name=r[0].data?r[0].data.display_name:null;banned=!!r[1].data});
    }).catch(function(){});
  }
  var ready=who();
  function onRoute(){if(location.hash.split("/")[0]==="#vote"){if(location.hash==="#vote"){history.replaceState(null,"","#vote/"+slug(state.sport)+"/"+slug(state.cat))}ready.then(load)}}
  window.addEventListener("hashchange",function(){if(dirty&&location.hash.split("/")[0]==="#vote"&&location.hash!=="#vote/"+slug(state.sport)+"/"+slug(state.cat)){/* category changed from the address bar: keep their work */dirty=false}onRoute()});
  document.addEventListener("al:data",function(){if(location.hash.split("/")[0]==="#vote")ready.then(load)});
  window.addEventListener("beforeunload",function(e){if(dirty&&location.hash.split("/")[0]==="#vote"){e.preventDefault();e.returnValue=""}});
  onRoute();
})();
