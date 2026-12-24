/* Upcoming events in the home page's left column. Each one links to the Rivalry Games page.
   Add the next game here; events whose day has passed drop off by themselves. */
(function(){
  var EVENTS=[
    {date:"2027-01-16",title:"Copper Cup Alumni Classic",teams:"Cholla Springs vs. Agave Ridge",time:"Doors 12:00 PM · Tip-off 1:00 PM",place:"Coyote Gym, Cholla Springs HS",sport:"Basketball",example:true}
  ];
  var box=document.getElementById("evList");if(!box)return;
  var MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function today(){return new Date().toLocaleDateString("en-CA",{timeZone:"America/Phoenix"})}
  function daysTo(d){var a=Date.parse(today()+"T00:00:00Z"),b=Date.parse(d+"T00:00:00Z");return Math.round((b-a)/864e5)}
  function paint(){
    var t=today(),list=EVENTS.filter(function(e){return e.date>=t}).sort(function(a,b){return a.date<b.date?-1:1});
    box.textContent="";
    if(!list.length){var p=el("p","ev-none","The next rivalry game will be posted here.");box.appendChild(p);return}
    list.forEach(function(e){
      var li=el("li"),a=el("a","ev");a.href="#rivalry";
      var d=e.date.split("-"),cal=el("span","ev-cal");cal.setAttribute("aria-hidden","true");cal.appendChild(el("small",null,MON[+d[1]-1]));cal.appendChild(el("b",null,String(+d[2])));a.appendChild(cal);
      var body=el("span","ev-b");body.appendChild(el("b",null,e.title));body.appendChild(el("span",null,e.teams));
      body.appendChild(el("small",null,e.time));body.appendChild(el("small",null,e.place));
      var n=daysTo(e.date),tags=el("span","ev-tags");tags.appendChild(el("span","ev-when",n===0?"Today":n===1?"Tomorrow":"In "+n+" days"));
      if(e.example)tags.appendChild(el("span","example-flag","Example"));body.appendChild(tags);
      a.appendChild(body);
      a.setAttribute("aria-label",e.title+", "+new Date(e.date+"T12:00:00Z").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",timeZone:"UTC"})+". "+e.teams+". Opens the Rivalry Games page.");
      li.appendChild(a);box.appendChild(li);
    });
  }
  paint();
})();
