import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {half,nativeFma32 as fma} from '../../web/native-field.mjs';
import {binary16Bits as bits,decodeBinary16 as decode} from '../../web/binary16.mjs';
const rows=JSON.parse(gunzipSync(fs.readFileSync('evidence/qualification/control-specialized-geometry-v1/observations.json.gz'))).cases;
const f=Math.fround,sat=x=>Math.max(0,Math.min(1,x)),K=f(1.5286649465560913),C=f(.9260540008544922),B=f(3.1560099124908447),D=f(-3.6412200927734375),E=f(1.268030047416687),F=f(.2685309946537018),L=f(.5286650061607361),M=f(.6541655659675598),N=f(.3458344340324402);
function candidate(op,p,h,lanes,mat,o){
 const add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b),sub=(a,b)=>f(a-b),div=(a,b)=>o.div?mul(a,f(1/b)):f(a/b);
 const madd=(a,b,c)=>o.fma?fma(a,b,c):add(mul(a,b),c);
 const mix=(a,b,t)=>o.mix===0?madd(sub(b,a),t,a):o.mix===1?add(mul(a,sub(1,t)),mul(b,t)):madd(b,t,mul(a,sub(1,t)));
 const dot=(a,b)=>o.dot===0?add(mul(a,a),mul(b,b)):o.dot===1?fma(a,a,mul(b,b)):fma(b,b,mul(a,a));
 const sqrt=x=>o.sqrt?mul(x,f(1/Math.sqrt(x))):f(Math.sqrt(x));
 const norm=(a,b)=>{const l=dot(a,b),s=f(1/Math.sqrt(l));return [mul(a,s),mul(b,s)]};
 const corner=(x,y,r,bx,by)=>{
  r=Math.abs(r);const k=mul(r,K),adj=mix(k,r,Math.max(bx,by)),qx=sub(x,h[0]),qy=sub(y,h[1]),hx=add(qx,adj),hy=add(qy,adj);
  const nx=Math.max(0,div(add(qx,k),k)),ny=Math.max(0,div(add(qy,k),k)),rad=sqrt(dot(nx,ny)),big=Math.max(nx,ny),u=big===0?0:sat(div(Math.min(nx,ny),big));
  const poly=madd(madd(madd(madd(-C,u,B),u,D),u,E),u,F);
  const den=o.fma?fma(-mul(mul(u,u),sat(rad)),poly,1):sub(1,mul(mul(mul(u,u),sat(rad)),poly));
  const round=add(add(rad,1),div(-1,den));
  const sx=Math.max(0,madd(nx,K,-L)),sy=Math.max(0,madd(ny,K,-L)),smooth=madd(sqrt(dot(sx,sy)),M,N);
  const a=mix(round,smooth,bx),b=mix(round,smooth,by),sign=ny>nx?1:-1;
  const v=mix(a,b,sat(madd(sign,u,sub(.5,sign))));
  const d=half(Math.min(0,Math.max(half(hx),half(hy)))+half(mul(k,half(sub(v,1)))));
  const px=Math.max(0,hx),py=Math.max(0,hy);
  const n=px||py?norm(px,py).map(half):hx>hy?[1,0]:[0,1];
  return [d,...n];
 };
 const [x,y]=p;let q;
 if(op===20){const a=half(Math.abs(x)-h[0]),b=half(Math.abs(y)-h[1]);q=[Math.max(a,b),a>b?(x>=0?1:-1):0,a>b?0:(y>=0?1:-1)];}
 else if(op===21){q=corner(Math.abs(x),Math.abs(y),lanes[2],lanes[0],lanes[1]);q[1]*=x>=0?1:-1;q[2]*=y>=0?1:-1;}
 else {const [a,b,c,d]=lanes,fac=(r,h)=>r>=0?1:sat(mul(sub(-K,div(h,r)),f(-1.891557216644287))),avg=(a,b)=>mul(add(a,b),.5),bx=fac(avg(a,b),h[0]),by=fac(avg(a,d),h[1]),cx=fac(avg(d,c),h[0]),cy=fac(avg(b,c),h[1]);
 const v=[[1,1,b,bx,cy],[-1,1,a,bx,by],[1,-1,c,cx,cy],[-1,-1,d,cx,by]].map(([sx,sy,r,bx,by])=>{const z=corner(x*sx,y*sy,r,bx,by);return[z[0],z[1]*sx,z[2]*sy]});q=v[0];for(const z of v.slice(1))if(z[0]>q[0])q=z;}
 let [d,a,b]=q;
 const l=o.hdot===0?half(a*a+b*b):o.hdot===1?half(half(a*a)+half(b*b)):o.hdot===2?half(a*a+half(b*b)):half(half(a*a)+b*b);
 const inv=half(1/Math.sqrt(l));a=half(a*inv);b=half(b*inv);
 return [d,half(madd(mat[0],a,mul(mat[1],b))),half(madd(mat[2],a,mul(mat[3],b))),1];
}
const results=[];
for(let fm=0;fm<2;fm++)for(let mix=0;mix<3;mix++)for(let div=0;div<2;div++)for(let dot=0;dot<3;dot++)for(let sqrt=0;sqrt<2;sqrt++)for(let hdot=0;hdot<4;hdot++){
 const o={fma:fm,mix,div,dot,sqrt,hdot};let err=[0,0,0,0],zero=0;
 for(const c of rows){const raw=Buffer.from(c.a,'hex');for(let i=0;i<768;i++){const v=candidate(c.op,[i%32-15.5,Math.floor(i/32)-11.5],c.halfExtents,c.shapeLanes,c.normalMatrix,o);for(let j=0;j<4;j++){const a=raw.readUInt16LE(i*8+j*2),b=bits(v[j]);if(a!==b){if((a&0x7fff)===0&&(b&0x7fff)===0)zero++;else err[j]++;}}}}
 results.push({o,err,zero,total:err.reduce((a,b)=>a+b,0)});
}
results.sort((a,b)=>a.total-b.total||a.zero-b.zero);
console.log(JSON.stringify(results.slice(0,12),null,1));fs.writeFileSync(process.argv[2],JSON.stringify(results,null,1));
