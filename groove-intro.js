/* Grooveville's universal cinematic entrance. No audio or video downloads. */
(function(){
"use strict";
const cities=Object.freeze({"charlotte.grooveville.org":"Charlotte","grooveville.org":"Grooveville","www.grooveville.org":"Grooveville"});
const sessionKey="gvIntro-universe-v1", city=()=>cities[location.hostname.toLowerCase()]||cities["grooveville.org"];
let active;
function shouldStart(route,preview){if(preview||route!=="home"||active)return false;try{return !sessionStorage.getItem(sessionKey)}catch{return !window.__gvIntroSeen}}
function paintBall(canvas){
  const ctx=canvas.getContext("2d");if(!ctx)return;
  const n=canvas.width=canvas.height=360,c=n/2,r=166;
  ctx.save();ctx.beginPath();ctx.arc(c,c,r,0,Math.PI*2);ctx.clip();
  const g=ctx.createRadialGradient(c-58,c-72,3,c,c,r);
  g.addColorStop(0,"#f7ede8");g.addColorStop(.35,"#8f708b");g.addColorStop(.75,"#281d39");g.addColorStop(1,"#9c93ac");ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
  const project=(a,b)=>[c+r*Math.cos(a)*Math.sin(b),c+r*Math.sin(a)];const colors=["#f7d2bc","#9caecb","#b9b5df","#3b3044","#233f58","#eadde1","#cc8f91","#59788c"];
  for(let y=0;y<21;y++){const a=-Math.PI/2+y*Math.PI/21,b=a+Math.PI/21;for(let x=0;x<30;x++){
    const q=-Math.PI/2+x*Math.PI/30,s=q+Math.PI/30;const pts=[project(a,q),project(a,s),project(b,s),project(b,q)];
    ctx.beginPath();pts.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();
    ctx.globalAlpha=.35+.38*Math.max(0,Math.cos((q+.35)*1.5)*Math.cos(a+.5));ctx.fillStyle=colors[Math.floor(Math.abs(Math.sin((x+2)*9.7+y*12.1))*colors.length)%colors.length];ctx.fill();
    ctx.globalAlpha=.89;ctx.strokeStyle="#1a1026";ctx.lineWidth=1.15;ctx.stroke();
  }}
  ctx.globalAlpha=1;const shine=ctx.createRadialGradient(c-60,c-78,0,c-60,c-78,105);shine.addColorStop(0,"#fff9");shine.addColorStop(1,"#fff0");ctx.fillStyle=shine;ctx.fillRect(0,0,n,n);
  ctx.save();ctx.translate(c,c+4);ctx.beginPath();for(let i=0;i<=200;i++){const t=i*Math.PI*2/200,x=116*Math.sin(t),y=50*Math.sin(t)*Math.cos(t);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
  ctx.lineCap="round";ctx.lineJoin="round";ctx.shadowColor="#ff7840";ctx.shadowBlur=22;ctx.strokeStyle="#f5b497";ctx.lineWidth=13;ctx.stroke();ctx.shadowBlur=9;ctx.strokeStyle="#fff0d6";ctx.lineWidth=5;ctx.stroke();ctx.restore();ctx.restore();
  ctx.beginPath();ctx.arc(c,c,r-1,0,Math.PI*2);ctx.lineWidth=2;ctx.strokeStyle="#e8d7e2a8";ctx.stroke();
}
function start({logo="/logo.webp",preview=false}={}){
 if(active||preview)return;window.__gvIntroSeen=true;try{sessionStorage.setItem(sessionKey,"1")}catch{}
 const fallback=matchMedia("(prefers-reduced-motion: reduce)").matches||!!(navigator.connection&&(navigator.connection.saveData||/2g/.test(navigator.connection.effectiveType||"")));
 const oldFocus=document.activeElement, oldOverflow=document.body.style.overflow;
 const el=document.createElement("dialog");el.className="gv-cinema";el.setAttribute("aria-label","Welcome to Grooveville LLC");
 el.innerHTML='<div class="gv-space-scene" aria-hidden="true"></div><div class="gv-space-shade" aria-hidden="true"></div><div class="gv-space-beams" aria-hidden="true"></div><div class="gv-disco" aria-hidden="true"><canvas width="360" height="360"></canvas></div><div class="gv-space-glint" aria-hidden="true"></div><div class="gv-intro-brand"><img class="gv-intro-logo" alt="Grooveville LLC"><div class="gv-intro-wordmark">GROOVEVILLE LLC</div><div class="gv-welcome-text"><span>WELCOME TO</span><h2></h2></div><button class="gv-enter" type="button">Enter Grooveville →</button></div><button class="gv-skip" type="button">Skip Intro →</button>';
 el.querySelector("img").src=logo;el.querySelector("h2").textContent=city().toUpperCase();
 const skip=el.querySelector(".gv-skip"),enter=el.querySelector(".gv-enter"),brand=el.querySelector(".gv-intro-brand");
 enter.disabled=true;brand.setAttribute("aria-hidden","true");document.body.append(el);document.body.style.overflow="hidden";
 let timer,welcomed=false;
 function welcome(){if(welcomed)return;welcomed=true;clearTimeout(timer);el.classList.remove("playing");el.classList.add("welcome");skip.hidden=true;enter.disabled=false;brand.removeAttribute("aria-hidden");enter.focus({preventScroll:true})}
 function finish(){if(!welcomed){welcome();return}clearTimeout(timer);window.removeEventListener("hashchange",routeStop);document.body.style.overflow=oldOverflow;if(el.open&&typeof el.close==="function")el.close();el.remove();active=null;const h=document.querySelector("#app h1");if(h){h.setAttribute("tabindex","-1");h.focus({preventScroll:true})}else oldFocus?.focus?.()}
 function routeStop(){if(!/^#?(?:home)?$/.test(location.hash)){welcome();finish()}}
 el.addEventListener("cancel",e=>{e.preventDefault();welcomed?finish():welcome()});el.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();welcomed?finish():welcome()}});
 skip.addEventListener("click",welcome);enter.addEventListener("click",finish);window.addEventListener("hashchange",routeStop);active={welcome,finish};
 paintBall(el.querySelector("canvas"));
 if(typeof el.showModal==="function")el.showModal();else{el.setAttribute("open","");el.setAttribute("role","dialog");el.setAttribute("aria-modal","true")}
 if(fallback){welcome();return}el.classList.add("playing");skip.focus({preventScroll:true});timer=setTimeout(welcome,10000);
}
window.GrooveIntro=Object.freeze({shouldStart,start,welcome:()=>active?.welcome(),city});
if(window.GV)GV.startIntro?.();
})();
