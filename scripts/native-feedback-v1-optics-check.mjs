import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {startServer} from "./serve.mjs";
const native=process.env.LP_NATIVE==="1",server=await startServer();let browser;
const targets=JSON.parse(readFileSync(new URL("../evidence/qualification/native-feedback-v1/receipt.json",import.meta.url))).targets.map(r=>({...r,notification:Buffer.from(r.delegate,"hex").readFloatLE(),target:Buffer.from(r.observer,"hex").readFloatLE()}));
try{
 browser=await chromium.launch({channel:"chromium",headless:!native,args:native?[]:["--enable-unsafe-webgpu","--use-angle=swiftshader","--no-sandbox"]});
 const page=await browser.newPage();await page.goto(server.url+"/demo/test.html");
 const report=await page.evaluate(async targets=>{
  const {nativeControlState:state,nativeControlLayout:layout,nativeControlOptics:optics,renderNativeControlFrame:render,nativeBackdropObserverTarget:target,nativeBackdropFace:face,resolvedBackdropDelivery:deliver}=await import("/web/index.mjs");
  const {makeSource}=await import("/demo/air-fixtures.mjs");
  const {createControlSolidEvaluator}=await import("/web/control-gpu.mjs");
  const g=await createControlSolidEvaluator(),adapter=g.adapter;g.dispose();
  const source={source:makeSource(),sourceRect:[-16,-16,320,160]};
  let max=0,frames=0,channels=0,changed=0;
  for(const r of targets){
   const q=target(r.notification);if(q!==r.target)throw Error("observer transport");
   const l=layout(state("button",{style:"regular",scheme:r.scheme}),{rect:[0,0,94,24]}),o=l.glass[0];
   const binding=optics(o.profile,l.scheme,{sourceRect:source.sourceRect,pressed:o.pressed,size:o.rect.slice(2),face:face(q,r.branch)}),bindings={[o.id]:binding};
   for(const density of [1,2]){
    const view={width:12,height:8,origin:[30.125,8.125],density,samples:2};
    const base=await render(l,null,view,{backend:"cpu",source});
    const a=await render(l,null,view,{backend:"cpu",source,bindings}),z=await render(l,null,view,{backend:"gpu",source,bindings});
    if(a.some((x,i)=>x!==base[i]))changed++;
    for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-z[i]);if(!Number.isFinite(e)||e>2e-4)throw Error("face consumer mismatch "+e);max=Math.max(max,e);channels++;}
    frames++;
   }
  }
  for(const d of ["stale","cancelled"])if(deliver(null,d).target!==null)throw Error("host admission");
  return {adapter,frames,channels,changed,maxAbsoluteError:max,scope:"actual observed target and settled branch to resolved optical consumer; no native resource or scheduler inference"};
 },targets);
 if(native)assert.ok(report.adapter.vendor==="apple"&&!report.adapter.isFallbackAdapter);
 assert.equal(report.frames,12);assert.ok(report.changed>0);console.log(JSON.stringify(report));
}finally{await browser?.close();await server.close();}
