// Public notification endpoints plus expressly authored portable transitions.
// No native animation timing, smoke field or private NotificationCenter graph inferred.
import {shellLayer,shellLayout,shellStroke,shellNativeLayer} from "./shell-layout.mjs";
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
const phases=["hidden","entering","visible","exiting","dismissed"];
const reasons=["close","timeout","swipe","action","clear"];
const events=["show","arrive","hover","leave","expand","collapse","press","release","swipe","timeout","close","action","clear","finish","cancel"];
const validState=s=>Boolean(s&&["banner","alert"].includes(s.style)&&Number.isSafeInteger(s.groupCount)&&s.groupCount>=1&&s.groupCount<=10000&&phases.includes(s.phase)&&["hover","expanded","pressed","activate"].every(k=>typeof s[k]==="boolean")&&(s.reason===null||reasons.includes(s.reason)));
export function notificationState(style="banner",groupCount=1){
 if(!["banner","alert"].includes(style)||!Number.isSafeInteger(groupCount)||groupCount<1||groupCount>10000)throw RangeError("Invalid notification");
 return Object.freeze({style,groupCount,phase:"hidden",hover:false,expanded:false,pressed:false,reason:null,activate:false});
}
export function advanceNotification(state,event,{inside=true}={}){
 if(!validState(state)||!events.includes(event)||typeof inside!=="boolean")throw RangeError("Invalid notification state/event");
 let s={...state,activate:false};
 const exit=reason=>{s={...s,phase:"exiting",reason,hover:false,pressed:false,activate:reason==="action"};};
 if(event==="show"&&["hidden","dismissed"].includes(s.phase))s={...notificationState(s.style,s.groupCount),phase:"entering"};
 else if(event==="arrive"&&s.phase==="entering")s.phase="visible";
 else if(event==="finish"&&s.phase==="exiting"){s.phase="dismissed";s.expanded=false;}
 else if(["entering","visible"].includes(s.phase)){
  if(event==="hover")s.hover=true;
  else if(event==="leave"){s.hover=false;s.pressed=false;}
  else if(event==="expand")s.expanded=true;
  else if(event==="collapse")s.expanded=false;
  else if(event==="press")s.pressed=inside;
  else if(event==="release"){if(s.pressed&&inside){if(s.groupCount>1&&!s.expanded)s.expanded=true;else exit("action");}s.pressed=false;}
  else if(event==="cancel")s.pressed=false;
  else if(event==="timeout"){if(s.style==="banner"&&!s.hover&&!s.pressed)exit("timeout");}
  else if(reasons.includes(event))exit(event);
 }
 return Object.freeze(s);
}
// Portable point-space geometry. Host may replace the observed-unspecified
// notification dimensions, radii and offsets; no layout snapping is inferred.
export function notificationLayout(state,{screen=[0,0,1710,1107],width=344,height=57,margin=16,top=50,gap=8,scheme="dark",radius=20,subdued=false}={}){
 if(!validState(state)||!finite(screen,4)||screen[2]<=0||screen[3]<=0||![width,height,margin,top,gap,radius].every(Number.isFinite)||width<=0||height<=0||margin<0||top<0||gap<0||radius<0||radius>Math.min(width,height)/2||width+margin>screen[2]||height+top>screen[3]||!["light","dark"].includes(scheme)||typeof subdued!=="boolean")throw RangeError("Invalid notification layout");
 const x=screen[0]+screen[2]-margin-width,y=screen[1]+top,rect=[x,y,width,height],layers=[],cards=[];
 if(!["hidden","dismissed"].includes(state.phase)){
  const count=state.expanded?Math.min(state.groupCount,Math.max(1,Math.floor((screen[3]-top+gap)/(height+gap))),32):Math.min(state.groupCount,3);
  for(let i=count-1;i>=0;i--){
   const r=state.expanded?[x,y+i*(height+gap),width,height]:[x+i*4,y+i*5,width-i*8,height];
   if(r[2]<=0)throw RangeError("Invalid stack width");
   cards.unshift(r);layers.push(shellNativeLayer("notification-"+i,r,Math.min(radius,r[2]/2,height/2),scheme,subdued?"notification-subdued":"notification"));
  }
  if(state.hover){
   const close=[x-7,y-7,22,22];layers.push(shellLayer("notification-close",close,11,scheme,"solid",scheme==="dark"?[.18,.18,.19,.96]:[.95,.95,.96,.96]));
   const cx=close[0]+11,cy=close[1]+11,c=scheme==="dark"?[1,1,1,.9]:[0,0,0,.9];
   layers.push(shellStroke("notification-close-x1",[cx-3,cy-3],[cx+3,cy+3],1.5,scheme,c),shellStroke("notification-close-x2",[cx+3,cy-3],[cx-3,cy+3],1.5,scheme,c));
  }
 }
 return shellLayout("notification",rect,layers,{cards,close:[x-7,y-7,22,22],action:[x,y,width,height]},{state});
}
// Authored X-close timing carried from DoFinances research; other curves are
// deliberately portable. Progress may instead be supplied by a measured host.
export function notificationDuration(reason){
 if(reason!==null&&!reasons.includes(reason))throw RangeError("Invalid notification cause");
 return reason==="close"?440:reason==="swipe"?220:reason===null?260:180;
}
export function notificationPose(state,progress,width,height){
 if(!validState(state)||!Number.isFinite(progress)||!Number.isFinite(width)||width<=0||!Number.isFinite(height)||height<=0)throw RangeError("Invalid notification pose");
 const t=ease(progress);
 if(state.phase==="hidden"||state.phase==="dismissed")return Object.freeze({translation:[0,0],scale:[1,1],opacity:0});
 if(state.phase==="entering")return Object.freeze({translation:[(1-t)*width,0],scale:[1,1],opacity:t});
 if(state.phase==="exiting"){
  if(state.reason==="close")return Object.freeze({translation:[0,-1.15*t],scale:[1+.085*t,1+.065*t],opacity:1-t});
  if(state.reason==="swipe")return Object.freeze({translation:[width*t,0],scale:[1,1],opacity:1-t});
  return Object.freeze({translation:[0,-height*.08*t],scale:[1-.02*t,1-.02*t],opacity:1-t});
 }
 return Object.freeze({translation:[0,0],scale:[1,1],opacity:1});
}
export function applyNotificationPose(shell,pose){
 if(shell?.kind!=="notification"||!finite(pose?.translation,2)||!finite(pose.scale,2)||pose.scale.some(x=>x<=0)||!Number.isFinite(pose.opacity)||pose.opacity<0||pose.opacity>1)throw RangeError("Invalid notification pose");
 const [x,y,w,h]=shell.rect,point=p=>[x+w/2+(p[0]-x-w/2)*pose.scale[0]+pose.translation[0],y+h/2+(p[1]-y-h/2)*pose.scale[1]+pose.translation[1]],transform=r=>[x+w/2+(r[0]-x-w/2)*pose.scale[0]+pose.translation[0],y+h/2+(r[1]-y-h/2)*pose.scale[1]+pose.translation[1],r[2]*pose.scale[0],r[3]*pose.scale[1]];
 return shellLayout("notification",transform(shell.rect),shell.layers.map(l=>l.segment?shellStroke(l.id,point(l.segment[0]),point(l.segment[1]),2*l.radius*Math.min(...pose.scale),l.scheme,l.color,l.opacity*pose.opacity):l.nativeProfile?shellNativeLayer(l.id,transform(l.rect),l.radius*Math.min(...pose.scale),l.scheme,l.nativeProfile,l.opacity*pose.opacity):shellLayer(l.id,transform(l.rect),l.radius*Math.min(...pose.scale),l.scheme,l.kind,l.color,l.opacity*pose.opacity)),{cards:shell.regions.cards.map(transform),close:transform(shell.regions.close),action:transform(shell.regions.action)},{state:shell.state});
}

