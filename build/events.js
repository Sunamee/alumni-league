/* Upcoming events in the home page's left column. Each one links to the Rivalry Games page.
   Add the next game here; events whose day has passed drop off by themselves. */
(function(){
  var EVENTS=[
    {date:"2027-01-16",title:"Copper Cup Alumni Classic",example:true},
    {date:"2027-02-13",title:"Saguaro Bowl Alumni Flag Football",example:true},
    {date:"2027-03-06",title:"Desert Diamond Alumni Softball Game",example:true}
  ];
  var SHOW=3;
  var box=document.getElementById("evList");if(!box)return;
  var MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function today(){return new Date().toLocaleDateString("en-CA",{timeZone:"America/Phoenix"})}
  function daysTo(d){var a=Date.parse(today()+"T00:00:00Z"),b=Date.parse(d+"T00:00:00Z");return Math.round((b-a)/864e5)}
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
