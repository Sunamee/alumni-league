/* Home page ads: 728x90 leaderboard and 300x250 medium rectangle.
   Live ads come from the ads table (admin.html > Ads). With none running, each slot shows a
   sample ad, labeled as a sample, so sponsors can see the placement. */
(function(){
  var SIZE={leaderboard:[728,90],rectangle:[300,250]};
  var NS="http://www.w3.org/2000/svg";
  function svg(w,h,body,label){
    var s='<svg xmlns="'+NS+'" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="'+label+'">'+body+'</svg>';
    var d=document.createElement("div");d.innerHTML=s;return d.firstChild;
  }
  var DISP='font-family="Barlow Condensed,Arial Narrow,system-ui,sans-serif" font-weight="800"';
  var BODY='font-family="Public Sans,system-ui,-apple-system,Segoe UI,sans-serif"';
  /* original sample artwork: a sportswear-style ad and an airline-style ad, in both sizes */
  var PLANE='<g fill="#FFFFFF"><path d="M8 24 C8 20 12 18 18 18 L92 18 C104 18 112 21 116 24 C112 27 104 30 92 30 L18 30 C12 30 8 28 8 24 Z"/>'+
    '<path d="M50 24 L74 24 L52 48 L42 48 Z"/><path d="M52 24 L72 24 L56 4 L48 4 Z" opacity=".85"/><path d="M12 22 L22 22 L14 6 L8 6 Z"/></g>';
  var SAMPLES={
    leaderboard:[
      function(){return svg(728,90,
        '<defs><linearGradient id="adS1" x1="0" x2="1"><stop offset="0" stop-color="#121417"/><stop offset="1" stop-color="#22262C"/></linearGradient></defs>'+
        '<rect width="728" height="90" fill="url(#adS1)"/>'+
        '<g fill="#F2622E"><path d="M470 90 L520 0 L548 0 L498 90 Z"/><path d="M512 90 L562 0 L578 0 L528 90 Z" opacity=".75"/><path d="M542 90 L592 0 L600 0 L550 90 Z" opacity=".5"/></g>'+
        '<rect x="16" y="22" width="112" height="46" rx="6" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-dasharray="4 4"/>'+
        '<text x="72" y="50" text-anchor="middle" fill="#FFFFFF" fill-opacity=".8" '+BODY+' font-size="12" font-weight="700" letter-spacing="1.5">YOUR BRAND</text>'+
        '<text x="150" y="50" fill="#FFFFFF" '+DISP+' font-size="36" textLength="290" lengthAdjust="spacingAndGlyphs">BUILT FOR GAME DAY.</text>'+
        '<text x="151" y="72" fill="#C9CED6" '+BODY+' font-size="13" textLength="230" lengthAdjust="spacingAndGlyphs">Training gear made for Arizona heat.</text>'+
        '<rect x="612" y="28" width="100" height="34" rx="17" fill="#F2622E"/>'+
        '<text x="662" y="50" text-anchor="middle" fill="#FFFFFF" '+BODY+' font-size="14" font-weight="800">Shop now</text>',
        "Sample sportswear ad: Built for game day")},
      function(){return svg(728,90,
        '<defs><linearGradient id="adA1" x1="0" x2="1"><stop offset="0" stop-color="#1B3A8C"/><stop offset=".7" stop-color="#2F5FC4"/><stop offset="1" stop-color="#F0A63A"/></linearGradient></defs>'+
        '<rect width="728" height="90" fill="url(#adA1)"/><circle cx="640" cy="88" r="46" fill="#FFD27A" opacity=".55"/>'+
        '<g transform="translate(508 26) scale(.78)">'+PLANE+'</g>'+
        '<rect x="16" y="22" width="112" height="46" rx="6" fill="none" stroke="#FFFFFF" stroke-opacity=".6" stroke-dasharray="4 4"/>'+
        '<text x="72" y="50" text-anchor="middle" fill="#FFFFFF" '+BODY+' font-size="12" font-weight="700" letter-spacing="1.5">YOUR AIRLINE</text>'+
        '<text x="150" y="50" fill="#FFFFFF" '+DISP+' font-size="36" textLength="330" lengthAdjust="spacingAndGlyphs">FLY TO THE AWAY GAME.</text>'+
        '<text x="151" y="72" fill="#DCE6FA" '+BODY+' font-size="13" textLength="190" lengthAdjust="spacingAndGlyphs">Low fares for every road trip.</text>'+
        '<rect x="612" y="28" width="100" height="34" rx="17" fill="#FFFFFF"/>'+
        '<text x="662" y="50" text-anchor="middle" fill="#1B3A8C" '+BODY+' font-size="14" font-weight="800">Book now</text>',
        "Sample airline ad: Fly to the away game")}
    ],
    rectangle:[
      function(){return svg(300,250,
        '<defs><linearGradient id="adA2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B3A8C"/><stop offset=".62" stop-color="#3567CF"/><stop offset="1" stop-color="#F0A63A"/></linearGradient></defs>'+
        '<rect width="300" height="250" fill="url(#adA2)"/><circle cx="236" cy="236" r="62" fill="#FFD27A" opacity=".5"/>'+
        '<path d="M0 222 L40 196 L70 210 L112 178 L150 206 L190 184 L230 214 L270 192 L300 206 L300 250 L0 250 Z" fill="#7A3B1C" opacity=".55"/>'+
        '<g transform="translate(156 112) scale(1)">'+PLANE+'</g>'+
        '<text x="20" y="44" fill="#FFFFFF" '+DISP+' font-size="34" textLength="150" lengthAdjust="spacingAndGlyphs">FLY TO THE</text>'+
        '<text x="20" y="78" fill="#FFFFFF" '+DISP+' font-size="34" textLength="150" lengthAdjust="spacingAndGlyphs">AWAY GAME.</text>'+
        '<text x="21" y="104" fill="#DCE6FA" '+BODY+' font-size="12.5" textLength="180" lengthAdjust="spacingAndGlyphs">Low fares for every road trip.</text>'+
        '<rect x="20" y="188" width="104" height="34" rx="17" fill="#FFFFFF"/>'+
        '<text x="72" y="210" text-anchor="middle" fill="#1B3A8C" '+BODY+' font-size="14" font-weight="800">Book now</text>'+
        '<rect x="150" y="190" width="130" height="30" rx="6" fill="none" stroke="#FFFFFF" stroke-opacity=".7" stroke-dasharray="4 4"/>'+
        '<text x="215" y="210" text-anchor="middle" fill="#FFFFFF" '+BODY+' font-size="11" font-weight="700" letter-spacing="1.5">YOUR AIRLINE</text>',
        "Sample airline ad: Fly to the away game")},
      function(){return svg(300,250,
        '<rect width="300" height="250" fill="#121417"/>'+
        '<g fill="#F2622E"><path d="M150 250 L262 0 L300 0 L300 18 L196 250 Z"/><path d="M212 250 L300 54 L300 92 L240 250 Z" opacity=".7"/><path d="M262 250 L300 166 L300 250 Z" opacity=".45"/></g>'+
        '<text x="20" y="50" fill="#FFFFFF" '+DISP+' font-size="38" textLength="150" lengthAdjust="spacingAndGlyphs">BUILT FOR</text>'+
        '<text x="20" y="88" fill="#FFFFFF" '+DISP+' font-size="38" textLength="150" lengthAdjust="spacingAndGlyphs">GAME DAY.</text>'+
        '<text x="21" y="114" fill="#C9CED6" '+BODY+' font-size="12.5" textLength="160" lengthAdjust="spacingAndGlyphs">Gear made for Arizona heat.</text>'+
        '<rect x="20" y="188" width="104" height="34" rx="17" fill="#F2622E"/>'+
        '<text x="72" y="210" text-anchor="middle" fill="#FFFFFF" '+BODY+' font-size="14" font-weight="800">Shop now</text>'+
        '<rect x="20" y="140" width="118" height="30" rx="6" fill="none" stroke="#FFFFFF" stroke-opacity=".55" stroke-dasharray="4 4"/>'+
        '<text x="79" y="160" text-anchor="middle" fill="#FFFFFF" fill-opacity=".85" '+BODY+' font-size="11" font-weight="700" letter-spacing="1.5">YOUR BRAND</text>',
        "Sample sportswear ad: Built for game day")}
    ]
  };
  function pick(list){
    var tot=0;list.forEach(function(a){tot+=Math.max(1,a.weight||1)});
    var r=Math.random()*tot;for(var i=0;i<list.length;i++){r-=Math.max(1,list[i].weight||1);if(r<0)return list[i]}
    return list[0];
  }
  function srcOf(a){return a.image_path&&window.AL&&AL.mediaUrl?AL.mediaUrl(a.image_path):a.image_url}
  function paint(box,ad,sampleIdx){
    var slot=box.getAttribute("data-ad-slot"),sz=SIZE[slot];if(!sz)return;
    box.textContent="";
    var lab=document.createElement("div");lab.className="ad-label";lab.textContent="Advertisement";box.appendChild(lab);
    var frame=document.createElement(ad?"a":"div");frame.className="ad-frame";frame.style.maxWidth=sz[0]+"px";frame.style.aspectRatio=sz[0]+" / "+sz[1];
    if(ad){
      frame.href=ad.click_url;frame.target="_blank";frame.rel="sponsored noopener noreferrer";
      frame.setAttribute("aria-label","Advertisement: "+ad.advertiser+" (opens in a new tab)");
      var img=new Image(sz[0],sz[1]);img.alt=ad.alt;img.decoding="async";img.src=srcOf(ad);
      img.onerror=function(){paint(box,null,sampleIdx)};
      frame.appendChild(img);
    }else{
      var list=SAMPLES[slot];frame.appendChild(list[sampleIdx%list.length]());frame.classList.add("sample");
      var tag=document.createElement("span");tag.className="ad-sample";tag.textContent="Sample ad";frame.appendChild(tag);
    }
    box.appendChild(frame);box.hidden=false;
  }
  var boxes=[].slice.call(document.querySelectorAll("[data-ad-slot]"));
  if(!boxes.length)return;
  var showSamples=!window.AL_CONFIG||window.AL_CONFIG.showExamples!==false||!!(window.AL&&AL.isAdmin);
  var start=Math.floor(Math.random()*2);
  function render(live){
    boxes.forEach(function(b,i){
      var slot=b.getAttribute("data-ad-slot"),mine=(live||[]).filter(function(a){return a.slot===slot&&srcOf(a)});
      if(mine.length)paint(b,pick(mine),0);
      else if(showSamples)paint(b,null,start);   // one slot shows the sportswear sample, the other the airline one
      else{b.hidden=true;b.textContent=""}
    });
  }
  render(null);
  if(window.AL&&AL.sb&&!AL.demo){
    AL.sb.from("ads_live").select("id,slot,advertiser,alt,image_path,image_url,click_url,weight").limit(200).then(function(r){if(r&&r.data&&r.data.length)render(r.data)},function(){});
  }
})();
