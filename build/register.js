/* Register: coaches, players and school administrators. One registration per account; it can be updated. */
(function(){
  var form=document.getElementById("regForm");if(!form)return;
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function msg(t,k){var m=$("regMsg");m.textContent=t||"";m.className="rg-msg"+(k?" "+k:"")}
  function radio(name){var r=form.querySelector('input[name="'+name+'"]:checked');return r?r.value:""}
  function setRadio(name,v){var r=form.querySelector('input[name="'+name+'"][value="'+(v||"").replace(/"/g,"")+'"]');if(r)r.checked=true}
  var EMAIL=/^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$/;

  /* invite rows: start with 3, up to 10 */
  function addRow(v){
    var box=$("regInvites"),n=box.children.length;if(n>=10)return;
    var row=el("div","rg-inv"),k=n+1;
    var a=el("label",null,"Name");var ni=el("input");ni.maxLength=80;ni.autocomplete="off";ni.value=v&&v.name||"";ni.setAttribute("aria-label","Alumni player "+k+" name");a.appendChild(ni);
    var b=el("label",null,"Email");var ei=el("input");ei.type="email";ei.maxLength=200;ei.autocomplete="off";ei.value=v&&v.email||"";ei.setAttribute("aria-label","Alumni player "+k+" email");b.appendChild(ei);
    row.appendChild(el("span","rg-n",String(k)));row.appendChild(a);row.appendChild(b);box.appendChild(row);
    $("regAddInv").hidden=box.children.length>=10;
  }
  $("regAddInv").onclick=function(){addRow();var r=$("regInvites").lastChild;if(r)r.querySelector("input").focus()};
  function invites(){return [].map.call($("regInvites").children,function(r){var i=r.querySelectorAll("input");return {name:i[0].value.trim(),email:i[1].value.trim()}}).filter(function(x){return x.name||x.email})}

  form.querySelectorAll('input[name="rgTitle"]').forEach(function(r){r.addEventListener("change",function(){$("rgOtherWrap").hidden=radio("rgTitle")!=="Other"})});

  /* school suggestions from the records */
  function schools(){
    var dl=$("regSchools");if(!dl||dl.children.length)return;
    var D=window.ALData,L=D&&D.athletes?D.athletes():[],seen={};
    L.forEach(function(a){if(a.school&&!seen[a.school]){seen[a.school]=1}});
    Object.keys(seen).sort().forEach(function(n){var o=el("option");o.value=n;dl.appendChild(o)});
  }

  var me=null,existing=null;
  function gate(){
    var g=$("regGate");g.textContent="";
    if(me){
      $("rgEmail").value=AL.session.user.email||"";form.hidden=false;
      if(existing){g.appendChild(el("p","rg-done","You registered on "+new Date(existing.created_at).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric"})+". Update anything below and save."))}
      return;
    }
    form.hidden=true;
    g.appendChild(el("p",null,"Registering takes an account, so you can come back and update your answers. It's free."));
    var acts=el("div","acts");
    var up=el("button","btn primary","Create an account");up.type="button";up.onclick=function(){AL.openSignIn("Create an account to register with the Alumni League.","signup")};
    var inn=el("button","btn","I have an account");inn.type="button";inn.onclick=function(){AL.openSignIn("Sign in to register with the Alumni League.")};
    acts.appendChild(up);acts.appendChild(inn);g.appendChild(acts);
  }
  function fill(r){
    setRadio("rgRole",r.role);setRadio("rgTitle",r.title);$("rgOther").value=r.title_other||"";$("rgOtherWrap").hidden=r.title!=="Other";
    $("rgName").value=r.full_name||"";$("rgSchool").value=r.high_school||"";$("rgYear").value=r.grad_year||"";
    $("rgCollege").value=r.college||"";$("rgPro").value=r.pro_teams||"";$("rgHonors").value=r.honors||"";
    setRadio("rgPlay",r.play_game);setRadio("rgCoach",r.coach_game);setRadio("rgFund",r.share_fundraising);
    $("rgContact").checked=!!r.contact_ok;
    $("regInvites").textContent="";(r.invites||[]).forEach(addRow);while($("regInvites").children.length<3)addRow();
    $("regGo").textContent="Save changes";if(window.ALPick&&ALPick.refresh)ALPick.refresh();
  }
  form.addEventListener("submit",function(e){
    e.preventDefault();
    var need=[["rgRole","Choose Coach, Player or School Administrator."],["rgTitle","Choose your title."],["rgPlay","Answer whether you'd play in an alumni game."],["rgCoach","Answer whether you'd coach in an alumni game."],["rgFund","Answer whether you'd share fundraising information."]];
    for(var i=0;i<need.length;i++){if(!radio(need[i][0])){msg(need[i][1],"err");var f=form.querySelector('input[name="'+need[i][0]+'"]');if(f)f.focus();return}}
    if(radio("rgTitle")==="Other"&&!$("rgOther").value.trim()){msg("Tell us your title.","err");$("rgOther").focus();return}
    if($("rgName").value.trim().length<2){msg("Enter your full name.","err");$("rgName").focus();return}
    if($("rgSchool").value.trim().length<2){msg("Enter the high school you graduated from.","err");$("rgSchool").focus();return}
    var y=$("rgYear").value.trim();if(y&&!/^(19|20)\d\d$/.test(y)){msg("Enter a four-digit graduation year, or leave it blank.","err");$("rgYear").focus();return}
    var inv=invites();
    for(var j=0;j<inv.length;j++){if(!EMAIL.test(inv[j].email)){msg("Check the email for "+(inv[j].name||"alumni player "+(j+1))+".","err");$("regInvites").children[j]&&$("regInvites").children[j].querySelectorAll("input")[1].focus();return}}
    if(!$("rgContact").checked){msg("Check the box so we can contact you about alumni games and events.","err");$("rgContact").focus();return}
    var row={role:radio("rgRole"),title:radio("rgTitle"),title_other:$("rgOther").value.trim()||null,full_name:$("rgName").value.trim(),high_school:$("rgSchool").value.trim(),
      grad_year:y?parseInt(y,10):null,college:$("rgCollege").value.trim()||null,pro_teams:$("rgPro").value.trim()||null,honors:$("rgHonors").value.trim()||null,
      play_game:radio("rgPlay"),coach_game:radio("rgCoach"),share_fundraising:radio("rgFund"),invites:inv,contact_ok:true};
    var b=$("regGo");b.disabled=true;msg("Saving…");
    var q=existing?AL.sb.from("registrations").update(row).eq("user_id",me).select("*").single():AL.sb.from("registrations").insert(Object.assign({user_id:me},row)).select("*").single();
    q.then(function(r){
      b.disabled=false;
      if(r.error){msg(r.error.message||"Couldn't save your registration. Try again in a moment.","err");return}
      var first=!existing;existing=r.data;fill(existing);gate();
      msg(first?"Thanks for registering, "+existing.full_name.split(" ")[0]+"! "+(existing.invites.length?"We'll invite the "+(existing.invites.length===1?"player":existing.invites.length+" players")+" you listed.":"You can come back and add alumni to invite anytime."):"Saved.","ok");
      $("regMsg").scrollIntoView({block:"nearest"});
    });
  });

  if(!window.AL||!AL.sb||AL.demo){$("regGate").textContent="Registration opens once the site's database is connected.";form.hidden=true;return}
  for(var i=0;i<3;i++)addRow();
  AL.ready.then(function(){
    me=AL.session&&AL.session.user?AL.session.user.id:null;
    if(!me){gate();return}
    AL.sb.from("registrations").select("*").eq("user_id",me).maybeSingle().then(function(r){existing=r.data||null;if(existing)fill(existing);gate()});
  });
  window.addEventListener("hashchange",function(){if(location.hash==="#register")schools()});
  if(location.hash==="#register")setTimeout(schools,500);
})();
