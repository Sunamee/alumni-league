/* Rivalry games. Admins add them on admin.html > Rivalry games (table rivalry_games).
   Used by: the home page's Upcoming Events (next 3), the Rivalry Games page's grid (next 10)
   and its matchup banner, which steps through the upcoming games with left/right arrows.
   With no upcoming games in the database, labeled example games are shown. */
(function(){
  var EXAMPLES=[
    {date:"2027-01-16",time:"1:00 PM",doors:"12:00 PM",title:"The Copper Cup Alumni Classic",kicker:"Alumni day game · Fundraiser for both schools",venue:"Coyote Gym, Cholla Springs HS",home:{name:"Cholla Springs Coyotes",city:"Gilbert",abbr:"CS"},away:{name:"Agave Ridge Roadrunners",city:"Chandler",abbr:"AR"}},
    {date:"2027-01-30",time:"6:30 PM",title:"Mesquite Rivalry Basketball",home:{name:"Mesquite Flats"},away:{name:"Dry Wash"}},
    {date:"2027-02-13",time:"10:00 AM",title:"Saguaro Bowl Alumni Flag Football",home:{name:"Sonoran Vista"},away:{name:"Red Butte"}},
    {date:"2027-02-27",time:"7:00 PM",title:"Canal Cup Alumni Volleyball",home:{name:"Canal Park"},away:{name:"Ironwood Heights"}},
    {date:"2027-03-06",time:"11:00 AM",title:"Desert Diamond Alumni Softball Game",home:{name:"Palo Verde Ridge"},away:{name:"Quartz Hill"}},
    {date:"2027-03-20",time:"5:00 PM",title:"Monsoon Classic Alumni Soccer",home:{name:"Agave Ridge"},away:{name:"Sonoran Vista"}},
    {date:"2027-04-03",time:"12:00 PM",title:"Old Pueblo Alumni Baseball",home:{name:"Dry Wash"},away:{name:"Canal Park"}},
    {date:"2027-04-17",time:"6:00 PM",title:"Copper State Alumni Hoops",home:{name:"Red Butte"},away:{name:"Mesquite Flats"}},
    {date:"2027-05-01",time:"9:00 AM",title:"Mogollon Rim Alumni Relays",home:{name:"Ironwood Heights"},away:{name:"Quartz Hill"}},
    {date:"2027-05-15",time:"7:30 PM",title:"Desert Night Alumni Lacrosse",home:{name:"Cholla Springs"},away:{name:"Palo Verde Ridge"}}
  ].map(function(e){e.example=true;return e});
  window.ALRivalryExamples=EXAMPLES;   // the Schedule page shows these same examples
  var games=EXAMPLES,cur=0,SHOW=3;
  var MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function $(id){return document.getElementById(id)}
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function today(){return new Date().toLocaleDateString("en-CA",{timeZone:"America/Phoenix"})}
  function fmt(d,o){return new Date(d+"T12:00:00Z").toLocaleDateString("en-US",Object.assign({timeZone:"UTC"},o))}
  function abbr(s){return (s.abbr||s.name.split(/\s+/).filter(function(w){return /^[A-Za-z]/.test(w)}).slice(0,2).map(function(w){return w[0]}).join("")).toUpperCase()}
  function match(e){return e.home.name+" vs. "+e.away.name}
  function upcoming(){var t=today();return games.filter(function(e){return e.date>=t}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0})}
  function cal(e,cls){var d=e.date.split("-"),c=el("span",cls||"ev-cal");c.setAttribute("aria-hidden","true");c.appendChild(el("small",null,MON[+d[1]-1]));c.appendChild(el("b",null,String(+d[2])));return c}

  /* home page left column */
  function paintHome(list){
    var box=$("evList");if(!box)return;box.textContent="";
    if(!list.length){box.appendChild(el("p","ev-none","The next rivalry game will be posted here."));return}
    list.slice(0,SHOW).forEach(function(e){
      var li=el("li"),a=el("a","ev");a.href="#rivalry";a.appendChild(cal(e));a.appendChild(el("b","ev-t",e.title));
      a.setAttribute("aria-label",e.title+", "+fmt(e.date,{weekday:"long",month:"long",day:"numeric"})+". Opens the Rivalry Games page.");
      a.addEventListener("click",function(){show(list.indexOf(e))});
      li.appendChild(a);box.appendChild(li);
    });
    var ex=$("evEx");if(ex)ex.hidden=!list.slice(0,SHOW).some(function(e){return e.example});
  }
  /* Rivalry Games page: next 10, 5 across; a card shows that game in the banner */
  function paintGrid(list){
    var g=$("rvEvents");if(!g)return;g.textContent="";
    if(!list.length){g.appendChild(el("li","ev-none","The next rivalry game will be posted here."));return}
    list.slice(0,10).forEach(function(e){
      var li=el("li"),b=el("button","rv-ev");b.type="button";b.appendChild(cal(e,"ev-cal rv-cal"));
      var tx=el("span","rv-tx");tx.appendChild(el("b","rv-t",e.title));tx.appendChild(el("span","rv-m",match(e)));
      var w=el("span","rv-when"),dd=el("time",null,fmt(e.date,{weekday:"short",month:"short",day:"numeric",year:"numeric"}));dd.dateTime=e.date;w.appendChild(dd);if(e.time)w.appendChild(el("span","rv-time",e.time));
      tx.appendChild(w);b.appendChild(tx);b.setAttribute("aria-label","Show "+e.title+" in the matchup banner");
      b.onclick=function(){show(list.indexOf(e));var h=document.querySelector(".rival-hero");if(h){h.scrollIntoView({behavior:"smooth",block:"start"});try{h.focus({preventScroll:true})}catch(_){}}};
      li.appendChild(b);
      if(e.ticket){var tk=el("a","rv-tk","Tickets");tk.href=e.ticket;tk.target="_blank";tk.rel="noopener noreferrer";tk.setAttribute("aria-label","Buy tickets for "+e.title+" (opens the ticket seller in a new tab)");li.appendChild(tk);li.classList.add("has-tk")}
      g.appendChild(li);
    });
    var ex=$("rvEvEx");if(ex)ex.hidden=!list.slice(0,10).some(function(e){return e.example});
  }
  /* the matchup banner */
  function side(box,s,home){
    if(!box)return;box.textContent="";
    var m=el("div","mono",abbr(s));box.appendChild(m);
    if(window.ALLogos)try{ALLogos.apply(m,"school",s.name)}catch(_){}
    box.appendChild(el("h2",null,(window.ALShort?ALShort(s.name):s.name)));
    box.appendChild(el("span",null,[s.city,home?"Home":"Away"].filter(Boolean).join(" · ")));
  }
  function show(i){
    var list=upcoming();if(!list.length)return;
    cur=((i%list.length)+list.length)%list.length;var e=list[cur],h=document.querySelector(".rival-hero");if(!h)return;
    var k=h.querySelector(".kicker");if(k)k.textContent=e.kicker||(e.sport?e.sport+" · Alumni rivalry game":"Alumni rivalry game");
    var t=h.querySelector("h1");if(t)t.textContent=e.title;
    var sides=h.querySelectorAll(".matchup .side");side(sides[0],e.home,true);side(sides[1],e.away,false);
    var gi=h.querySelector(".gameinfo");if(gi){gi.textContent="";
      gi.appendChild(el("span",null,fmt(e.date,{weekday:"long",month:"long",day:"numeric",year:"numeric"})));
      var tm=[e.doors?"Doors "+e.doors:"",e.time?"Start "+e.time:""].filter(Boolean).join(" · ");if(tm)gi.appendChild(el("span",null,tm));
      if(e.venue)gi.appendChild(el("span",null,e.venue));}
    var bt=$("rvBuy");if(!bt){bt=el("a","btn primary rv-buy");bt.id="rvBuy";bt.target="_blank";bt.rel="noopener noreferrer";
      bt.innerHTML='<span>Buy tickets</span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      var gi2=h.querySelector(".gameinfo");if(gi2)gi2.parentNode.insertBefore(bt,gi2.nextSibling);else h.appendChild(bt)}
    bt.hidden=!e.ticket;if(e.ticket){bt.href=e.ticket;bt.setAttribute("aria-label","Buy tickets for "+e.title+" (opens the ticket seller in a new tab)")}else bt.removeAttribute("href");
    var n=$("rvCount");if(n)n.textContent=(cur+1)+" / "+list.length;
    var one=list.length<2;["rvPrev","rvNext"].forEach(function(id){var b=$(id);if(b)b.hidden=one});
    var f=$("rvHeroEx");if(f)f.hidden=!e.example;
    h.setAttribute("aria-label",e.title+", game "+(cur+1)+" of "+list.length);
  }
  function paint(){var list=upcoming();paintHome(list);paintGrid(list);show(cur)}
  function wire(){
    var h=document.querySelector(".rival-hero");if(!h||$("rvPrev"))return;
    h.setAttribute("role","region");h.setAttribute("aria-roledescription","carousel");h.tabIndex=-1;
    function arrow(id,dir,label,path){var b=el("button","rv-arrow rv-"+(dir<0?"prev":"next"));b.id=id;b.type="button";b.setAttribute("aria-label",label);
      b.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.onclick=function(){show(cur+dir)};h.appendChild(b)}
    arrow("rvPrev",-1,"Previous rivalry game","M15 5l-7 7 7 7");arrow("rvNext",1,"Next rivalry game","M9 5l7 7-7 7");
    var n=el("span","rv-count");n.id="rvCount";n.setAttribute("aria-live","polite");h.appendChild(n);
    h.addEventListener("keydown",function(ev){if(ev.key==="ArrowLeft"){show(cur-1);ev.preventDefault()}else if(ev.key==="ArrowRight"){show(cur+1);ev.preventDefault()}});
    var x0=null;h.addEventListener("touchstart",function(ev){x0=ev.touches[0].clientX},{passive:true});
    h.addEventListener("touchend",function(ev){if(x0==null)return;var dx=ev.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>50)show(cur+(dx<0?1:-1))});
  }
  function safeUrl(u){return typeof u==="string"&&/^https:\/\/[^\s<>"]+$/.test(u)?u:""}
  function fromRow(r){return {id:r.id,ticket:safeUrl(r.ticket_url),date:r.game_date,time:r.game_time,doors:r.doors_time,title:r.title,kicker:r.kicker,sport:r.sport,venue:r.venue,
    home:{name:r.home_name,city:r.home_city,abbr:r.home_abbr},away:{name:r.away_name,city:r.away_city,abbr:r.away_abbr}}}
  /* Schedule events with type "Rivalry" show here too, one card per game (Schedule tab in admin) */
  function t12(t){if(!t)return "";var m=/^(\d{1,2}):(\d{2})/.exec(t);if(!m)return t;var h=+m[1];return ((h%12)||12)+":"+m[2]+" "+(h<12?"AM":"PM")}
  function fromSchedule(e){return (e.schedule_games||[]).map(function(g){return {id:"sc-"+e.id+"-"+(g.id||g.sort),fromSchedule:true,ticket:safeUrl(e.contact_url),date:g.game_date,time:t12(g.game_time),
    title:e.title,kicker:g.label||e.notes||"",sport:e.sport,venue:g.location||"",home:{name:g.team_a||"TBA"},away:{name:g.team_b||"TBA"}}})}
  function load(){
    if(!(window.AL&&AL.sb&&!AL.demo))return;
    var t=today();
    Promise.all([
      AL.sb.from("rivalry_games").select("*").eq("active",true).gte("game_date",t).order("game_date").limit(50),
      AL.sb.from("schedule_events").select("id,title,sport,notes,contact_url,schedule_games(id,game_date,game_time,location,team_a,team_b,label,sort)").eq("kind","Rivalry").eq("visibility","public").limit(200)
    ]).then(function(rs){
      var a=rs[0],b=rs[1];if(!(a&&a.data))return;
      var real=a.data.map(fromRow),seen={};real.forEach(function(e){seen[(e.title+"|"+e.date).toLowerCase()]=1});
      if(b&&b.data)b.data.forEach(function(ev){fromSchedule(ev).forEach(function(g){if(g.date>=t&&!seen[(g.title+"|"+g.date).toLowerCase()]){seen[(g.title+"|"+g.date).toLowerCase()]=1;real.push(g)}})});
      real.sort(function(x,y){return x.date<y.date?-1:x.date>y.date?1:0});
      if(real.length){games=real;cur=0;paint()}else if(games!==EXAMPLES){games=EXAMPLES;cur=0;paint()}
    },function(){});
  }
  wire();paint();load();
  document.addEventListener("al:data",load);
  var last=0;window.addEventListener("hashchange",function(){var v=location.hash.split("/")[0];if((v==="#rivalry"||v==="#home"||v==="")&&Date.now()-last>5000){last=Date.now();load()}});
  try{if(window.AL&&AL.sb&&!AL.demo)AL.sb.auth.onAuthStateChange(function(ev){if(ev==="INITIAL_SESSION"||ev==="SIGNED_IN")setTimeout(load,0)})}catch(_){}
  document.addEventListener("al:logos",function(){show(cur)});
})();
