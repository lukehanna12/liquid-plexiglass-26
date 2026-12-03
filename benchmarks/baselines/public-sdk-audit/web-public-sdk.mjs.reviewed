// Host-resolved public toolbar and AppKit controls. No private optical or
// toolbar-layout producer is inferred by these descriptors.
import {Glass,glassEffect} from "./api-core.mjs";
const validColor=c=>Array.isArray(c)&&c.length===4&&c.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
const copyColor=c=>c===null?null:Object.freeze(c.slice());
const visibility=v=>["automatic","visible","hidden"].includes(v);
const key=k=>typeof k==="string"&&k.length>0;
export function sharedBackgroundVisibility(item,value){
 if(!item||item.kind!=="item"||!visibility(value))throw RangeError("Invalid toolbar visibility");
 return Object.freeze({...item,visibility:value});
}
export function toolbarSpacer(sizing="flexible",placement="automatic"){
 if(!["fixed","flexible"].includes(sizing)||!key(placement))throw RangeError("Invalid toolbar spacer");
 return Object.freeze({kind:"spacer",sizing,placement});
}
// Public NSButton.BezelStyle.glass value; actual native geometry, size and
// event handling are resolved by the host.
export const appKitGlassBezelStyle=16;
// Explicit counterpart to the AppKit glass bezel using host-resolved geometry;
// this selects the existing interactive material, not a private bezel layout.
export function appKitGlassButtonEffect({rect,radii,scheme="dark",tintColor=null}){
 if(!Array.isArray(radii)||radii.length!==4||!radii.every(x=>Number.isFinite(x)&&x>=0))throw RangeError("Expected host-resolved bezel radii");
 return glassEffect({rect,radii,glass:Glass.regular.appearance(scheme).tint(tintColor).interactive()});
}
export function appKitToolbarItemAppearance({style="plain",backgroundTintColor=null,bordered=false}={}){
 if(!["plain","prominent"].includes(style)||backgroundTintColor!==null&&!validColor(backgroundTintColor)||typeof bordered!=="boolean")throw RangeError("Invalid AppKit toolbar item appearance");
 return Object.freeze({style,backgroundTintColor:copyColor(backgroundTintColor),bordered});
}
// A host supplies item order, logical groups, eligibility and the automatic
// visibility decision. Hidden and prominent items split their own group;
// explicit spacers split adjacent runs. No host layout algorithm is invented.
export function toolbarBackgroundPlan(entries){
 if(!Array.isArray(entries))throw RangeError("Expected toolbar entries");
 const groups=[],ids=new Set();let current=null;
 for(const entry of entries){
  if(entry?.kind==="spacer"){toolbarSpacer(entry.sizing,entry.placement);current=null;continue;}
  if(entry?.kind!=="item"||!key(entry.id)||!key(entry.group)||ids.has(entry.id)||!visibility(entry.visibility??"automatic")||typeof entry.eligible!=="boolean"||typeof entry.automaticVisible!=="boolean")throw RangeError("Invalid or duplicate toolbar item");
  ids.add(entry.id);
  const app=appKitToolbarItemAppearance(entry.appearance),vis=entry.visibility??"automatic";
  const show=entry.eligible&&vis!=="hidden"&&(vis==="visible"||entry.automaticVisible);
  const isolated=vis==="hidden"||app.style==="prominent"||!show;
  if(!isolated&&current&&current.group===entry.group){current.ids.push(entry.id);continue;}
  const g={group:entry.group,ids:[entry.id],visible:show,style:app.style,backgroundTintColor:app.style==="prominent"?app.backgroundTintColor:null};
  groups.push(g);current=isolated?null:g;
 }
 return Object.freeze(groups.map(g=>Object.freeze({...g,ids:Object.freeze(g.ids)})));
}
// Converts an explicit public group plan to an ordinary renderable native-
// oriented surface. Host owns geometry, accent color and scheme resolution.
export function toolbarGlassBackground(group,{rect,radii,scheme="dark",accentColor=null}){
 if(!group||typeof group.visible!=="boolean"||!["plain","prominent"].includes(group.style))throw RangeError("Invalid toolbar group");
 if(!group.visible)return null;
 if(!Array.isArray(radii)||radii.length!==4||!radii.every(x=>Number.isFinite(x)&&x>=0))throw RangeError("Expected host-resolved corner radii");
 const tint=group.style==="prominent"?(group.backgroundTintColor??accentColor):null;
 if(group.style==="prominent"&&!validColor(tint))throw RangeError("Resolve the host accent color");
 return glassEffect({rect,radii,glass:Glass.regular.appearance(scheme).tint(tint)});
}
