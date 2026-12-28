/* ---------- Schedule page (#schedule): events for every sport, each with a collapsible list of games ----------
   Data: schedule_events + schedule_games. Public events show to everyone who can view the site;
   private events show only to admins. Admins add and edit events in admin.html#schedule.
   Until any real event exists, example events show (marked "Example"). */
(function(){
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
  var MS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function hue(s){var h=0;s=String(s||"");for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return "hsl("+(h%360)+" 55% 42%)"}
  function d(s){var p=String(s).split("-");return new Date(+p[0],+p[1]-1,+p[2])}
  function today(){var t=new Date();return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0")}
  function fmtDate(s){var x=d(s);return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][x.getDay()]+", "+MS[x.getMonth()]+" "+x.getDate()}
  function fmtTime(t){if(!t)return "TBA";var p=String(t).split(":"),h=+p[0],m=p[1]||"00";return ((h%12)||12)+":"+m+" "+(h<12?"AM":"PM")}
  function range(a,b){if(!b||a===b)return fmtDate(a);var x=d(a),y=d(b);return x.getMonth()===y.getMonth()&&x.getFullYear()===y.getFullYear()?MS[x.getMonth()]+" "+x.getDate()+"–"+y.getDate():MS[x.getMonth()]+" "+x.getDate()+" – "+MS[y.getMonth()]+" "+y.getDate()}
  function safeLink(u){return typeof u==="string"&&/^(https:\/\/[^\s<>"]+|mailto:[^\s<>"@]+@[^\s<>"]+)$/.test(u)?u:""}
  function add(n){var t=new Date();t.setDate(t.getDate()+n);return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0")}

  var EXAMPLES=[
    {id:"ex1",example:true,sport:"Basketball",kind:"Rivalry",title:"Valley Rivalry Night",contact_name:"Alumni League",contact_url:"#contact",notes:"Doors open one hour before the first game.",games:[
      {game_date:add(9),game_time:"17:30",location:"Coyote Gym",team_a:"Moon Valley Alumni (Women)",team_b:"Thunderbird Alumni (Women)",label:"Women's game"},
      {game_date:add(9),game_time:"19:00",location:"Coyote Gym",team_a:"Moon Valley Alumni",team_b:"Thunderbird Alumni",label:"Men's game"}]},
    {id:"ex2",example:true,sport:"Football",kind:"Alumni game",title:"East Valley Alumni Bowl",contact_name:"Event desk",contact_url:"#contact",games:[
      {game_date:add(24),game_time:"18:00",location:"Hamilton Stadium",team_a:"Chandler Alumni",team_b:"Hamilton Alumni"}]},
    {id:"ex3",example:true,sport:"Soccer",kind:"Tournament",title:"Desert Cup Alumni Tournament",contact_name:"Tournament director",contact_url:"#contact",notes:"Pool play Saturday, finals Sunday.",games:[
      {game_date:add(38),game_time:"08:00",location:"Reach 11 Sports Complex, Field 1",team_a:"Brophy Alumni",team_b:"Xavier Alumni",label:"Pool A"},
      {game_date:add(38),game_time:"10:00",location:"Reach 11 Sports Complex, Field 2",team_a:"Desert Vista Alumni",team_b:"Mountain Pointe Alumni",label:"Pool B"},
      {game_date:add(39),game_time:"13:00",location:"Reach 11 Sports Complex, Field 1",team_a:"Pool A winner",team_b:"Pool B winner",label:"Final"}]},
    {id:"ex4",example:true,sport:"Baseball",kind:"Alumni game",title:"Spring Alumni Classic",contact_name:"Baseball booster club",contact_url:"#contact",games:[
      {game_date:add(55),game_time:"11:00",location:"Phoenix Municipal Stadium",team_a:"Mesa Alumni",team_b:"Mountain View Alumni"}]},
    {id:"ex5",example:true,sport:"Volleyball",kind:"Fundraiser",title:"Dig Pink Alumni Match",contact_name:"Volleyball program",contact_url:"#fundraiser",games:[
      {game_date:add(70),game_time:"18:30",location:"Main Gym",team_a:"Perry Alumni",team_b:"Hamilton Alumni"}]},
    {id:"ex6",example:true,sport:"Track & Field",kind:"Fitness",title:"Alumni Mile & 5K",contact_name:"Fitness community",contact_url:"#fitness",notes:"Open to all ages and paces.",games:[
      {game_date:add(84),game_time:"07:00",location:"Tempe Town Lake",label:"Alumni mile"},
      {game_date:add(84),game_time:"07:45",location:"Tempe Town Lake",label:"5K run and walk"}]}
  ];
  var events=EXAMPLES,real=false,open={};

  function first(e){return (e.games||[])[0]||{}}
  function lastDate(e){var g=e.games||[];return g.length?g[g.length-1].game_date:null}
  function prep(list){list.forEach(function(e){(e.games||[]).sort(function(a,b){return (a.game_date+(a.game_time||"99")).localeCompare(b.game_date+(b.game_time||"99"))||(a.sort||0)-(b.sort||0)})});
    return list.filter(function(e){return (e.games||[]).length}).sort(function(a,b){return (first(a).game_date+(first(a).game_time||"")).localeCompare(first(b).game_date+(first(b).game_time||""))})}

  function fillFilters(){
    var ys={},ss={},y=$("scYear"),s=$("scSport"),cy=new Date().getFullYear();ys[cy]=1;
    events.forEach(function(e){ss[e.sport]=1;(e.games||[]).forEach(function(g){ys[d(g.game_date).getFullYear()]=1})});
    var t=today(),up=[];events.forEach(function(e){(e.games||[]).forEach(function(g){if(g.game_date>=t)up.push(g.game_date)})});up.sort();
    var keepY=(y.dataset.touched&&y.value)||(up.length?String(d(up[0]).getFullYear()):String(cy)),keepS=s.value;
    y.textContent="";Object.keys(ys).sort().forEach(function(k){var o=el("option",null,k);o.value=k;y.appendChild(o)});y.value=ys[keepY]?keepY:String(cy);
    s.textContent="";s.appendChild(new Option("All sports",""));Object.keys(ss).sort().forEach(function(k){s.appendChild(new Option(k,k))});s.value=ss[keepS]?keepS:"";
    var m=$("scMonth");if(m.options.length<2)MON.forEach(function(n,i){m.appendChild(new Option(n,String(i+1)))});
  }
  function matches(e){
    var y=+$("scYear").value,sp=$("scSport").value,mo=$("scMonth").value,q=$("scQ").value.trim().toLowerCase(),past=$("scPast").checked,t=today();
    if(sp&&e.sport!==sp)return false;
    var gs=(e.games||[]).filter(function(g){var x=d(g.game_date);return x.getFullYear()===y&&(!mo||x.getMonth()+1===+mo)});
    if(!gs.length)return false;
    if(!past&&(lastDate(e)||"")<t)return false;
    if(q&&[e.title,e.sport,e.kind,e.contact_name,e.notes].concat((e.games||[]).map(function(g){return [g.location,g.team_a,g.team_b,g.label].join(" ")})).join(" ").toLowerCase().indexOf(q)<0)return false;
    return true;
  }
  function paint(){
    var body=$("scBody");if(!body)return;body.textContent="";
    var admin=!!(window.AL&&AL.isAdmin),t=today();
    $("scAdmin").hidden=!admin;
    var note=$("scNote");note.hidden=real&&!admin;
    note.textContent=real?(admin?"You're seeing public and private events. Private events are visible only to admins.":""):"These are example events. Real games appear here as soon as an admin adds them"+(admin?" in admin → Schedule.":".");
    var L=events.filter(matches);
    $("scEmpty").hidden=!!L.length;$("scTable").hidden=!L.length;
    L.forEach(function(e){
      var f=first(e),ld=lastDate(e),past=(ld||"")<t,tr=el("tr","sc-ev"+(past?" past":""));
      var c1=el("td"),sp=el("span","sc-sport");var dot=el("i");dot.style.setProperty("--sc",hue(e.sport));sp.appendChild(dot);sp.appendChild(document.createTextNode(e.sport));c1.appendChild(sp);tr.appendChild(c1);
      var c2=el("td","sc-date",range(f.game_date,ld));var yr=d(f.game_date).getFullYear();if(yr!==new Date().getFullYear()){c2.appendChild(el("small",null,String(yr)))}tr.appendChild(c2);
      tr.appendChild(el("td","sc-time",fmtTime(f.game_time)));
      var c4=el("td"),n=(e.games||[]).length,gid="scg-"+e.id;
      var b=el("button","sc-tog");b.type="button";b.setAttribute("aria-expanded",open[e.id]?"true":"false");b.setAttribute("aria-controls",gid);
      var tt=el("b",null,e.title);if(e.kind&&e.kind!=="Event")tt.appendChild(el("span","sc-tag kind",e.kind));if(e.visibility==="private")tt.appendChild(el("span","sc-tag priv","Private"));if(e.example)tt.appendChild(el("span","sc-tag ex","Example"));
      b.appendChild(tt);b.appendChild(el("span",null,(open[e.id]?"Hide ":"Show ")+(n===1?"game details":n+" games")));
      c4.appendChild(b);tr.appendChild(c4);
      var c5=el("td","sc-contact"),lk=e.example?e.contact_url:safeLink(e.contact_url);
      if(lk){var a=el("a",null,e.contact_name||(lk.indexOf("mailto:")===0?"Email":"Contact"));a.href=lk;if(/^https:/.test(lk)){a.target="_blank";a.rel="noopener noreferrer"}else if(lk.charAt(0)==="#")a.classList.add("in");c5.appendChild(a);
        if(lk.indexOf("mailto:")===0)c5.appendChild(el("small",null,lk.slice(7)));}
      else if(e.contact_name)c5.textContent=e.contact_name;else c5.appendChild(el("small",null,"—"));
      tr.appendChild(c5);body.appendChild(tr);
      var gr=el("tr","sc-games");gr.id=gid;gr.hidden=!open[e.id];var gd=el("td");gd.colSpan=5;
      var st=el("table","sc-sub"),th=el("thead"),hr=el("tr");["Date","Time","Location","Matchup"].forEach(function(x){var h=el("th",null,x);h.scope="col";hr.appendChild(h)});th.appendChild(hr);st.appendChild(th);
      var tb=el("tbody");(e.games||[]).forEach(function(g){var r=el("tr");r.appendChild(el("td",null,fmtDate(g.game_date)));r.appendChild(el("td",null,fmtTime(g.game_time)));r.appendChild(el("td",null,g.location||"TBA"));
        var m=el("td","sc-vs");if(g.team_a||g.team_b){m.appendChild(document.createTextNode(g.team_a||"TBA"));m.appendChild(el("em",null,"vs."));m.appendChild(document.createTextNode(g.team_b||"TBA"))}else m.textContent=g.label||"—";
        if(g.label&&(g.team_a||g.team_b))m.appendChild(el("span","sc-lbl",g.label));r.appendChild(m);tb.appendChild(r)});
      st.appendChild(tb);gd.appendChild(st);if(e.notes)gd.appendChild(el("p","sc-notes",e.notes));gr.appendChild(gd);body.appendChild(gr);
      b.onclick=function(){open[e.id]=!open[e.id];b.setAttribute("aria-expanded",open[e.id]?"true":"false");gr.hidden=!open[e.id];b.lastChild.textContent=(open[e.id]?"Hide ":"Show ")+(n===1?"game details":n+" games")};
    });
  }
  function load(){
    if(!(window.AL&&AL.sb&&!AL.demo))return;
    AL.sb.from("schedule_events").select("id,sport,title,kind,contact_name,contact_url,notes,visibility,schedule_games(game_date,game_time,location,team_a,team_b,label,sort)").limit(1000).then(function(r){
      if(r.error)return;var L=prep((r.data||[]).map(function(e){e.games=e.schedule_games||[];return e}));
      if(L.length){events=L;real=true}else{events=prep(EXAMPLES.slice());real=false}
      fillFilters();paint();
    },function(){});
  }
  function init(){
    if(!$("scBody"))return;
    events=prep(EXAMPLES.slice());fillFilters();
    ["scYear","scSport","scMonth","scPast"].forEach(function(id){$(id).onchange=function(){if(id==="scYear")$("scYear").dataset.touched="1";paint()}});$("scQ").addEventListener("input",paint);
    paint();load();
    if(window.AL&&AL.ready&&AL.ready.then)AL.ready.then(function(){paint();load()});
    window.addEventListener("hashchange",function(){if(location.hash.split("/")[0]==="#schedule")load()});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
