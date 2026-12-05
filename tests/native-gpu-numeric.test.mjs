import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {binary16Bits,decodeBinary16} from '../web/binary16.mjs';
import {nativeFma32} from '../web/native-field.mjs';
const root=new URL('../evidence/qualification/native-gpu-numeric-v1/',import.meta.url);
const B=new DataView(new ArrayBuffer(4));
const F=w=>{B.setUint32(0,w,true);return B.getFloat32(0,true)};
const W=x=>{B.setFloat32(0,x,true);return B.getUint32(0,true)};
const H=binary16Bits,D=decodeBinary16;
const compare=(x,y)=>(x<y?1:0)|(x===y?2:0)|(x>y?4:0)|(x!==y?8:0);
const rint=x=>{const q=Math.floor(x),r=x-q;const v=q+(r>.5||r===.5&&q%2!==0?1:0);return v===0&&x<0?-0:v;};
test('ordinary physical Metal words replay via independent JS arithmetic and half codec',()=>{
 const rows=readFileSync(new URL('ordinary-replay.tsv',root),'utf8').trim().split('\n');
 for(const line of rows){
  const [a,b,c,u,v,h,j,k,...want]=line.split(' ').map(x=>parseInt(x,16));
  const [x,y,z,pos,angle]=[a,b,c,u,v].map(F),[p,q,r]=[h,j,k].map(D);
  const actual=[a,W(x+y),W(x-y),W(x*y),W(nativeFma32(x,y,z)),W(Math.fround(x*y)+z),W(Math.min(x,y)),W(Math.max(x,y)),W(Math.abs(x)),W(Math.max(0,Math.min(1,x))),compare(x,y),H(x),W(Math.floor(x)),W(Math.ceil(x)),W(Math.trunc(x)),W(rint(x)),W(p),H(p+q),H(p-q),H(p*q),H(p/q),H(p*q+r),H(D(H(p*q))+r),H(Math.min(p,q)),H(Math.max(p,q)),compare(p,q),h^0x8000,a^0x80000000,Math.trunc(angle)>>>0,W(angle-Math.floor(angle)),W(Math.abs(angle)),W(x/y),W(Math.sqrt(pos)),W(1/Math.sqrt(pos))];
  assert.deepEqual(actual.map(x=>x>>>0),want,line);
 }
 assert.equal(rows.length,2048);
});
test('every binary16 midpoint and adjacent f32 word matches physical conversion',()=>{
 const out=readFileSync(new URL('narrow.bin',root));let n=0;
 const check=x=>{
  const b=out.readUInt32LE(n*8),f=out.readUInt32LE(n*8+4);n++;
  if(Number.isNaN(F(x))){assert.ok(Number.isNaN(D(b)));assert.ok(Number.isNaN(F(f)));}
  else{assert.equal(H(F(x)),b);assert.equal(W(D(b)),f);}
 };
 for(let i=0;i<0x7bff;i++){const m=W((D(i)+D(i+1))/2);for(const x of [m-1,m,m+1]){check(x);check((x|0x80000000)>>>0)}}
 const mid=W(65520);
 const edge=[0,0x80000000,1,0x80000001,0x007fffff,0x807fffff,0x00800000,0x80800000,0x00800001,0x3f000000,0x3f7fffff,0x3f800000,0x3f800001,0xbf800000,0x40000000,0xc0000000,0x7f7fffff,0xff7fffff,0x477fe000,0x47800000,0x33000000,0x33800000,0x38800000,0x387fffff,0x3fc00000,0xbfc00000,0x7f800000,0xff800000,0x7fc12345,0x7f812345,0xffc12345];
 for(const x of [mid-1,mid,mid+1,...edge]){check(x);check((x|0x80000000)>>>0)}
 assert.equal(n,190526);assert.equal(out.length,n*8);
});
