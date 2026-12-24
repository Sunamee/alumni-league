  var AZ_MARK='<svg viewBox="-20 -20 40 22" aria-hidden="true" focusable="false"><path d="M-18 0 A18 18 0 0 1 18 0 Z" fill="#E9A92B"/><path d="M0 0 L-18 0 A18 18 0 0 1 -15.6 -9 Z M0 0 L-12.7 -12.7 A18 18 0 0 1 -4.7 -17.4 Z M0 0 L4.7 -17.4 A18 18 0 0 1 12.7 -12.7 Z M0 0 L15.6 -9 A18 18 0 0 1 18 0 Z" fill="#B8322D"/><path d="M0 -10 l2.9 6 6.6 .8 -4.9 4.5 1.3 6.5 -5.9 -3.3 -5.9 3.3 1.3 -6.5 -4.9 -4.5 6.6 -.8z" transform="translate(0 4) scale(.62)" fill="#B8632A" stroke="#FFFFFF" stroke-width="1.2"/></svg>';
  var TINT={"Basketball":"#C2551F","Football":"#1F5A3A","Baseball":"#9E2A2F","Softball":"#B07D12","Soccer":"#1C6B57","Volleyball":"#1E4F8F","Track & Field":"#A8401F","Cross Country":"#4E6B2A","Wrestling":"#5A2E6E","Swimming & Diving":"#0F6A8C","Tennis":"#6A8A1C","Golf":"#2F6B3B","Beach Volleyball":"#B5772A","Lacrosse":"#3A3F8F"};
  function tintOf(sp){return TINT[sp]||"#3B4A66"}
  function sportSlug(sp){return String(sp).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}
  function openSport(sp){$("fSport").value=sp;renderTable();location.hash="#athletes/"+sportSlug(sp)}
  function sportStats(a){return [[a.length,"Alumni"],[countAwards(a,"All-State"),"All-State"],[inCollege(a),"In college"],[inPros(a),"Pros"]]}
  function renderSports(){
    var box=$("sportGrid");box.textContent="";var L=athletes();
    SPORTS.map(function(sp){var a=L.filter(function(x){return x.sport===sp});return {sp:sp,a:a}})
      .sort(function(x,y){return y.a.length-x.a.length||x.sp.localeCompare(y.sp)})
      .forEach(function(o,rank){
        var card=el("article","sport"+(o.a.length?"":" zero"));card.style.setProperty("--tint",tintOf(o.sp));
        var mark=el("span","sport-mark");mark.innerHTML=AZ_MARK;card.appendChild(mark);
        var top=el("div","sport-top");top.appendChild(el("span","sport-rank",o.a.length?"#"+(rank+1)+" in Arizona":"No alumni yet"));
        var sh=el("button","sport-share");sh.type="button";sh.setAttribute("aria-label","Share the "+o.sp+" card");
        sh.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Share</span>';
        sh.onclick=function(e){e.stopPropagation();shareSport(o,sh)};top.appendChild(sh);card.appendChild(top);
        card.appendChild(el("h3","sport-name",o.sp));
        var n=el("div","sport-nums");
        var widest=0;
        sportStats(o.a).forEach(function(p){var t=Number(p[0]).toLocaleString();widest=Math.max(widest,t.length);var d=el("div","sport-stat");d.appendChild(el("strong","num",t));d.appendChild(el("span",null,p[1]));n.appendChild(d)});
        if(widest>=5)n.classList.add("long");else if(widest===4)n.classList.add("mid");
        card.appendChild(n);
        var go=el("button","sport-go",o.a.length?"View "+o.a.length.toLocaleString()+" alumni \u2192":"Add the first athlete \u2192");go.type="button";
        go.onclick=function(){if(o.a.length)openSport(o.sp);else{location.hash="#athletes";setTimeout(function(){var b=$("addBtn");if(b)b.click()},50)}};card.appendChild(go);
        box.appendChild(card);
      });
  }
  /* share a sport card as an image (1200x630, the size social sites use) plus a link */
  function sportImage(o){
    return (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){return new Promise(function(res){
      var W=1200,H=630,c=document.createElement("canvas");c.width=W;c.height=H;var g=c.getContext("2d"),tint=tintOf(o.sp);
      var bg=g.createLinearGradient(0,0,W,H);bg.addColorStop(0,tint);bg.addColorStop(.85,"#0E1B33");g.fillStyle=bg;g.fillRect(0,0,W,H);
      var gl=g.createRadialGradient(W*.2,H*.1,10,W*.2,H*.1,700);gl.addColorStop(0,"rgba(255,255,255,.18)");gl.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gl;g.fillRect(0,0,W,H);
      var img=new Image();
      img.onload=function(){
        g.globalAlpha=.13;g.drawImage(img,W-760,H-430,900,495);g.globalAlpha=1;
        var disp='"Barlow Condensed","Arial Narrow",Arial,sans-serif',body='"Public Sans",Arial,sans-serif';
        g.textAlign="center";g.fillStyle="#FFD08A";g.font="700 26px "+body;g.fillText("ALUMNI LEAGUE ARIZONA",W/2,80);
        g.fillStyle="#FFFFFF";g.font="800 112px "+disp;g.fillText(o.sp.toUpperCase(),W/2,205);
        var st=sportStats(o.a),cw=W/4;
        st.forEach(function(p,i){var x=cw*i+cw/2;g.fillStyle="#FFFFFF";g.font="800 120px "+disp;g.fillText(Number(p[0]).toLocaleString(),x,400);
          g.fillStyle="rgba(255,255,255,.8)";g.font="600 28px "+body;g.fillText(p[1].toUpperCase(),x,448);
          if(i){g.fillStyle="rgba(255,255,255,.22)";g.fillRect(cw*i,320,2,140)}});
        g.fillStyle="rgba(255,255,255,.75)";g.font="500 24px "+body;g.fillText("Every Arizona athlete. Every honor.",W/2,565);
        c.toBlob(function(b){res(b)},"image/png");
      };
      img.onerror=function(){c.toBlob(function(b){res(b)},"image/png")};
      img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(AZ_MARK.replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" '));
    })});
  }
  function shareSport(o,btn){
    var url=location.origin+location.pathname+"#athletes/"+sportSlug(o.sp),st=sportStats(o.a);
    var text=o.sp+" in Arizona: "+st.map(function(p){return Number(p[0]).toLocaleString()+" "+p[1].toLowerCase()}).join(", ")+".";
    var label=btn.querySelector("span");btn.disabled=true;label.textContent="Preparing…";
    function done(t){label.textContent=t;setTimeout(function(){label.textContent="Share";btn.disabled=false},2200)}
    sportImage(o).then(function(blob){
      var file=blob&&window.File?new File([blob],"alumni-league-"+sportSlug(o.sp)+".png",{type:"image/png"}):null;
      var data={title:"Alumni League Arizona \u00b7 "+o.sp,text:text,url:url};
      if(file&&navigator.canShare&&navigator.canShare({files:[file]}))return navigator.share(Object.assign({files:[file]},data)).then(function(){done("Shared")},function(){done("Share")});
      if(navigator.share)return navigator.share(data).then(function(){done("Shared")},function(){done("Share")});
      if(blob){var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="alumni-league-"+sportSlug(o.sp)+".png";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000)}
      var cp=navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(url):Promise.reject();
      cp.then(function(){done("Image saved, link copied")},function(){done("Image saved")});
    });
  }