// Portable drag/hit policy; host supplies the displacement and threshold.
export function notificationDragPose(offset,width,threshold){
 if(!Number.isFinite(offset)||!Number.isFinite(width)||width<=0||!Number.isFinite(threshold)||threshold<=0)throw RangeError("Invalid notification drag");
 const x=Math.max(0,offset);return Object.freeze({translation:[x,0],scale:[1,1],opacity:1-clamp(x/width),dismiss:x>=threshold});
}
export function notificationHitTest(shell,x,y){
 if(shell?.kind!=="notification"||!Number.isFinite(x)||!Number.isFinite(y))throw RangeError("Invalid notification hit");
 const inside=r=>x>=r[0]&&x<=r[0]+r[2]&&y>=r[1]&&y<=r[1]+r[3];
 if(shell.state.hover&&inside(shell.regions.close))return "close";
 return shell.regions.cards.some(inside)?"card":null;
}

// Admitted 25F80 synthetic banner typography: host CoreText at 13 points,
// semibold title and regular body, line break width 274. Lines are counted
// before title/body caps. The number of hard terminations in the first four body lines is a host
// metric (not final height). No private text renderer is reconstructed.
export function nativeNotificationIntrinsic({titleLines,bodyLines,bodyPrefixHardBreaks=0}={}){
 if(!Number.isSafeInteger(titleLines)||titleLines<1||titleLines>4096||!Number.isSafeInteger(bodyLines)||bodyLines<1||bodyLines>4096||!Number.isSafeInteger(bodyPrefixHardBreaks)||![0,4].includes(bodyPrefixHardBreaks)||bodyPrefixHardBreaks!==0&&bodyLines<=4)throw RangeError("Invalid native banner line metrics");
 const titleHeight=titleLines>2?31.5:16*titleLines,bodyHeight=bodyLines>4?63.5:16*bodyLines;
 const height=25+titleHeight+bodyHeight+(bodyLines>4&&bodyPrefixHardBreaks===4?.5:0);
 return Object.freeze({width:344,height,titleHeight,bodyHeight,bodyOffset:12+titleHeight,textLeading:58,lineWidth:274,scope:"bounded-native-banner-lines"});
}
export function nativeNotificationLayout(state,metrics,{screen=[0,0,1710,1107],scheme="dark",radius=20,subdued=false}={}){
 if(!validState(state)||state.style!=="banner"||state.groupCount!==1||state.expanded||!finite(screen,4)||screen[2]!==1710||screen[3]!==1107)throw RangeError("Unsupported native banner domain");
 const intrinsic=nativeNotificationIntrinsic(metrics),q=notificationLayout(state,{screen,width:intrinsic.width,height:intrinsic.height,scheme,radius,subdued});
 return Object.freeze({...q,intrinsic});
}

