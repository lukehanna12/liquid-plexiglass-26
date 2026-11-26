import {Glass,glassEffect,ContinuousScene,createCanvasRenderer} from "../web/index.mjs";
const W=768,H=512,back=document.querySelector("#back"),canvas=document.querySelector("#glass"),status=document.querySelector("#status"),ctx=back.getContext("2d");
const g=ctx.createLinearGradient(0,0,W,H);for(const [t,c] of [[0,"#1c3146"],[.35,"#df9b67"],[.67,"#607a9a"],[1,"#173b48"]])g.addColorStop(t,c);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);for(let i=0;i<25;i++){ctx.fillStyle=i%2?"#e4b392":"#334e65";ctx.fillRect(i*35,0,8,H);}ctx.fillStyle="#f5ece1";ctx.font="bold 124px system-ui";ctx.fillText("OPTICS",84,290);
const image=ctx.getImageData(0,0,W,H),decode=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4};const src=Float32Array.from(image.data,(v,i)=>i%4===3?v/255:decode(v));
const scene=new ContinuousScene(W,H,src);let renderer,raf=0,state={pointer:[W/2,H/2,0,0],hover:0,press:0};
try{renderer=await createCanvasRenderer(canvas,scene,{integrator:"direct"});const controls=["style","scheme","shape","zoom","interactive"].map(id=>document.getElementById(id));
function draw(){const [style,scheme,shape,zoom,interactive]=controls;const z=Number(zoom.value),rect=shape.value==="circle"?[262,134,244,244]:[144,158,480,196];const surface=glassEffect({id:"studio",rect,shape:shape.value,radii:[38,38,38,38],glass:new Glass({style:style.value,scheme:scheme.value,interactive:interactive.checked})});const origin=[W/2-W/(2*z),H/2-H/(2*z)];
const bounds=canvas.getBoundingClientRect(),physicalScale=devicePixelRatio*(window.visualViewport?.scale??1);
const width=Math.max(1,Math.round(bounds.width*physicalScale)),height=Math.max(1,Math.round(width*H/W));
if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
back.style.transform="scale("+z+")";
try{renderer.draw(surface,{origin,density:width/W,magnification:z,samples:2},state);status.textContent=renderer.lastRoute+" | "+z.toFixed(2)+"× | "+width+" x "+height+" physical pixels | continuous geometry";}catch(e){status.textContent="Render rejected: "+e.message;}}
function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw();});}
for(const el of controls)el.addEventListener("input",schedule);
const observer=new ResizeObserver(schedule);observer.observe(canvas);
window.addEventListener("resize",schedule);window.visualViewport?.addEventListener("resize",schedule);
let dprQuery;function watchDPR(){dprQuery?.removeEventListener("change",watchDPR);dprQuery=matchMedia("(resolution: "+devicePixelRatio+"dppx)");dprQuery.addEventListener("change",watchDPR,{once:true});schedule();}watchDPR();
canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect(),z=Number(controls[3].value);state.pointer=[W/2+(e.clientX-r.left-r.width/2)*W/r.width/z,H/2+(e.clientY-r.top-r.height/2)*H/r.height/z,0,0];state.hover=1;draw()});canvas.addEventListener("pointerleave",()=>{state.hover=0;state.press=0;draw()});canvas.addEventListener("pointerdown",()=>{state.press=1;draw()});window.addEventListener("pointerup",()=>{state.press=0;draw()});draw();window.addEventListener("pagehide",()=>{observer.disconnect();dprQuery?.removeEventListener("change",watchDPR);window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);cancelAnimationFrame(raf);renderer.dispose();},{once:true});
}catch(e){status.textContent="WebGPU unavailable: "+e.message;console.error(e);}
