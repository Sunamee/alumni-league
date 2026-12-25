/* Sports dropdown in the main menu */
(function(){
  var btn=document.getElementById("sportsMenuBtn"),menu=document.getElementById("sportsMenu");if(!btn||!menu)return;
  function place(){var r=btn.parentNode.getBoundingClientRect(),w=menu.offsetWidth;var left=Math.max(12,Math.min(r.left,window.innerWidth-w-12));menu.style.left=left+"px";menu.style.top=Math.round(r.bottom+6)+"px"}
  function open(focus){menu.hidden=false;btn.setAttribute("aria-expanded","true");place();if(focus){var a=menu.querySelector("a");if(a)a.focus()}}
  function close(back){viaHover=false;if(menu.hidden)return;menu.hidden=true;btn.setAttribute("aria-expanded","false");if(back)btn.focus()}
  var viaHover=false;
  btn.addEventListener("click",function(e){e.stopPropagation();if(menu.hidden){open(e.detail===0)}else if(viaHover){viaHover=false}else close()});
  var li=btn.parentNode,t=null,fine=window.matchMedia&&matchMedia("(hover:hover) and (pointer:fine)").matches;
  if(fine){li.addEventListener("mouseenter",function(){clearTimeout(t);if(menu.hidden){viaHover=true;open(false)}});li.addEventListener("mouseleave",function(){t=setTimeout(close,220)});
    menu.addEventListener("mouseenter",function(){clearTimeout(t)});menu.addEventListener("mouseleave",function(){t=setTimeout(close,220)})}
  document.addEventListener("click",function(e){if(!menu.contains(e.target)&&e.target!==btn)close()});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!menu.hidden){e.preventDefault();close(true)}});
  menu.addEventListener("keydown",function(e){
    var L=[].slice.call(menu.querySelectorAll("a")),i=L.indexOf(document.activeElement);if(i<0)return;
    var cols=window.innerWidth<=600?2:3,n=null;
    if(e.key==="ArrowDown")n=i===0?1:Math.min(L.length-1,i+cols);else if(e.key==="ArrowUp")n=i<=cols?0:i-cols;else if(e.key==="ArrowRight")n=Math.min(L.length-1,i+1);else if(e.key==="ArrowLeft")n=Math.max(0,i-1);else if(e.key==="Home")n=0;else if(e.key==="End")n=L.length-1;else if(e.key==="Tab"){close();return}
    if(n!=null){e.preventDefault();L[n].focus()}
  });
  menu.addEventListener("click",function(e){if(e.target.closest("a"))close()});
  window.addEventListener("resize",function(){if(!menu.hidden)place()});window.addEventListener("scroll",function(){if(!menu.hidden)place()},{passive:true});
  window.addEventListener("hashchange",function(){close()});
})();
