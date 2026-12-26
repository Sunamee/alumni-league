/* Team photo viewer with player tags.
   ALTag.open(photo, {highlight: athleteId, title, link, onChange})
   - shows the photo large with a marker on every tagged player; a marker opens a card with
     the player's name, profile link and social media links
   - with highlight, that player is spotlighted and labeled
   - anyone signed in can tag: click "Tag a player", click on the player, pick their name.
     Admin tags show at once; everyone else's wait for an admin's review. */
(function(){
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  var SOC={instagram:"Instagram",x:"X",tiktok:"TikTok",youtube:"YouTube",hudl:"Hudl",facebook:"Facebook",website:"Website"};
  var box,frame,img,spot,dots,card,pick,msgEl,list,tagBtn,titleEl,linkEl,hintEl,st={};

  function people(){try{return window.ALData?ALData.athletes():[]}catch(_){return []}}
  function person(id){var L=people();for(var i=0;i<L.length;i++)if(String(L[i].id)===String(id))return L[i];return null}
  function real(p){return p&&p.id&&!p.ex&&/^[0-9a-f-]{36}$/i.test(String(p.id))}
  function say(t,k){msgEl.textContent=t||"";msgEl.className="pt-msg"+(k?" "+k:"")}

  function build(){
    box=el("div","pt-box");box.hidden=true;box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label","Team photo");
    var bar=el("div","pt-bar");titleEl=el("b","pt-title");bar.appendChild(titleEl);
    var acts=el("div","pt-acts");
    tagBtn=el("button","btn small primary pt-tagbtn","Tag a player");tagBtn.type="button";tagBtn.onclick=toggleTag;acts.appendChild(tagBtn);
    linkEl=el("a","btn small pt-link","School page");acts.appendChild(linkEl);
    var x=el("button","btn small pt-close","Close");x.type="button";x.onclick=close;acts.appendChild(x);
    bar.appendChild(acts);box.appendChild(bar);
    var stage=el("div","pt-stage");frame=el("div","pt-frame");
    img=el("img");img.alt="";img.draggable=false;frame.appendChild(img);
    spot=el("div","pt-spot");spot.hidden=true;frame.appendChild(spot);
    dots=el("div","pt-dots");frame.appendChild(dots);
    card=el("div","pt-card");card.hidden=true;frame.appendChild(card);
    pick=el("form","pt-pick");pick.hidden=true;frame.appendChild(pick);
    stage.appendChild(frame);box.appendChild(stage);
    var foot=el("div","pt-foot");hintEl=el("p","pt-hint");foot.appendChild(hintEl);
    list=el("div","pt-list");foot.appendChild(list);msgEl=el("p","pt-msg");msgEl.setAttribute("aria-live","polite");foot.appendChild(msgEl);
    box.appendChild(foot);document.body.appendChild(box);
    frame.addEventListener("click",function(e){
      if(!st.tagging||e.target.closest(".pt-pick,.pt-dot,.pt-card"))return;
      var r=img.getBoundingClientRect();var x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      if(x<0||x>1||y<0||y>1)return;openPick(x,y);
    });
    box.addEventListener("click",function(e){if(e.target===box||e.target.classList.contains("pt-stage"))close()});
    document.addEventListener("keydown",function(e){
      if(box.hidden)return;
      if(e.key==="Escape"){if(!pick.hidden){pick.hidden=true;paint();return}if(!card.hidden){card.hidden=true;return}if(st.tagging){toggleTag();return}close()}
    });
  }

  function open(p,o){
    if(!box)build();
    o=o||{};st={p:p,o:o,tagging:false,pending:[]};
    img.src=p.src||(window.AL&&AL.mediaUrl?AL.mediaUrl(p.image_path):"");img.alt=p.caption||((p.sport||"Team")+" team photo, "+p.season_year+" season");
    titleEl.textContent=o.title||(p.season_year+" "+(p.sport||"team")+" photo");
    if(o.link){linkEl.href=o.link;linkEl.hidden=false;linkEl.onclick=function(){close()}}else linkEl.hidden=true;
    tagBtn.hidden=!real(p);tagBtn.textContent="Tag a player";frame.classList.remove("tagging");
    card.hidden=true;pick.hidden=true;say("");
    box.hidden=false;document.documentElement.classList.add("pt-lock");
    if(img.complete)paint();else img.onload=paint;
    paint();
    setTimeout(function(){var h=o.highlight&&dots.querySelector('[data-id="'+o.highlight+'"]');(h||tagBtn.hidden?box.querySelector(".pt-close"):tagBtn).focus()},30);
  }
  function close(){if(!box)return;box.hidden=true;document.documentElement.classList.remove("pt-lock");img.removeAttribute("src");if(st.o&&st.o.returnFocus)try{st.o.returnFocus.focus()}catch(_){}}

  function tags(){return (st.p.athletes||[])}
  function paint(){
    var p=st.p,hl=st.o.highlight;dots.textContent="";list.textContent="";spot.hidden=true;
    var placed=tags().filter(function(t){return t.x!=null&&t.y!=null});
    placed.forEach(function(t){
      var d=el("button","pt-dot"+(String(t.id)===String(hl)?" pt-hl":""));d.type="button";d.dataset.id=t.id;
      d.style.left=(t.x*100)+"%";d.style.top=(t.y*100)+"%";d.setAttribute("aria-label",t.name+": show profile and links");
      var lab=el("span","pt-lab",t.name);d.appendChild(lab);
      d.onclick=function(e){e.stopPropagation();showCard(t)};dots.appendChild(d);
      if(String(t.id)===String(hl)){spot.hidden=false;spot.style.setProperty("--sx",(t.x*100)+"%");spot.style.setProperty("--sy",(t.y*100)+"%")}
    });
    st.pending.forEach(function(t){var d=el("span","pt-dot pt-wait");d.style.left=(t.x*100)+"%";d.style.top=(t.y*100)+"%";d.appendChild(el("span","pt-lab",t.name+" (waiting for review)"));dots.appendChild(d)});
    var all=tags();
    if(all.length){
      list.appendChild(el("span","pt-in","In this photo:"));
      all.forEach(function(t){
        var b=el(t.x!=null?"button":"a","pt-chip"+(String(t.id)===String(hl)?" on":""),t.name);
        if(t.x!=null){b.type="button";b.onclick=function(){showCard(t)}}else{b.href="#athlete/"+encodeURIComponent(t.id);b.onclick=close;b.title="Not pinpointed in the photo yet"}
        list.appendChild(b);
      });
    }
    var hlTag=hl&&all.filter(function(t){return String(t.id)===String(hl)})[0];
    hintEl.textContent=st.tagging?"Click on a player in the photo, then pick their name.":
      hl&&!(hlTag&&hlTag.x!=null)?(real(p)?"This player isn't pinpointed in this photo yet. Spot them? Choose Tag a player.":""):
      placed.length?"Click a marker to see the player and their links.":(real(p)?"No one is pinpointed in this photo yet. Choose Tag a player to start.":"");
  }

  function showCard(t){
    pick.hidden=true;card.textContent="";var a=person(t.id)||{};
    card.appendChild(el("b",null,t.name));
    var sub=[a.gradYear?"Class of "+a.gradYear:"",a.position||""].filter(Boolean).join(" \u00b7 ");if(sub)card.appendChild(el("small",null,sub));
    var row=el("div","pt-card-links");
    var pr=el("a","btn small primary","View profile");pr.href="#athlete/"+encodeURIComponent(t.id);pr.onclick=close;row.appendChild(pr);
    Object.keys(SOC).forEach(function(k){var u=a.socials&&a.socials[k];if(!u||!/^https:\/\//.test(u))return;var l=el("a","btn small",SOC[k]);l.href=u;l.target="_blank";l.rel="noopener noreferrer nofollow ugc";row.appendChild(l)});
    card.appendChild(row);
    if(!(a.socials&&Object.keys(SOC).some(function(k){return a.socials[k]})))card.appendChild(el("small","pt-nosoc","No social links on this profile yet."));
    place(card,t.x,t.y);card.hidden=false;
    [].forEach.call(dots.querySelectorAll(".pt-dot"),function(d){d.classList.toggle("pt-open",d.dataset.id===String(t.id))});
    var f=card.querySelector("a");if(f)f.focus({preventScroll:true});
  }
  function place(node,x,y){node.style.left=(x*100)+"%";node.style.top=(y*100)+"%";node.classList.toggle("pt-left",x>0.6);node.classList.toggle("pt-up",y>0.6)}

  /* ---------- tagging ---------- */
  function toggleTag(){
    if(!st.tagging){
      var ready=window.AL&&AL.ready?AL.ready:Promise.resolve();
      ready.then(function(){
        if(!(AL.session&&AL.session.user)){say("Sign in to tag players. Your tags are reviewed before they show.","err");
          var b=document.getElementById("authBtn");if(b&&!b.hidden){var s=el("button","btn small","Sign in");s.type="button";s.onclick=function(){close();b.click()};msgEl.appendChild(document.createTextNode(" "));msgEl.appendChild(s)}return}
        st.tagging=true;tagBtn.textContent="Done tagging";frame.classList.add("tagging");card.hidden=true;say("");paint();
      });
    }else{st.tagging=false;tagBtn.textContent="Tag a player";frame.classList.remove("tagging");pick.hidden=true;paint()}
  }
  function candidates(q){
    var p=st.p,L=people().filter(function(a){return real(a)}),sch=(p.school_slug||""),sp=(p.sport||"").toLowerCase();
    q=q.trim().toLowerCase();
    if(q)L=L.filter(function(a){return String(a.name).toLowerCase().indexOf(q)>=0});
    function score(a){var s=0;if(a.school_slug===sch)s+=4;if(String(a.sport||"").toLowerCase()===sp)s+=2;if(a.gradYear&&p.season_year>=a.gradYear-3&&p.season_year<=a.gradYear)s+=3;return s}
    if(!q)L=L.filter(function(a){return a.school_slug===sch});
    return L.sort(function(x,y){return score(y)-score(x)||String(x.name).localeCompare(y.name)}).slice(0,8);
  }
  function openPick(x,y){
    card.hidden=true;pick.textContent="";st.at={x:x,y:y};
    var mark=el("span","pt-dot pt-new");mark.style.left=(x*100)+"%";mark.style.top=(y*100)+"%";dots.appendChild(mark);
    var lab=el("label",null,"Who is this?");var inp=el("input");inp.type="search";inp.placeholder="Type a name";inp.autocomplete="off";inp.maxLength=80;inp.setAttribute("aria-label","Player name");lab.appendChild(inp);pick.appendChild(lab);
    var res=el("div","pt-res");res.setAttribute("role","listbox");pick.appendChild(res);
    var cancel=el("button","btn small ghost","Cancel");cancel.type="button";cancel.onclick=function(){pick.hidden=true;paint()};pick.appendChild(cancel);
    function draw(){
      res.textContent="";var c=candidates(inp.value);
      if(!c.length){res.appendChild(el("p","pt-none",inp.value.trim()?"No player by that name in the database.":"Type a name to search every athlete."));return}
      c.forEach(function(a){var b=el("button","pt-opt");b.type="button";b.setAttribute("role","option");b.appendChild(el("b",null,a.name));b.appendChild(el("small",null,[a.school,a.gradYear?"Class of "+a.gradYear:"",a.sport].filter(Boolean).join(" \u00b7 ")));b.onclick=function(){save(a)};res.appendChild(b)});
    }
    inp.oninput=draw;pick.onsubmit=function(e){e.preventDefault();var f=res.querySelector(".pt-opt");if(f)f.click()};
    draw();place(pick,x,y);pick.hidden=false;inp.focus({preventScroll:true});
  }
  function save(a){
    var at=st.at,p=st.p;if(!at)return;
    [].forEach.call(pick.querySelectorAll("button,input"),function(b){b.disabled=true});say("Saving…");
    AL.sb.rpc("photo_tag",{p_photo:p.id,p_athlete:a.id,p_x:at.x,p_y:at.y}).then(function(r){
      pick.hidden=true;
      if(r.error){say(r.error.message,"err");paint();return}
      if(r.data==="approved"){
        var L=(p.athletes||[]).filter(function(t){return String(t.id)!==String(a.id)});L.push({id:a.id,name:a.name,x:at.x,y:at.y});
        L.sort(function(m,n){return String(m.name).localeCompare(n.name)});p.athletes=L;say(a.name+" is tagged.","ok");
        if(st.o.onChange)try{st.o.onChange(p)}catch(_){}
      }else{st.pending.push({name:a.name,x:at.x,y:at.y});say("Thanks! "+a.name+"'s tag was sent for review. It shows here once an admin approves it.","ok")}
      paint();
    },function(){pick.hidden=true;say("Couldn't save the tag. Try again.","err");paint()});
  }
  window.ALTag={open:open,close:close};
})();
