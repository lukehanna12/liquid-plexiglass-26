import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {ContinuousScene,Glass,glassEffect,sample} from "../web/index.mjs";
const scene=new ContinuousScene(24,24,Float64Array.from({length:2304},(_,i)=>i%4===3?1:((i*29)%257)/256),{step:[3,3]});
const cases=[];
for(let style=0;style<3;style++)for(let scheme=0;scheme<2;scheme++)for(let shape=0;shape<4;shape++)for(let i=0;i<12;i++){
 const w=shape===3?48:57,h=shape===3?48:37;
 const radii=i%2?[4,7,11,3]:[7,7,7,7];
 const x=8+w*(.03+((i*7)%13)/14),y=10+h*(.06+((i*5)%13)/14);
 cases.push([style,scheme,shape,w,h,...radii,x,y,i%2,...[.17,.39,.71,.13],23.7,19.6,.14,-.21,.37,.17]);
}
const child=spawnSync("cargo",["run","--quiet","--","--optical"],{input:cases.map(v=>v.join(" ")).join("\n")+"\n",encoding:"utf8",maxBuffer:4*1024*1024});
assert.equal(child.status,0,child.stderr);
const rows=child.stdout.trim().split("\n").map(s=>s.split(" ").map(Number));assert.equal(rows.length,cases.length);
let max=0;for(let i=0;i<cases.length;i++){
 const v=cases[i],s=glassEffect({id:"parity",rect:[8,10,v[3],v[4]],glass:new Glass({style:["regular","clear","identity"][v[0]],scheme:["dark","light"][v[1]],tint:v.slice(12,16),interactive:!!v[11]}),shape:["rectangle","rounded-rectangle","capsule","circle"][v[2]],radii:v.slice(5,9)});
 const expected=sample(s,scene,v[9],v[10],{pointer:v.slice(16,20),hover:v[20],press:v[21]});
 for(let k=0;k<4;k++){const error=Math.abs(expected[k]-rows[i][k]);assert.ok(error<1e-9,JSON.stringify({i,k,error,v,expected,actual:rows[i]}));max=Math.max(max,error)}
}
const report={cases:cases.length,comparedChannels:cases.length*4,maxAbsoluteError:max,scope:"Rust and JS logical optical projection parity; not native final color equivalence"};
await mkdir("benchmark-output",{recursive:true});await writeFile("benchmark-output/optical-parity.json",JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify(report));
