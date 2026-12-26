/* Quick-pick dropdowns for high schools, colleges and pro teams, drawn from the global programs list,
   each with its logo. Free typing still works for a program that isn't listed yet. */
(function(){
  var progs=null,schools=null,loading=null;
  function key(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}
  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function initials(n){var w=String(n||"").replace(/\b(high|school|university|college|of|the|community)\b/gi," ").trim().split(/\s+/).filter(Boolean);return (w.length>1?w[0][0]+w[1][0]:(w[0]||"?").slice(0,3)).toUpperCase()}
  function logo(p){if(!p)return null;if(p.logo_path&&window.AL&&AL.mediaUrl)return AL.mediaUrl(p.logo_path);return p.logo_url||null}
  function load(){
    if(loading)return loading;
    if(!window.AL||!AL.sb||AL.demo){progs=[];schools=[];return loading=Promise.resolve()}
    var all=[];
    function page(from){return AL.sb.from("programs").select("kind,key,name,label,level,logo_url,logo_path,athlete_count").order("athlete_count",{ascending:false}).range(from,from+999).then(function(r){
      var d=(r&&r.data)||[];all=all.concat(d);return d.length===1000?page(from+1000):null})}
    loading=Promise.all([page(0),AL.sb.from("schools").select("slug,name,city").limit(2000).then(function(r){schools=(r&&r.data)||[]})]).then(function(){progs=all}).catch(function(){progs=progs||[];schools=schools||[]});
    return loading;
  }
  function list(kind){
    var L=(progs||[]).filter(function(p){return p.kind===kind});
    if(kind==="school"){var city={};(schools||[]).forEach(function(s){city[s.slug]=s.city});L.forEach(function(p){p.city=city[p.key]||""})}
    return L;
  }
  /* a lookup that also understands short names: "Peoria" -> Peoria High School, "Arizona State" -> Arizona State University */
  function find(kind,name){
    var k=key(name);if(!k)return null;var L=list(kind);
    var tries=kind==="school"?[k,k+"-high-school"]:kind==="college"?[k,k+"-university","university-of-"+k,k+"-college"]:[k];
    for(var i=0;i<tries.length;i++){var hit=L.filter(function(p){return p.key===tries[i]})[0];if(hit)return hit}
    var lab=L.filter(function(p){return p.label&&key(p.label)===k})[0];return lab||null;
  }
  function score(p,q){
    var n=(p.label||p.name).toLowerCase(),m=p.name.toLowerCase(),c=(p.city||"").toLowerCase();
    if(n===q||m===q)return 1000;if(n.indexOf(q)===0||m.indexOf(q)===0)return 500+(p.athlete_count||0)/100;
    var words=q.split(/\s+/).filter(Boolean),hay=n+" "+m+" "+c+" "+(p.level||"").toLowerCase();
    if(words.every(function(w){return hay.indexOf(w)>=0}))return 100+(p.athlete_count||0)/100;return -1;
  }
  function badge(p,name){
    var b=el("span","pk-logo");b.setAttribute("aria-hidden","true");var u=logo(p);
    if(u){var im=new Image();im.alt="";im.src=u;im.referrerPolicy="no-referrer";im.onerror=function(){b.textContent=initials(name);b.classList.add("none")};b.appendChild(im)}
    else{b.textContent=initials(name);b.classList.add("none")}
    return b;
  }
  var uid=0;
  /* attach(input,{kind:"school"|"college"|"pro", multi:bool, onPick:function(program)}) */
  function attach(input,opt){
    if(!input||input._pk)return;input._pk=true;opt=opt||{};var kind=opt.kind,multi=!!opt.multi;
    input.removeAttribute("list");input.setAttribute("autocomplete","off");
    var id="pk"+(++uid),wrap=el("span","pk-wrap");input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
    var chip=el("span","pk-chosen");chip.hidden=true;wrap.insertBefore(chip,input);
    var box=el("ul","pk-list");box.id=id;box.setAttribute("role","listbox");box.hidden=true;wrap.appendChild(box);
    input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-expanded","false");input.setAttribute("aria-controls",id);
    var items=[],act=-1;
    function token(){if(!multi)return input.value;var parts=input.value.split(/[;,]/);return parts[parts.length-1]}
    function showChosen(){
      if(multi){chip.hidden=true;wrap.classList.remove("has-chip");return}
      var p=find(kind,input.value);chip.textContent="";
      if(p&&logo(p)){chip.appendChild(badge(p,p.name));chip.hidden=false;wrap.classList.add("has-chip");chip.title=(p.label||p.name)}
      else{chip.hidden=true;wrap.classList.remove("has-chip")}
    }
    function close(){box.hidden=true;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");act=-1}
    function choose(p){
      if(multi){var parts=input.value.split(/[;,]/).map(function(s){return s.trim()}).filter(Boolean);parts.pop();
        var nm=p.label||p.name;if(parts.map(key).indexOf(key(nm))<0&&parts.map(key).indexOf(p.key)<0)parts.push(nm);input.value=parts.join("; ")+"; "}
      else input.value=p.name;
      close();showChosen();if(opt.onPick)opt.onPick(p);input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();
    }
    function render(){
      var q=token().trim().toLowerCase();box.textContent="";items=[];act=-1;
      if(!progs){var w=el("li","pk-note","Loading…");box.appendChild(w);box.hidden=false;return}
      var L=list(kind);
      var hits=(q?L.map(function(p){return [score(p,q),p]}).filter(function(x){return x[0]>=0}).sort(function(a,b){return b[0]-a[0]}).map(function(x){return x[1]}):L.slice().sort(function(a,b){return (b.athlete_count||0)-(a.athlete_count||0)})).slice(0,8);
      hits.forEach(function(p,i){
        var li=el("li","pk-opt");li.id=id+"-"+i;li.setAttribute("role","option");li.setAttribute("aria-selected","false");
        li.appendChild(badge(p,p.name));var t=el("span","pk-t");t.appendChild(el("b",null,(window.ALShort?ALShort(p.label||p.name):p.label||p.name)));
        var sub=[kind==="school"?(p.city?p.city+", AZ":""):p.label&&p.label!==p.name?p.name:"",p.level,p.athlete_count?(p.athlete_count===1?"1 alum":p.athlete_count+" alumni"):""].filter(Boolean).join(" · ");
        if(sub)t.appendChild(el("small",null,sub));li.appendChild(t);
        li.addEventListener("mousedown",function(e){e.preventDefault();choose(p)});box.appendChild(li);items.push(p);
      });
      if(!hits.length&&q)box.appendChild(el("li","pk-note","Not in the list yet. Keep typing to add it as written."));
      box.hidden=!box.children.length;input.setAttribute("aria-expanded",box.hidden?"false":"true");
    }
    function move(d){if(!items.length)return;act=(act+d+items.length)%items.length;[].forEach.call(box.querySelectorAll(".pk-opt"),function(li,i){li.classList.toggle("on",i===act);li.setAttribute("aria-selected",i===act?"true":"false");if(i===act){input.setAttribute("aria-activedescendant",li.id);li.scrollIntoView({block:"nearest"})}})}
    input.addEventListener("focus",function(){load().then(render)});
    input.addEventListener("input",function(e){if(e.isTrusted===false&&box.hidden)return;load().then(function(){render();showChosen()})});
    input.addEventListener("keydown",function(e){
      if(e.key==="ArrowDown"){e.preventDefault();if(box.hidden)render();move(1)}
      else if(e.key==="ArrowUp"){e.preventDefault();move(-1)}
      else if(e.key==="Enter"&&!box.hidden&&act>=0){e.preventDefault();choose(items[act])}
      else if(e.key==="Escape"&&!box.hidden){e.stopPropagation();e.preventDefault();close()}
      else if(e.key==="Tab")close();
    });
    input.addEventListener("blur",function(){setTimeout(close,120);showChosen()});
    load().then(showChosen);
    input._pkRefresh=function(){load().then(showChosen)};
  }
  window.ALPick={attach:attach,find:find,load:load,logo:logo};
  /* wire up the athlete form and the Register form */
  function $(id){return document.getElementById(id)}
  function levelPick(sel){return function(p){var s=$(sel);if(!s||!p.level)return;if([].some.call(s.options,function(o){return o.value===p.level}))s.value=p.level}}
  attach($("aSchool"),{kind:"school",onPick:function(p){var c=$("aCity");if(c&&p.city)c.value=p.city}});
  attach($("aCollege"),{kind:"college",onPick:levelPick("aLevel")});
  attach($("aPro"),{kind:"pro",multi:true});
  attach($("rgSchool"),{kind:"school"});
  attach($("rgCollege"),{kind:"college"});
  attach($("rgPro"),{kind:"pro",multi:true});
  window.ALPick.refresh=function(){["aSchool","aCollege","rgSchool","rgCollege"].forEach(function(id){var i=$(id);if(i&&i._pkRefresh)i._pkRefresh()})};
})();
