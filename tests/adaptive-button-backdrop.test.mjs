import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {binary16Bits} from '../web/binary16.mjs';
import {nativeControlOptics,nativeFaceMatrix,nativeRegularCapsuleNotificationBinding} from '../web/index.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const json=p=>JSON.parse(read(p));
const sha=p=>createHash('sha256').update(read(p)).digest('hex');
const dir='evidence/qualification/adaptive-button-backdrop/';
test('paired native button receipt preserves all endpoint controls and records adaptive variation',()=>{
 const r=json(dir+'paired-receipt.json'),f=json('evidence/button-appearance.json');
 assert.equal(r.sourceSHA256,sha('native/AdaptiveButtonProbe.swift'));
 assert.equal(r.witnessSHA256,sha('evidence/button-appearance.json'));
 assert.equal(r.runs.length,14);assert.equal(new Set(r.runs.map(x=>[x.style,x.scheme,x.sequence,x.control].join('/'))).size,14);
 const decode=s=>Buffer.from(s,'hex').readDoubleBE();
 let count=0,variation=0;
 for(const run of r.runs){
  const expected=f.sequences[run.sequence],m=f.schemes[run.scheme],base=run.rows[0].beforeScalars[0];
  assert.equal(run.rows.length,expected.length);assert.equal(run.clicks,+(run.sequence==='inside'&&run.control==='events'));
  const changes=[];
  for(const [i,row] of run.rows.entries()){
   const [stage,active]=expected[i],pressed=active&&run.control==='events';
   assert.equal(row.stage,stage);assert.equal(row.style,run.style);assert.equal(row.scheme,run.scheme);
   assert.deepEqual(row.textMatrices,[m[pressed?'pressed':'idle']]);assert.equal(row.layers,17+Number(pressed));
   assert.deepEqual(row.beforeScalars,[base]);assert.deepEqual(row.beforeFill,run.rows[0].beforeFill);
   if(i){assert.equal(row.added,+pressed);assert.deepEqual(row.overlayMatrices,pressed?[{matrix:m.overlay,opacity:1,rgba:[1,1,1,1]}]:[]);
    const cur=row.currentScalars[0];assert.deepEqual(Object.keys(cur).sort(),Object.keys(base).sort());
    const diff=Object.fromEntries(Object.keys(cur).filter(k=>cur[k]!==base[k]).map(k=>[k,[base[k],cur[k]]]));
    assert.equal(row.unchangedBackdropScalars,Object.keys(diff).length===0);
    for(const k of Object.keys(diff))assert.ok(['inputFaceColorMatrixWhite','inputFaceColorMatrixBlack'].includes(k),k);
    for(const key of ['inputFaceColorMatrixBlack','inputFaceColorMatrixWhite','inputFaceColorMatrixSaturation'])assert.ok(decode(cur[key])>=0&&decode(cur[key])<=(key.endsWith('Saturation')?2:1.2));
    assert.equal(row.currentFill.length,1);assert.equal(row.currentFill[0].length,4);for(const w of row.currentFill[0])assert.ok(decode(w)>=0&&decode(w)<=1);
    if(Object.keys(diff).length||JSON.stringify(row.currentFill)!==JSON.stringify(row.beforeFill))changes.push({stage,scalarWords:diff,fillWords:[row.beforeFill,row.currentFill]});
   }else assert.equal(row.backdrops,1);
   count++;
  }
  assert.deepEqual(run.adaptiveChanges,changes);variation+=Number(changes.length>0);
 }
 assert.equal(count,72);assert.ok(variation>0,'retained contradictory evidence must not be discarded');
});
test('native notification and descriptor join agrees with the settled material constructor',()=>{
 const r=json(dir+'join-light.json');assert.equal(r.sourceSHA256,sha(dir+'TraceProbe.swift'));assert.equal(r.scriptSHA256,sha('evidence/qualification/native-luma-notification/join.py'));assert.deepEqual(r.trace.errors,[]);
 const rows=r.trace.rows,notification=Buffer.from(rows.find(x=>x.site==='delegate').word,'hex').readFloatLE(),d=Buffer.from(rows.filter(x=>x.site==='descriptor').at(-1).descriptor,'hex');
 const v=Array.from({length:8},(_,i)=>d.readFloatLE(4*i));
 assert.equal(notification,.5625);assert.deepEqual(v,[1,Math.fround(.3625),Math.fround(.9625),1,1,1,1,.46875]);
 const binding=nativeFaceMatrix({white:v[2],black:v[1],saturation:v[3],premultipliedFill:[v[4]*v[7],v[5]*v[7],v[6]*v[7],v[7]]}).nativeFaceBinding;
 assert.equal(binding,nativeRegularCapsuleNotificationBinding(notification,'light'));
 assert.equal(binding,'c737ddb0d6a34a39c8a91236dca34a39c9a9ddb021384a39');
});
test('resolved face changes only twelve captured optical words for every button profile',()=>{
 const face={white:Math.fround(.9625),black:Math.fround(.3625),saturation:1,fill:[.46875,.46875,.46875,.46875]};
 const hex=nativeFaceMatrix({white:face.white,black:face.black,saturation:face.saturation,premultipliedFill:face.fill}).nativeFaceBinding;
 const rows=Buffer.from(hex,'hex'),bits=(u)=>{const x=Buffer.alloc(24);u.forEach((v,i)=>x.writeUInt16LE(binary16Bits(v),2*i));return x.toString('hex');};
 for(const profile of ['regular','clear','prominent'])for(const scheme of ['dark','light'])for(const pressed of [false,true])for(const size of [[68.5,24],[120,36]]){
  const options={sourceRect:[0,0,128,64],pressed,size},a=nativeControlOptics(profile,scheme,options),b=nativeControlOptics(profile,scheme,{...options,face});
  assert.equal(bits(b.uniforms.faceRows),rows.toString('hex'));assert.deepEqual({...b.uniforms,faceRows:a.uniforms.faceRows},a.uniforms);assert.deepEqual(b.bleed,a.bleed);assert.deepEqual(b.sourceRect,a.sourceRect);assert.equal(b.captured,false);
 }
 assert.throws(()=>nativeControlOptics('regular','light',{sourceRect:[0,0,128,64],face:{...face,black:NaN}}),RangeError);
});
