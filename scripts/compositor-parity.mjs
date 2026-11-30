import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";
import {nativeFirstSuccessor,nativeSecondSuccessor} from "../web/compositor.mjs";
let x=0x9464fa2c;const next=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x;};
const rows=[],expected=[];
const rgb=()=>next()%0x4c00|(next()&0x8000),alpha=()=>next()%0x3c01;
for(let i=0;i<4096;i++){
 const s=[rgb(),rgb(),rgb(),alpha()],d=[rgb(),rgb(),rgb(),alpha()],other=[rgb(),rgb(),rgb(),alpha()],m=alpha(),covered=i%7!==0;
 rows.push([0,...s,...d]);expected.push(nativeFirstSuccessor(s,d));
 rows.push([1,...s,...d,...other,m,+covered]);const r=nativeSecondSuccessor(s,d,other,m,{covered});expected.push([...r.color0,...r.color1]);
}
const p=spawnSync("cargo",["run","--quiet","--","--compositor"],{input:rows.map(v=>v.join(" ")).join("\n")+"\n",encoding:"utf8",maxBuffer:8*1024*1024});
assert.equal(p.status,0,p.stderr);
const actual=p.stdout.trim().split("\n").map(l=>l.split(" ").map(Number));
assert.equal(actual.length,expected.length);
for(let i=0;i<actual.length;i++)assert.deepEqual(actual[i],expected[i],"row "+i);
console.log(JSON.stringify({cases:actual.length,scope:"explicit half arithmetic parity; not native coverage or display"}));
