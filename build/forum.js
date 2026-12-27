/* Rivalry Talk: the discussion forum on the Rivalry Games page. Signed-in players and fans start topics
   and reply; the database refuses posts with blocked language and bans repeat violators. */
(function(){
  var root=document.getElementById("rtalk");if(!root)return;
  var $=function(id){return document.getElementById(id)};
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function msg(id,t,k){var m=$(id);if(!m)return;m.textContent=t||"";m.className="rt-msg"+(k?" "+k:"")}
  function ago(ts){var d=(Date.now()-Date.parse(ts))/1000;if(d<60)return "just now";if(d<3600)return Math.floor(d/60)+" min ago";if(d<86400)return Math.floor(d/3600)+" hr ago";if(d<86400*7)return Math.floor(d/86400)+(d<172800?" day ago":" days ago");return new Date(ts).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}
  function paras(box,text){String(text||"").split(/\n\s*\n/).forEach(function(p){p=p.trim();if(!p)return;var e=el("p");p.split("\n").forEach(function(line,i){if(i)e.appendChild(document.createElement("br"));e.appendChild(document.createTextNode(line))});box.appendChild(e)})}
  var BLOCKED="That post uses language that isn't allowed on Rivalry Talk (profanity, sexual or NSFW content, or slurs). Please rewrite it.";
  function blockedText(r){return r.banned?"That post broke the language rules again. This account is now banned from Rivalry Talk.":BLOCKED+(r.left?" "+(r.left===1?"One more blocked post":r.left+" more blocked posts")+" in 24 hours and this account will be banned.":"")}
  if(!window.AL||!AL.sb||AL.demo){$("rtBody").appendChild(el("p","muted","Rivalry Talk opens once the site's database is connected."));return}
  var sb=AL.sb,me=null,name=null,banned=false,admin=false,open=null;

  function setGate(){
    var g=$("rtGate");g.textContent="";
    $("rtNew").hidden=!(me&&name&&!banned);
    if(!me){var p=el("p",null,"Sign in to join the conversation. Anyone can read along.");var b=el("button","btn primary small","Sign in to post");b.type="button";b.onclick=function(){AL.openSignIn("Sign in to post in Rivalry Talk.")};g.appendChild(p);g.appendChild(b);return}
    if(banned){g.appendChild(el("p","rt-banned","This account is banned from Rivalry Talk for breaking the language rules. You can still read along."));return}
    if(!name){
      var f=el("form","rt-name");f.noValidate=true;
      f.appendChild(el("b",null,"Choose the name others will see"));
      var lab=el("label",null,"Display name");var inp=el("input");inp.id="rtNameIn";inp.maxLength=30;inp.autocomplete="nickname";inp.placeholder="e.g. Coyotes Class of '09";lab.appendChild(inp);f.appendChild(lab);
      var ck=el("label","rt-agree");var cb=el("input");cb.type="checkbox";cb.id="rtAgree";ck.appendChild(cb);ck.appendChild(document.createTextNode(" I agree to the Rivalry Talk rules: clean language only. Posts with profanity, sexual or NSFW content, or slurs are blocked, and violators will be banned."));f.appendChild(ck);
      var go=el("button","btn primary small","Join Rivalry Talk");go.type="submit";f.appendChild(go);f.appendChild(el("p","rt-msg",""));f.lastChild.id="rtNameMsg";
      f.onsubmit=function(e){e.preventDefault();
        if(!cb.checked){msg("rtNameMsg","Check the box to agree to the rules.","err");return}
        go.disabled=true;msg("rtNameMsg","Saving…");
        sb.rpc("forum_set_name",{p_name:inp.value}).then(function(r){go.disabled=false;if(r.error){msg("rtNameMsg",r.error.message,"err");return}name=r.data;setGate();if(open)openThread(open)})};
      g.appendChild(f);return;
    }
    g.appendChild(el("p","rt-who","Posting as "+name+"."));
  }
  function loadMe(){
    return AL.ready.then(function(){
      me=AL.session&&AL.session.user?AL.session.user.id:null;admin=AL.isAdmin===true;
      if(!me)return;
      return Promise.all([sb.from("forum_names").select("display_name").eq("user_id",me).maybeSingle(),sb.from("forum_bans").select("user_id").eq("user_id",me).maybeSingle()]).then(function(r){
        name=r[0].data?r[0].data.display_name:null;banned=!!r[1].data;
      });
    }).catch(function(){});
  }

  /* ---------- topic list ---------- */
  function list(){
    open=null;$("rtThread").hidden=true;$("rtList").hidden=false;$("rtNewForm").hidden=true;
    var ul=$("rtTopics");ul.textContent="";ul.appendChild(el("li","rt-empty","Loading…"));
    sb.from("forum_threads").select("id,title,author_name,post_count,last_post_at,pinned,status,created_at").order("pinned",{ascending:false}).order("last_post_at",{ascending:false}).limit(60).then(function(r){
      ul.textContent="";
      if(r.error){ul.appendChild(el("li","rt-empty",/does not exist|schema cache|404/i.test(r.error.message||"")?"Rivalry Talk is being set up. Check back soon.":"Couldn't load the topics. Try again in a moment."));$("rtNew").hidden=true;return}
      if(!(r.data||[]).length){ul.appendChild(el("li","rt-empty","No topics yet. Start the first one about the rivalry."));return}
      r.data.forEach(function(t){
        var li=el("li"),a=el("button","rt-topic");a.type="button";a.onclick=function(){openThread(t.id)};
        var h=el("span","rt-tt");if(t.pinned)h.appendChild(el("span","rt-pin","Pinned"));if(t.status==="hidden")h.appendChild(el("span","rt-hid","Hidden"));if(t.status==="pending")h.appendChild(el("span","rt-wait","Waiting for approval"));h.appendChild(document.createTextNode(t.title));a.appendChild(h);
        a.appendChild(el("span","rt-tm","Started by "+t.author_name+" · "+(t.post_count===1?"1 post":t.post_count+" posts")+" · last post "+ago(t.last_post_at)));
        li.appendChild(a);ul.appendChild(li);
      });
    });
  }
  $("rtNew").onclick=function(){$("rtNewForm").hidden=false;$("rtTitle").focus();msg("rtNewMsg","")};
  $("rtNewCancel").onclick=function(){$("rtNewForm").hidden=true};
  $("rtNewForm").addEventListener("submit",function(e){
    e.preventDefault();var b=$("rtNewGo");b.disabled=true;msg("rtNewMsg","Posting…");
    sb.rpc("forum_new_thread",{p_title:$("rtTitle").value,p_body:$("rtFirst").value}).then(function(r){
      b.disabled=false;
      if(r.error){msg("rtNewMsg",r.error.message||"Couldn't post. Try again.","err");return}
      if(!r.data.ok){msg("rtNewMsg",blockedText(r.data),"err");if(r.data.banned){banned=true;setGate()}return}
      $("rtTitle").value="";$("rtFirst").value="";$("rtNewForm").hidden=true;openThread(r.data.id);if(r.data.pending)setTimeout(function(){msg("rtReplyMsg","Thanks! Your topic was sent for review. Only you can see it until an admin approves it.","ok")},400);
    });
  });

  /* ---------- one topic ---------- */
  function openThread(id){
    open=id;$("rtList").hidden=true;var box=$("rtThread");box.hidden=false;
    var posts=$("rtPosts");posts.textContent="";posts.appendChild(el("p","muted","Loading…"));
    Promise.all([sb.from("forum_threads").select("*").eq("id",id).maybeSingle(),sb.from("forum_posts").select("*").eq("thread_id",id).order("created_at").limit(500)]).then(function(r){
      var t=r[0].data;posts.textContent="";
      if(!t){$("rtTTitle").textContent="This topic isn't available";return}
      $("rtTTitle").textContent=t.title;
      var tools=$("rtTTools");tools.textContent="";
      if(admin){
        var pin=el("button","btn small",t.pinned?"Unpin":"Pin topic");pin.type="button";pin.onclick=function(){mod("pin_thread",t.id).then(function(){openThread(id)})};tools.appendChild(pin);
        var ht=el("button","btn small ghost","Hide topic");ht.type="button";ht.onclick=function(){mod("hide_thread",t.id).then(list)};tools.appendChild(ht);
      }
      (r[1].data||[]).forEach(function(p){posts.appendChild(postEl(p))});
      replyBox();
    });
  }
  function mod(action,id,reason){return sb.rpc("forum_moderate",{p_action:action,p_id:id,p_reason:reason||null}).then(function(r){if(r.error){msg("rtReplyMsg",r.error.message,"err");throw r.error}})}
  function postEl(p){
    var a=el("article","rt-post"+(p.status==="hidden"?" hidden-post":""));
    var h=el("header");h.appendChild(el("b",null,p.author_name));h.appendChild(el("span",null,ago(p.created_at)));if(p.status==="hidden")h.appendChild(el("span","rt-hid","Hidden"));if(p.status==="pending")h.appendChild(el("span","rt-wait","Waiting for approval"));a.appendChild(h);
    var body=el("div","rt-text");paras(body,p.body);a.appendChild(body);
    var acts=el("div","rt-acts");
    if(me&&p.created_by!==me&&p.status==="visible"){
      var rep=el("button","rt-link","Report");rep.type="button";rep.onclick=function(){reportForm(a,p)};acts.appendChild(rep);
    }
    if(admin){
      var hide=el("button","rt-link",p.status==="hidden"?"Show":"Hide");hide.type="button";hide.onclick=function(){mod(p.status==="hidden"?"show_post":"hide_post",p.id).then(function(){openThread(open)})};acts.appendChild(hide);
      if(p.created_by!==me){var ban=el("button","rt-link danger","Ban "+p.author_name);ban.type="button";ban.onclick=function(){banConfirm(acts,p)};acts.appendChild(ban)}
    }
    if(acts.children.length)a.appendChild(acts);
    return a;
  }
  function reportForm(a,p){
    if(a.querySelector(".rt-report"))return;
    var f=el("form","rt-report");var s=el("select");["Bad language or NSFW content","Harassment or threats","Spam","Something else"].forEach(function(o){var op=el("option",null,o);s.appendChild(op)});
    var l=el("label",null,"Why are you reporting this post?");l.appendChild(s);f.appendChild(l);
    var go=el("button","btn small primary","Send report");go.type="submit";var no=el("button","btn small ghost","Cancel");no.type="button";no.onclick=function(){f.remove()};
    var row=el("div","acts");row.appendChild(go);row.appendChild(no);f.appendChild(row);var m=el("p","rt-msg");f.appendChild(m);
    f.onsubmit=function(e){e.preventDefault();go.disabled=true;sb.rpc("forum_report",{p_post:p.id,p_reason:s.value}).then(function(r){
      if(r.error){m.textContent=r.error.message;m.className="rt-msg err";go.disabled=false;return}
      f.textContent="";f.appendChild(el("p","rt-msg ok","Thanks. An admin will review this post."))})};
    a.appendChild(f);s.focus();
  }
  function banConfirm(acts,p){
    if(acts.querySelector(".rt-banc"))return;
    var w=el("span","rt-banc");w.appendChild(document.createTextNode("Ban "+p.author_name+" from Rivalry Talk? "));
    var y=el("button","rt-link danger","Ban and hide this post");y.type="button";y.onclick=function(){mod("ban",p.created_by,"Broke the Rivalry Talk rules").then(function(){return mod("hide_post",p.id)}).then(function(){openThread(open)})};
    var n=el("button","rt-link","Cancel");n.type="button";n.onclick=function(){w.remove()};w.appendChild(y);w.appendChild(n);acts.appendChild(w);
  }
  function replyBox(){
    var box=$("rtReply");box.textContent="";
    if(!(me&&name&&!banned)){box.hidden=true;return}
    box.hidden=false;
    var l=el("label",null,"Reply as "+name);var ta=el("textarea");ta.id="rtReplyIn";ta.rows=3;ta.maxLength=2000;ta.placeholder="Keep it clean and keep it about the game.";l.appendChild(ta);box.appendChild(l);
    var go=el("button","btn primary small","Post reply");go.type="submit";box.appendChild(go);var m=el("p","rt-msg");m.id="rtReplyMsg";box.appendChild(m);
  }
  $("rtReply").addEventListener("submit",function(e){
    e.preventDefault();var ta=$("rtReplyIn"),b=this.querySelector("button");if(!ta||!ta.value.trim())return;b.disabled=true;msg("rtReplyMsg","Posting…");
    sb.rpc("forum_reply",{p_thread:open,p_body:ta.value}).then(function(r){
      b.disabled=false;
      if(r.error){msg("rtReplyMsg",r.error.message||"Couldn't post. Try again.","err");return}
      if(!r.data.ok){msg("rtReplyMsg",blockedText(r.data),"err");if(r.data.banned){banned=true;setGate();[].forEach.call($("rtReply").querySelectorAll("textarea,button"),function(x){x.disabled=true})}return}
      var wait=r.data.pending;openThread(open);if(wait)setTimeout(function(){msg("rtReplyMsg","Thanks! Your reply was sent for review and will appear once an admin approves it.","ok")},400);
    });
  });
  $("rtBack").onclick=list;

  loadMe().then(function(){setGate();list()});
})();
