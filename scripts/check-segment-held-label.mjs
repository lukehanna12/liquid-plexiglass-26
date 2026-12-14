import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {NativeHalfTexture,copyHalfTransport} from "../web/half-sampler.mjs";
import {renderSegmentHeldLabelCaptureV1} from "../web/segment-held-label-v1.mjs";
const base=new URL("../evidence/qualification/control-segment-lens-v48/",import.meta.url),cases=JSON.parse(readFileSync(new URL("cases.json",base)));
const load=n=>Uint8Array.from(gunzipSync(readFileSync(new URL(n,base)))),words=n=>new Uint16Array(load(n).buffer);
const result=cases.map(c=>{
 const root=new NativeHalfTexture(...c.rootSize,words(c.files.root)),r=renderSegmentHeldLabelCaptureV1({...c,root,labels:[{...c.label,source:load(c.files.source)}]}),b=words(c.files.expected),a=new Uint16Array(b.length);r[copyHalfTransport](a,null,0);
 let bad=0,ex=[];for(let i=0;i<b.length;i++)if(a[i]!==b[i]){bad++;if(ex.length<8)ex.push([i,a[i],b[i]]);}
 return {name:c.name,words:b.length,bad,ex};
});
console.log(JSON.stringify(result,null,2));for(const c of result)assert.equal(c.bad,0,c.name);
