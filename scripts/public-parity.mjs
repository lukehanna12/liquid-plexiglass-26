import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {ContinuousScene,Glass,glassEffect,glassEffectTransition,GlassEffectContainer,sample,sampleUnion} from "../web/index.mjs";
const scene=new ContinuousScene(24,24,Array.from({length:24*24*4},(_,i)=>i%4===3?1:((i*29)%257)/256),{step:[3,3]});
const rows=[];
for(const mode of [0,1])for(const style of [0,1])for(const scheme of [0,1])for(const t of [0,.25,.5,.75,1])for(const p of [[17,23],[39,29],[47,33],[78,53]])rows.push([mode,style,scheme,t,...p,12]);
const child=spawnSync("cargo",["run","--quiet","--bin","lp26","--","--public-effects"],{input:rows.map(x=>x.join(" ")).join("\n")+"\n",encoding:"utf8"});
if(child.status!==0)throw Error(child.stderr||String(child.error));
const got=child.stdout.trim().split("\n").map(x=>x.split(" ").map(Number));assert.equal(got.length,rows.length);
let max=0;
for(let i=0;i<rows.length;i++){
 const [mode,style,scheme,t,x,y,spacing]=rows[i],glass=(style?Glass.clear:Glass.regular).appearance(scheme?"light":"dark");
 const a=glassEffect({id:"a",rect:[8,10,40,30],glass,radii:[8,8,8,8]}),b=glassEffect({id:mode?"b":"a",rect:[30,20,90,70],glass,radii:[18,18,18,18]});
 const expected=mode?sampleUnion(new GlassEffectContainer({spacing}).add(a).add(b).groups()[0],scene,x,y,{spacing}):sample(glassEffectTransition(a,b,t).surface,scene,x,y);
 for(let k=0;k<4;k++){const e=Math.abs(expected[k]-got[i][k]);max=Math.max(max,e);assert.ok(e<1e-9,JSON.stringify({row:rows[i],lane:k,error:e}));}
}
console.log(JSON.stringify({cases:rows.length,channels:rows.length*4,maxAbsoluteError:max,scope:"authored public descriptor, matched transition and group behavior; not native animation law"}));
