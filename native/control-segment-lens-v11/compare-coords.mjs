import fs from 'node:fs';
import {NativeHalfTexture} from '/tmp/lp26-portal-probe.AJlx6AN4/repo/web/half-sampler.mjs';
import {binary16Bits as bits,decodeBinary16 as dec} from '/tmp/lp26-portal-probe.AJlx6AN4/repo/web/binary16.mjs';
import {segmentLensWarpSampleV1} from '/tmp/lp26-portal-probe.AJlx6AN4/repo/web/segment-lens-v1.mjs';
const read=p=>{const a=fs.readFileSync(p);return Uint16Array.from({length:a.length/2},(_,i)=>a.readUInt16LE(i*2));};
const f=Math.fround,h=x=>dec(bits(x));
for(const c of JSON.parse(fs.readFileSync('cases.json'))){
 const exp=read(c.expected),isolated=read('replay-'+c.name+'-isolated.bin'),dest=c.blend?read(c.destination):new Uint16Array(exp.length);
 const floats=(b,n)=>Array.from({length:n},(_,i)=>b.readFloatLE(i*4)),b=k=>Buffer.from(c[k],'base64');
 const m=floats(b('vertex/2'),16),tm=floats(b('vertex/3'),8),v=Array.from({length:4},(_,i)=>floats(b('vertex/1').subarray(i*48),8));
 const xy=v.map(a=>[Math.round((m[0]*a[0]+m[12]+1)*c.width/2),Math.round((1-m[5]*a[1]-m[13])*c.height/2)]);
 const [sx,sy,sw,sh]=c.scissor,[x0,y0]=xy[0],[x1,y1]=xy[2];
 let unsafe=0;
 const tex=d=>{const w=read(d.file);for(let i=0;i<w.length;i++)if((w[i]&0x7c00)===0x7c00){unsafe++;w[i]=0;}return new NativeHalfTexture(d.width,d.height,w);};
 const src=tex(c.source),field=tex(c.field),u=floats(b('fragment/1'),8),uniforms={matrix:u.slice(0,4),clamp:u.slice(4,6),offset:u.slice(6)};
 let n=0,match=0,composite=[0,0,0],mism=[],bad=0,coordDiff=0,fieldDiff=0,sourceDiff=0,reachableInvalid=0;
 const diag=kind=>fs.readFileSync("replay-"+c.name+"-"+kind+".bin");
 const coords=diag("coords"),fd=diag("sampledField"),warp=diag("warped"),sd=diag("sampledSource");
 const at=(buf,q)=>Array.from({length:4},(_,k)=>buf.readFloatLE((q+k)*4));
 const sourceRaw=read(c.source.file),fieldRaw=read(c.field.file);
 function checkTaps(texture,raw,uv){
  for(let k=0;k<4;k++){const t=texture.taps(...uv,k);const weights=[(256-t.kx)*(256-t.ky),t.kx*(256-t.ky),(256-t.kx)*t.ky,t.kx*t.ky];
   const axis=(u,n)=>{const z=Math.max(0,Math.min(n-1,f(f(f(u)*n)-.5))),i=Math.floor(z);return [i,Math.min(i+1,n-1)]};
   const [a,b]=axis(uv[0],texture.width),[d,e]=axis(uv[1],texture.height);
   const ids=[d*texture.width+a,d*texture.width+b,e*texture.width+a,e*texture.width+b];
   for(let j=0;j<4;j++)if(weights[j]&&(raw[ids[j]*4+k]&0x7c00)===0x7c00)reachableInvalid++;
  }
 }

 for(let y=sy;y<sy+sh;y++)for(let x=sx;x<sx+sw;x++){
  let q=(y*c.width+x)*4;
  if(x<x0||x>=x1||y<y0||y>=y1){for(let k=0;k<4;k++){n++;match+=isolated[q+k]===0;for(let j=0;j<3;j++)composite[j]+=dest[q+k]===exp[q+k];}continue;}
  const p=[x-x0+.5,y-y0+.5],sourceUV=[f((p[0]+v[0][4])*tm[0]+tm[2]),f((p[1]+v[0][5])*tm[1]+tm[3])],fieldUV=[f((p[0]+v[0][6])*tm[4]+tm[6]),f((p[1]+v[0][7])*tm[5]+tm[7])];
  const uv=at(coords,q),factual=at(fd,q),wactual=at(warp,q),sactual=at(sd,q);
  if([...sourceUV,...fieldUV].some((a,k)=>a!==uv[k]))coordDiff++;
  checkTaps(field,fieldRaw,uv.slice(2));checkTaps(src,sourceRaw,wactual.slice(0,2));
  const ff=[0,1,2,3].map(k=>field.sample(...uv.slice(2),k));
  if(ff.some((a,k)=>a!==factual[k]))fieldDiff++;
  const sf=[0,1,2,3].map(k=>src.sample(...wactual.slice(0,2),k));
  if(sf.some((a,k)=>a!==sactual[k]))sourceDiff++;
  const out=segmentLensWarpSampleV1({source:src,field,sourceUV:uv.slice(0,2),fieldUV:uv.slice(2),uniforms}),s=isolated.slice(q,q+4);
  for(let k=0;k<4;k++){
   const z=bits(out[k]);n++;match+=z===s[k];if(z!==s[k]&&mism.length<4)mism.push([x,y,k,z,s[k]]);
   const c0=dec(s[k]),d=dec(dest[q+k]),keep=1-dec(s[3]);
   const a=c.blend? [bits(c0+keep*d),bits(c0+h(keep)*d),bits(c0+h(keep*d))]:[s[k],s[k],s[k]];
   for(let j=0;j<3;j++)composite[j]+=a[j]===exp[q+k];
  }
 }
 console.log(c.name,'isolated',match,n,'blend',composite,'sanitized',unsafe,'coords',coordDiff,'field',fieldDiff,'source',sourceDiff,'invalid reachable',reachableInvalid,'mismatch',mism);
}
