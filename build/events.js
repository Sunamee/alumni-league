/* Upcoming events in the home page's left column. Each one links to the Rivalry Games page.
   Add the next game here; events whose day has passed drop off by themselves. */
(function(){
  var EVENTS=[
    {date:"2027-01-16",time:"1:00 PM",title:"Copper Cup Alumni Classic",match:"Cholla Springs vs. Agave Ridge",example:true},
    {date:"2027-01-30",time:"6:30 PM",title:"Mesquite Rivalry Basketball",match:"Mesquite Flats vs. Dry Wash",example:true},
    {date:"2027-02-13",time:"10:00 AM",title:"Saguaro Bowl Alumni Flag Football",match:"Sonoran Vista vs. Red Butte",example:true},
    {date:"2027-02-27",time:"7:00 PM",title:"Canal Cup Alumni Volleyball",match:"Canal Park vs. Ironwood Heights",example:true},
    {date:"2027-03-06",time:"11:00 AM",title:"Desert Diamond Alumni Softball Game",match:"Palo Verde Ridge vs. Quartz Hill",example:true},
    {date:"2027-03-20",time:"5:00 PM",title:"Monsoon Classic Alumni Soccer",match:"Agave Ridge vs. Sonoran Vista",example:true},
    {date:"2027-04-03",time:"12:00 PM",title:"Old Pueblo Alumni Baseball",match:"Dry Wash vs. Canal Park",example:true},
    {date:"2027-04-17",time:"6:00 PM",title:"Copper State Alumni Hoops",match:"Red Butte vs. Mesquite Flats",example:true},
    {date:"2027-05-01",time:"9:00 AM",title:"Mogollon Rim Alumni Relays",match:"Ironwood Heights vs. Quartz Hill",example:true},
    {date:"2027-05-15",time:"7:30 PM",title:"Desert Night Alumni Lacrosse",match:"Cholla Springs vs. Palo Verde Ridge",example:true}
  ];
  var SHOW=3;
  var box=document.getElementById("evList");
  var MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function today(){return new Date().toLocaleDateString("en-CA",{timeZone:"America/Phoenix"})}
  function daysTo(d){var a=Date.parse(today()+"T00:00:00Z"),b=Date.parse(d+"T00:00:00Z");return Math.round((b-a)/864e5)}
  function longDate(d){return new Date(d+"T12:00:00Z").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})}
  function cal(e,cls){var d=e.date.split("-"),c=el("span",cls||"ev-cal");c.setAttribute("aria-hidden","true");c.appendChild(el("small",null,MON[+d[1]-1]));c.appendChild(el("b",null,String(+d[2])));return c}
  /* the Rivalry Games page: next 10 games, 5 across */
  function paintGrid(){
    var g=document.getElementById("rvEvents");if(!g)return;
    var t=today(),list=EVENTS.filter(function(e){return e.date>=t}).sort(function(a,b){return a.date<b.date?-1:1}).slice(0,10);
    g.textContent="";
    if(!list.length){g.appendChild(el("li","ev-none","The next rivalry game will be posted here."));return}
    list.forEach(function(e){
      var li=el("li","rv-ev");li.appendChild(cal(e,"ev-cal rv-cal"));
      var tx=el("div","rv-tx");tx.appendChild(el("b","rv-t",e.title));if(e.match)tx.appendChild(el("span","rv-m",e.match));
      var w=el("span","rv-when");var dd=el("time",null,longDate(e.date));dd.dateTime=e.date;w.appendChild(dd);if(e.time){w.appendChild(el("span","rv-time",e.time))}
      tx.appendChild(w);li.appendChild(tx);g.appendChild(li);
    });
    var ex=document.getElementById("rvEvEx");if(ex)ex.hidden=!list.some(function(e){return e.example});
  }
  paintGrid();
  if(!box)return;
  function paint(){
    var t=today(),list=EVENTS.filter(function(e){return e.date>=t}).sort(function(a,b){return a.date<b.date?-1:1});
    box.textContent="";
    if(!list.length){var p=el("p","ev-none","The next rivalry game will be posted here.");box.appendChild(p);return}
    list.slice(0,SHOW).forEach(function(e){
      var li=el("li"),a=el("a","ev");a.href="#rivalry";
      var d=e.date.split("-"),cal=el("span","ev-cal");cal.setAttribute("aria-hidden","true");cal.appendChild(el("small",null,MON[+d[1]-1]));cal.appendChild(el("b",null,String(+d[2])));a.appendChild(cal);
      a.appendChild(el("b","ev-t",e.title));
      a.setAttribute("aria-label",e.title+", "+new Date(e.date+"T12:00:00Z").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",timeZone:"UTC"})+". Opens the Rivalry Games page.");
      li.appendChild(a);box.appendChild(li);
    });
    var ex=document.getElementById("evEx");if(ex)ex.hidden=!list.slice(0,SHOW).some(function(e){return e.example});
  }
  paint();
})();