// Single associated public AX occurrence. These are observation labels, not
// the native animator's state, time, dismissal reason or optical opacity.
export function nativeNotificationObservation(previous,metrics,sample,{screen=[0,0,1710,1107],scheme="dark",radius=20,subdued=false,opacity=1}={}){
 if(!["unseen","before-settlement","settled","after-settlement","absent"].includes(previous)||!Number.isFinite(opacity)||opacity<0||opacity>1)throw RangeError("Invalid notification observation");
 const state=notificationState(),present=sample!==null;
 const q=nativeNotificationLayout(present?advanceNotification(advanceNotification(state,"show"),"arrive"):state,metrics,{screen,scheme,radius,subdued});
 if(!present)return Object.freeze({phase:previous==="unseen"?"unseen":"absent",layout:q});
 if(previous==="absent"||!finite(sample,4)||sample[1]!==q.rect[1]||Math.abs(sample[2]-q.rect[2])>2**-40||sample[3]!==q.rect[3])throw RangeError("Unsupported notification observation");
 const phase=sample[0]===q.rect[0]?"settled":previous==="settled"||previous==="after-settlement"?"after-settlement":"before-settlement";
 return Object.freeze({phase,layout:applyNotificationPose(q,{translation:[sample[0]-q.rect[0],0],scale:[1,1],opacity})});
}
