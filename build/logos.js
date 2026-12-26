/* Program logos: real high school, college and pro logos from the programs table (set on /program).
   Anything without a logo keeps its initials badge. */
(function(){
  var map={},loaded=false;
  function key(t){return String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}
  function src(p){if(p.logo_path&&window.AL&&AL.mediaUrl)return AL.mediaUrl(p.logo_path);return p.logo_url||null}
  function find(kind,k){
    if(!k)return null;var tries=kind==="school"?[k,k+"-high-school"]:kind==="college"?[k,k+"-university","university-of-"+k,k+"-college"]:[k];
    for(var i=0;i<tries.length;i++){var p=map[kind+":"+tries[i]]||alias[kind+":"+tries[i]];if(p)return p}
    return null;
  }
  var alias={};
  function get(kind,name){var p=find(kind,key(name));return p?src(p):null}
  function proFor(team){
    var parts=String(team||"").split(";");
    for(var i=0;i<parts.length;i++){var t=parts[i].trim();if(!t)continue;var p=find("pro",key(t));if(p&&src(p))return {name:p.label||p.name,src:src(p)}}
    return null;
  }
  /* put the logo inside an initials badge; if the image fails, the initials come back */
  function fill(box,url,title){
    if(!box||!url)return false;
    var keep=box.textContent,img=new Image();img.alt="";img.decoding="async";img.loading="lazy";img.referrerPolicy="no-referrer";
    img.onerror=function(){box.classList.remove("has-logo");box.textContent=keep};
    img.src=url;box.textContent="";box.appendChild(img);box.classList.add("has-logo");if(title)box.title=title;
    return true;
  }
  function apply(box,kind,name){return fill(box,get(kind,name))}
  function applyKey(box,kind,k){var p=find(kind,k);return p?fill(box,src(p)):false}
  function proBadge(team){
    var p=proFor(team);if(!p)return null;
    var s=document.createElement("span");s.className="plogo";s.setAttribute("role","img");s.setAttribute("aria-label",p.name);s.textContent="";
    fill(s,p.src,p.name);return s;
  }
  function info(kind,name){var p=find(kind,key(name));return p?{name:p.label||p.name,short:p.name,src:src(p),place:[p.city,p.state].filter(Boolean).join(", ")}:null}
  function place(kind,name){var i=info(kind,name);return i&&i.place||""}
  window.ALLogos={key:key,get:get,info:info,place:place,fill:fill,apply:apply,applyKey:applyKey,proBadge:proBadge,ready:function(){return loaded}};
  function done(rows){
    map={};alias={};(rows||[]).forEach(function(p){map[p.kind+":"+p.key]=p;if(p.label)alias[p.kind+":"+key(p.label)]=p});loaded=true;
    if(window.ALData&&ALData.rerender)ALData.rerender();else document.dispatchEvent(new Event("al:data"));
  }
  function load(){
    if(!window.AL||!AL.sb||AL.demo){loaded=true;return}
    AL.sb.from("program_logos").select("kind,key,name,label,logo_url,logo_path,city,state").limit(5000).then(function(r){done(r&&r.data)},function(){loaded=true});
  }
  load();
  window.addEventListener("al:logos",load);
})();
