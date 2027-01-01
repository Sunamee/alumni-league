/* Footer pages: Terms, Privacy, FAQ, About, Contact, Join, Fundraiser, Fitness.
   Forms (data-kind) send to public.send_message; only admins can read them (admin.html > Messages). */
(function(){
  var JUMP={"join/form":"joinForm","fundraiser/form":"fundForm","fitness/form":"fitForm"};
  var NAMES={terms:"Terms of Use",privacy:"Privacy Policy",faq:"FAQ",about:"About Us",contact:"Contact Us",join:"Join Us",fundraiser:"Fundraiser",fitness:"Fitness",schedule:"Schedule",nutrition:"Nutrition",access:"Admin access"};
  var base=document.title;
  function jump(id){var t=document.getElementById(id);if(!t)return;setTimeout(function(){t.scrollIntoView({behavior:"smooth",block:"start"});var f=t.querySelector("input,select,textarea,summary,h2");if(t.tagName==="FORM"&&f)try{f.focus({preventScroll:true})}catch(_){}},60)}
  function onHash(){
    var h=(location.hash||"").slice(1),v=h.split("/")[0],sub=h.split("/").slice(0,2).join("/");
    if(NAMES[v])document.title=NAMES[v]+" · Alumni League Arizona";else if(document.title!==base&&/ · Alumni League Arizona$/.test(document.title)&&Object.keys(NAMES).some(function(k){return document.title.indexOf(NAMES[k])===0}))document.title=base;
    if(JUMP[sub])jump(JUMP[sub]);
    else if(v==="terms"&&h.split("/")[1])jump("t-"+h.split("/")[1]);
    if(v==="contact"){var tp=new URLSearchParams(h.split("?")[1]||"").get("topic");var sel=document.querySelector('#v-contact select[name="topic"]');if(tp&&sel)Array.prototype.some.call(sel.options,function(o){if(o.text===tp){sel.value=o.value||o.text;return true}})}
  }
  document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[data-jump]");if(!a)return;e.preventDefault();var id=a.getAttribute("data-jump");
    var v=(a.getAttribute("href")||"").slice(1).split("/")[0];if(location.hash.slice(1).split("/")[0]!==v){location.hash=a.getAttribute("href");return}history.replaceState(null,"",a.getAttribute("href"));jump(id)});
  window.addEventListener("hashchange",onHash);

  /* fill name and email from the signed-in account */
  function prefill(){
    var u=window.AL&&AL.session&&AL.session.user;if(!u)return;
    document.querySelectorAll("form.pg-form[data-kind]").forEach(function(f){var em=f.querySelector('[name="email"]');if(em&&!em.value&&u.email)em.value=u.email;
      var nm=f.querySelector('[name="name"]'),full=u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name);if(nm&&!nm.value&&full)nm.value=full});
  }
  function say(f,text,kind){var m=f.querySelector(".form-msg");m.textContent=text;m.className="form-msg"+(kind?" "+kind:"")}
  function collect(f){
    var d={},get=function(n){var x=f.querySelector('[name="'+n+'"]');return x?x.value.trim():""};
    f.querySelectorAll("[data-detail]").forEach(function(x){var k=x.getAttribute("data-detail");
      if(x.type==="checkbox"){d[k]=d[k]||[];if(x.checked)d[k].push(x.value)}else if(x.value.trim())d[k]=x.value.trim()});
    Object.keys(d).forEach(function(k){if(Array.isArray(d[k])&&!d[k].length)delete d[k]});
    return {p_kind:f.getAttribute("data-kind"),p_name:get("name"),p_email:get("email"),p_phone:get("phone"),p_topic:get("topic"),p_organization:get("organization"),p_message:get("message"),p_details:d};
  }
  function check(f,r){
    var bad=null;
    function need(n,text){if(bad)return;var x=f.querySelector('[name="'+n+'"]');if(x&&!x.value.trim()){bad=[x,text]}}
    need("name","Add your name.");
    if(!bad&&!/^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$/.test(r.p_email))bad=[f.querySelector('[name="email"]'),"Check your email address."];
    need("topic","Choose an option.");
    if(!bad&&f.querySelector('[data-detail="roles"]')&&!(r.p_details.roles||[]).length)bad=[f.querySelector('[data-detail="roles"]'),"Choose at least one way you'd like to join."];
    need("message","Add a message.");
    var link=f.querySelector('[data-detail="link"]');if(!bad&&link&&link.value.trim()&&!/^https?:\/\/\S+$/.test(link.value.trim()))bad=[link,"The link should start with https://"];
    f.querySelectorAll("[aria-invalid]").forEach(function(x){x.removeAttribute("aria-invalid")});
    if(bad){bad[0].setAttribute("aria-invalid","true");try{bad[0].focus()}catch(_){}say(f,bad[1],"err");return false}
    return true;
  }
  function wire(f){
    f.addEventListener("submit",function(ev){
      ev.preventDefault();var r=collect(f),btn=f.querySelector('button[type="submit"]');
      if(!check(f,r))return;
      var hp=f.querySelector('[name="website"]');
      if(hp&&hp.value){f.reset();prefill();say(f,"Thanks! Your message was sent.","ok");return}
      if(!(window.AL&&AL.sb)||AL.demo){say(f,"Messages can't be sent from this preview copy of the site.","err");return}
      btn.disabled=true;say(f,"Sending…");
      AL.sb.rpc("send_message",r).then(function(x){
        btn.disabled=false;
        if(x.error){var m=x.error.message||"";say(f,/send_message|schema cache|function/.test(m)?"This form isn't ready yet. Please try again soon.":m,"err");return}
        f.reset();prefill();
        say(f,{contact:"Thanks! Your message was sent. We usually reply within two business days.",join:"Welcome aboard! We received your info and will be in touch soon.",fundraiser:"Thank you! We received your note and will follow up with next steps.",fitness:"You're in! We'll let you know about workouts, games and challenges near you."}[r.p_kind]||"Thanks! Sent.","ok");
      },function(){btn.disabled=false;say(f,"Couldn't send. Check your connection and try again.","err")});
    });
  }
  function init(){
    document.querySelectorAll("form.pg-form[data-kind]").forEach(wire);
    prefill();if(window.AL&&AL.ready&&AL.ready.then)AL.ready.then(prefill);
    onHash();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
