/* ---------- Story tags ----------
   Adds a Tags section to the story editor: topic tags (Nutrition, Fitness, Rivalry game…),
   players (athlete profiles) and schools or teams. "Home page" is the slideshow checkbox.
   Shows tags on the story reader; players link to their profiles.
   window.ALStoryTags is used by the story editor (load/read) and reader (show). */
(function(){
  var TOPICS=["Nutrition","Fitness","Rivalry game","Alumni spotlight","College signing","Pro athletes","Recruiting","Fundraising","Events","School news","Community"];
  window.AL_STORY_TOPICS=TOPICS;
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var st={tags:[],athletes:[],schools:[]};
  function athletes(){var D=window.ALData;return D&&D.athletes?D.athletes():[]}
  function byId(id){return athletes().filter(function(a){return a.id===id})[0]}
  function has(list,v){return list.some(function(x){return String(x).toLowerCase()===String(v).toLowerCase()})}

  function build(){
    var f=$("nForm"),anchor=$("nFeatured");if(!f||!anchor||$("nTags"))return;
    var box=el("fieldset","st-box");box.id="nTags";
    var lg=el("legend",null,"Tags");box.appendChild(lg);
    box.appendChild(el("p","st-help","Tags decide where a story appears: Nutrition stories show on the Nutrition page, and tagged players get a link to their profile."));
    var pills=el("div","st-pills");pills.id="stTopics";box.appendChild(pills);
    var ct=el("div","st-add");var ci=el("input");ci.id="stCustom";ci.maxLength=40;ci.placeholder="Add your own tag";ci.setAttribute("aria-label","Add your own tag");
    var cb=el("button","btn small","Add tag");cb.type="button";ct.appendChild(ci);ct.appendChild(cb);box.appendChild(ct);
    cb.onclick=function(){var v=ci.value.trim();if(v&&!has(st.tags,v)){st.tags.push(v);paint()}ci.value="";ci.focus()};
    ci.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();cb.click()}});
    // players
    var pl=el("label","st-lbl");pl.appendChild(document.createTextNode("Players in this story"));
    var pw=el("div","st-add");var pi=el("input");pi.id="stPlayer";pi.setAttribute("list","stPlayerList");pi.placeholder="Type a player's name";pi.autocomplete="off";
    var pb=el("button","btn small","Add player");pb.type="button";pw.appendChild(pi);pw.appendChild(pb);pl.appendChild(pw);box.appendChild(pl);
    var dl=el("datalist");dl.id="stPlayerList";box.appendChild(dl);
    var pc=el("div","st-chips");pc.id="stPlayers";box.appendChild(pc);
    var pm=el("p","st-help");pm.id="stPlayerMsg";pm.hidden=true;box.appendChild(pm);
    pi.addEventListener("input",function(){var q=pi.value.trim().toLowerCase();dl.textContent="";if(q.length<2)return;
      athletes().filter(function(a){return !/^ex/.test(String(a.id))&&String(a.name).toLowerCase().indexOf(q)>=0}).slice(0,12).forEach(function(a){var o=el("option");o.value=a.name+" · "+[a.sport,a.school,a.gradYear].filter(Boolean).join(", ");dl.appendChild(o)})});
    function addPlayer(){var v=pi.value.trim();if(!v)return;var name=v.split(" · ")[0].toLowerCase(),rest=(v.split(" · ")[1]||"").toLowerCase();
      var L=athletes().filter(function(a){return !/^ex/.test(String(a.id))&&String(a.name).toLowerCase()===name});
      if(L.length>1&&rest)L=L.filter(function(a){return [a.sport,a.school,a.gradYear].filter(Boolean).join(", ").toLowerCase()===rest});
      pm.hidden=true;
      if(!L.length){pm.hidden=false;pm.textContent="No athlete on record with that name. Pick one from the list.";return}
      if(!has(st.athletes,L[0].id))st.athletes.push(L[0].id);pi.value="";dl.textContent="";paint()}
    pb.onclick=addPlayer;pi.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addPlayer()}});
    pi.addEventListener("change",function(){if(pi.value.indexOf(" · ")>0)addPlayer()});
    // schools or teams
    var sl=el("label","st-lbl");sl.appendChild(document.createTextNode("Schools or teams"));
    var sw=el("div","st-add");var si=el("input");si.id="stSchool";si.setAttribute("list","schoolList");si.maxLength=60;si.placeholder="High school, college or team";
    var sb=el("button","btn small","Add");sb.type="button";sw.appendChild(si);sw.appendChild(sb);sl.appendChild(sw);box.appendChild(sl);
    var sc=el("div","st-chips");sc.id="stSchools";box.appendChild(sc);
    function addSchool(){var v=si.value.trim();if(v&&!has(st.schools,v)){st.schools.push(v);paint()}si.value=""}
    sb.onclick=addSchool;si.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addSchool()}});
    var home=anchor.closest("label");box.appendChild(el("p","st-help","Home page: use the checkbox below to show this story in the home page slideshow."));
    f.insertBefore(box,home);
  }
  function chip(text,onX,href){var c=el("span","st-chip");if(href){var a=el("a",null,text);a.href=href;c.appendChild(a)}else c.appendChild(document.createTextNode(text));
    if(onX){var x=el("button","st-x","\u00d7");x.type="button";x.setAttribute("aria-label","Remove "+text);x.onclick=onX;c.appendChild(x)}return c}
  function paint(){
    var pills=$("stTopics");if(!pills)return;pills.textContent="";
    TOPICS.concat(st.tags.filter(function(t){return !has(TOPICS,t)})).forEach(function(t){
      var on=has(st.tags,t),b=el("button","st-pill"+(on?" on":""),t);b.type="button";b.setAttribute("aria-pressed",on?"true":"false");
      b.onclick=function(){if(has(st.tags,t))st.tags=st.tags.filter(function(x){return x.toLowerCase()!==t.toLowerCase()});else st.tags.push(t);paint()};pills.appendChild(b)});
    var pc=$("stPlayers");pc.textContent="";st.athletes.forEach(function(id){var a=byId(id);pc.appendChild(chip(a?a.name:"Athlete",function(){st.athletes=st.athletes.filter(function(x){return x!==id});paint()}))});
    var sc=$("stSchools");sc.textContent="";st.schools.forEach(function(n){sc.appendChild(chip(window.ALShort?ALShort(n):n,function(){st.schools=st.schools.filter(function(x){return x!==n});paint()}))});
  }
  window.ALStoryTags={
    topics:TOPICS,
    load:function(s){build();st={tags:((s&&s.tags)||[]).slice(),athletes:((s&&s.tagAthletes)||[]).slice(),schools:((s&&s.tagSchools)||[]).slice()};
      if(!s){var h=(location.hash||"").toLowerCase();if(h.indexOf("#nutrition")===0)st.tags.push("Nutrition");else if(h.indexOf("#fitness")===0)st.tags.push("Fitness");else if(h.indexOf("#rivalry")===0)st.tags.push("Rivalry game")}
      paint()},
    read:function(){return {tags:st.tags.slice(),tagAthletes:st.athletes.slice(),tagSchools:st.schools.slice()}},
    show:function(s,box){
      var t=(s.tags||[]),p=(s.tagAthletes||[]),k=(s.tagSchools||[]);if(!t.length&&!p.length&&!k.length)return;
      var w=el("div","st-read");
      t.forEach(function(x){var href=/^nutrition$/i.test(x)?"#nutrition":/^fitness$/i.test(x)?"#fitness":/^rivalry game$/i.test(x)?"#rivalry":null;w.appendChild(chip(x,null,href))});
      p.forEach(function(id){var a=byId(id);if(a)w.appendChild(chip(a.name,null,"#athlete/"+encodeURIComponent(id)))});
      k.forEach(function(n){w.appendChild(chip(window.ALShort?ALShort(n):n))});
      box.appendChild(w);
      w.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a");if(a){var r=$("rdClose");if(r)r.click()}});
    }
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",build);else build();
})();
