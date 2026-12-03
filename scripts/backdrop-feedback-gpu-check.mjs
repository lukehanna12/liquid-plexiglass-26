import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {startServer} from './serve.mjs';
const native=process.env.LP_NATIVE==='1';
if(native&&(process.platform!=='darwin'||process.arch!=='arm64'))throw Error('Apple silicon required');
const receipt=JSON.parse(await readFile(new URL('../evidence/qualification/backdrop-feedback/native-traces.json',import.meta.url)));
const inputs=receipt.springRuns.map(run=>{
 const word=run.rows.find(r=>r.site==='observer').word;
 const b=Buffer.alloc(4);b.writeUInt32LE(Number.parseInt(word,16));
 return {initial:run.initial,notification:b.readFloatLE(),scheme:run.scheme,elapsed:.25};
});
const server=await startServer();let browser;
try{
 browser=await chromium.launch({channel:'chromium',headless:!native,args:native?[]:['--enable-unsafe-webgpu','--use-angle=swiftshader','--no-sandbox']});
 const page=await browser.newPage();await page.goto(server.url+'/demo/test.html');
 const report=await page.evaluate(async inputs=>{
  const {nativeControlState:state,advanceNativeControl:advance,nativeControlLayout:layout,nativeControlOptics:optics,renderNativeControlFrame:render,nativeRegularBackdropFeedback:feedback}=await import('/web/index.mjs');
  const {makeSource}=await import('/demo/air-fixtures.mjs');
  const {createControlSolidEvaluator}=await import('/web/control-gpu.mjs');
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:makeSource(),sourceRect:[-16,-16,320,160]},view={width:12,height:8,origin:[30.125,8.125],samples:2};
  let max=0,channels=0,frames=0,changed=0;
  for(const input of inputs){
   const pressed=false;
   let s=state('button',{style:'regular',scheme:input.scheme});if(pressed)s=advance(s,'down',0);
   const l=layout(s,{rect:[0,0,94,24]}),opt=l.glass[0],base=await render(l,null,view,{backend:'cpu',source});
   for(const face of [feedback(input.initial,input.notification,input.scheme,input.elapsed).face]){
    const b=optics(opt.profile,l.scheme,{sourceRect:source.sourceRect,pressed:opt.pressed,size:opt.rect.slice(2),face}),bindings={[opt.id]:b};
    const a=await render(l,null,view,{backend:'cpu',source,bindings}),z=await render(l,null,view,{backend:'gpu',source,bindings});
    if(a.some((x,i)=>x!==base[i]))changed++;
    for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-z[i]);if(!Number.isFinite(e)||e>2e-4)throw Error('adaptive face frame mismatch '+JSON.stringify({pressed,i,e}));max=Math.max(max,e);channels++;}
    frames++;
   }
  }
  return {adapter,frames,channels,changed,maxAbsoluteError:max,scope:'Captured button template with reconstructed feedback face words; CPU/GPU parity, not native display equivalence'};
 },inputs);
 if(native)assert.ok(report.adapter.vendor==='apple'&&!report.adapter.isFallbackAdapter);
 assert.equal(report.frames,4);assert.equal(report.channels,1536);assert.ok(report.changed>0);
 await mkdir('benchmark-output',{recursive:true});await writeFile('benchmark-output/backdrop-feedback-gpu.json',JSON.stringify({native,...report},null,2)+'\n');
 console.log(JSON.stringify({native,...report}));
}finally{await browser?.close();await server.close();}
