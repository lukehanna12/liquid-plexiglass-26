import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";

const root=fileURLToPath(new URL("..",import.meta.url));
const temp=mkdtempSync(join(tmpdir(),"lp26-package-"));
const npm=process.platform==="win32"?"npm.cmd":"npm";
const exec=(cmd,args,cwd)=>execFileSync(cmd,args,{cwd,encoding:"utf8",timeout:60000,maxBuffer:4*1024*1024});
try{
 const packed=JSON.parse(exec(npm,["pack","--json","--ignore-scripts","--pack-destination",temp],root));
 const pack=Array.isArray(packed)?packed[0]:(packed.filename?packed:packed["@dofinances/liquid-plexiglass-26"]);
 assert.ok(pack&&typeof pack.filename==="string"&&Array.isArray(pack.files),"Unexpected npm pack metadata");
 assert.ok(pack.files.some(f=>f.path==="web/continuous.wgsl"));
 for(const path of ["web/vector-path.wgsl","web/canvas.wgsl","web/air-optics.wgsl","web/half-sampler.wgsl","web/native-appearance.wgsl","web/native-appearance.mjs","web/native-appearance-gpu.mjs","web/native-compositor.wgsl","web/native-compositor-gpu.mjs","web/index.mjs","web/native-affine.mjs","types/index.d.mts","types/reference.d.mts","types/webgpu.d.mts","types/native-affine.d.mts","types/shell.d.mts","web/window-appearance.mjs","web/native-controls.mjs","web/control-captures.mjs","web/control-evidence.mjs","web/control-gpu.mjs","web/control-solids.wgsl","web/shell-layout.mjs","web/shell-notifications.mjs","web/clock-font.mjs","docs/native/clock-font.swift","scripts/serve.mjs","demo/index.html"])assert.ok(pack.files.some(f=>f.path===path),path);
 assert.ok(!pack.files.some(f=>/^(evidence|native|\.github|tests|benchmark-output)\//.test(f.path)||f.path.endsWith(".test.mjs")));
 const consumer=join(temp,"consumer");mkdirSync(consumer);
 writeFileSync(join(consumer,"package.json"),JSON.stringify({name:"private-consumer-test",version:"1.0.0",private:true,type:"module"}));
 exec(npm,["install","--offline","--ignore-scripts","--no-audit","--no-fund","--no-package-lock",join(temp,pack.filename)],consumer);
 const installed=join(consumer,"node_modules","@dofinances","liquid-plexiglass-26");
 const metadata=JSON.parse(readFileSync(join(installed,"package.json")));
 assert.equal(metadata.private,true);assert.equal(metadata.version,pack.version);
 for(const [key,entry] of Object.entries(metadata.exports)){
  assert.ok(entry.types&&entry.import,key);assert.ok(readFileSync(join(installed,entry.types)).length>0,key);
 }
 assert.equal(Object.keys(metadata.dependencies??{}).length,0);
 assert.ok(pack.files.some(f=>f.path==="extensions.json"));
 assert.ok(pack.files.some(f=>f.path==="scripts/extension-layout.mjs"));
 const installedExports=Object.entries(metadata.exports).map(([key])=>metadata.name+(key==="."?"":key.slice(1)));
 writeFileSync(join(consumer,"exports.mjs"),`import assert from "node:assert/strict";const root={...await import(${JSON.stringify(metadata.name)}),...await import(${JSON.stringify(metadata.name+"/reference")}),...await import(${JSON.stringify(metadata.name+"/webgpu")})};for(const path of ${JSON.stringify(installedExports)}){const mod=await import(path);if(path===${JSON.stringify(metadata.name+"/extensions")}||path.startsWith(${JSON.stringify(metadata.name+"/extensions/")}))continue;for(const [name,value] of Object.entries(mod))assert.equal(value,root[name],path+" "+name);}`);
 exec(process.execPath,["exports.mjs"],consumer);

 const smoke=`
import assert from "node:assert/strict";
import {Glass,ContinuousScene,glassEffect,renderReference,renderRebasedReference,desktopWidget,dockLayout,clockFontRequest,renderShellFrame,AirMipSource,renderInactiveWindowFrame,nativeWindowCapturedBinding,windowActivationState,requestWindowActivation,commitWindowActivation,nativeControlState,nativeControlLayout,renderNativeControlFrame} from "@dofinances/liquid-plexiglass-26";
import {roundedBoxField} from "@dofinances/liquid-plexiglass-26/reference";
import {createEvaluator} from "@dofinances/liquid-plexiglass-26/webgpu";
import {nativeAffineMatrix} from "@dofinances/liquid-plexiglass-26/native-affine";
assert.equal(nativeAffineMatrix(.75,.25,1).length,20);
import {nativePublicOutline,contourField} from "@dofinances/liquid-plexiglass-26/geometry/field";
assert.equal(contourField(nativePublicOutline("continuous",[-20,-10,40,20],[4,6,0,0]),[0,0]).inside,true);
const curved=contourField([[[[-5,0],[0,-9],[6,0]],[[6,0],[-5,0]]]], [0,-4.6],{tolerance:1e-7});
assert.ok(curved.converged&&curved.opticalNormal&&Math.abs(Math.hypot(...curved.opticalNormal)-1)<1e-12);

import {startServer} from ${JSON.stringify(pathToFileURL(join(installed,"scripts/serve.mjs")).href)};
import {evaluateMosaic,mosaicShaderURL} from "@dofinances/liquid-plexiglass-26/extensions/materials/mosaic";
import {materials} from "@dofinances/liquid-plexiglass-26/extensions";
assert.equal(materials.mosaic.evaluateMosaic,evaluateMosaic);
const mosaicPoint={base:[.2,.4,.6],distance:-3,normal:[1,0],edgeWidth:1,size:53,tint:[0,0,0,1],backdrop:[1,0,0],untinted:[.5,.7,.9]};
assert.ok(evaluateMosaic(mosaicPoint).every((x,i)=>x<mosaicPoint.untinted[i]));
assert.deepEqual(evaluateMosaic({...mosaicPoint,tint:[0,0,0,0]}),mosaicPoint.untinted);

const source=new ContinuousScene(1,1,[.2,.4,.6,1]);
const surface=glassEffect({id:"consumer",rect:[0,0,16,16],glass:Glass.regular,shape:"capsule"});
const frame=renderReference(surface,source,{width:2,height:2,origin:[7,7],samples:1});
assert.deepEqual(renderRebasedReference(surface,source,{width:2,height:2,origin:[7,7],samples:1}),frame);
assert.equal(desktopWidget().rect[2],164);assert.equal(dockLayout({orientation:"left",length:500}).rect[2],59);assert.equal(clockFontRequest("12:34",63).family,".SFNS");assert.equal((await renderShellFrame(desktopWidget(),source,{width:1,height:1,origin:[80,80],samples:1},{backend:"cpu"})).length,4);
const windowSource=new AirMipSource([{width:1,height:1,values:[.2,.4,.6,1]}]);
const wb=nativeWindowCapturedBinding({style:"regular",scheme:"dark",active:false,sourceRect:[0,0,16,16]});
assert.equal(wb.bytes.length,264);
assert.equal((await renderInactiveWindowFrame(surface,windowSource,{width:1,height:1,origin:[8,8],samples:1},{sourceRect:[0,0,16,16],backend:"cpu"})).rgba.length,4);
const activation=requestWindowActivation(windowActivationState(),false);assert.equal(commitWindowActivation(activation,activation.revision).committedActive,false);
const control=nativeControlLayout(nativeControlState("slider"),{rect:[0,0,240,16]});
assert.equal((await renderNativeControlFrame(control,null,{width:1,height:1,origin:[50,8]},{backend:"cpu",source:{source:windowSource,sourceRect:[0,0,320,160]}})).length,4);
assert.equal(frame.length,16);assert.ok(frame.every(Number.isFinite));assert.ok(frame[3]>.5);
assert.equal(typeof roundedBoxField,"function");assert.equal(typeof createEvaluator,"function");
const server=await startServer();
try{
 for(const path of ["/","/demo/studio.mjs","/web/index.mjs","/web/continuous.wgsl","/web/vector-path.wgsl","/web/canvas.wgsl","/web/air-optics.wgsl","/web/half-sampler.wgsl","/web/native-appearance.wgsl","/web/native-compositor.wgsl","/web/control-solids.wgsl"]){
  const response=await fetch(server.url+path);assert.equal(response.status,200,path);assert.ok((await response.text()).length>0,path);
 }
 const mosaicShader=await fetch(server.url+"/web/extensions/materials/mosaic/"+new URL(mosaicShaderURL).pathname.split("/").at(-1));
 assert.equal(mosaicShader.status,200);assert.match(await mosaicShader.text(),/fn mosaicTint/);
 assert.equal((await fetch(server.url+"/package.json")).status,404);
 assert.equal((await fetch(server.url+"/evidence/provenance.json")).status,404);
}finally{await server.close();}
`;
 writeFileSync(join(consumer,"smoke.mjs"),smoke);exec(process.execPath,["smoke.mjs"],consumer);
 const typed=`import { Glass, glassEffect, ContinuousScene, render, renderUnion, createCanvasRenderer, nativeFaceMatrix, desktopWidget, renderShellFrame, clockFontRequest, AirMipSource, renderInactiveWindowFrame, nativeWindowCapturedBinding, type Surface, type Viewport } from "@dofinances/liquid-plexiglass-26";
import { roundedBoxField } from "@dofinances/liquid-plexiglass-26/reference";
import { contourField, nativePublicOutline } from "@dofinances/liquid-plexiglass-26/geometry/field";
const normal: readonly [number,number]|null = contourField(nativePublicOutline("continuous",[-20,-10,40,20],[4,6,0,0]),[0,0]).opticalNormal; void normal;
import { query, createEvaluator } from "@dofinances/liquid-plexiglass-26/webgpu";
import { nativeAffineMatrix } from "@dofinances/liquid-plexiglass-26/native-affine";
const scene = new ContinuousScene(1,1,[.2,.4,.6,1]);
const surface: Surface = glassEffect({rect:[0,0,20,20],glass:Glass.regular});
const view: Viewport = {width:2,height:2,samples:1};
const frame: Float32Array = await render(surface,scene,view,{}, {backend:"cpu"});
await renderUnion([surface],scene,view,{backend:"cpu"});
const offscreen = await createCanvasRenderer({width:2,height:2},scene,{offscreen:true});
offscreen.draw(surface); offscreen.dispose();
await renderShellFrame(desktopWidget({active:true,scheme:"light"}),scene,view,{backend:"cpu"});clockFontRequest("12:34",63);
nativeFaceMatrix({white:.8,black:.2,saturation:1,premultipliedFill:[0,0,0,0]});
const windowSource = new AirMipSource([{width:1,height:1,values:[.2,.4,.6,1]}]);
await renderInactiveWindowFrame(surface,windowSource,view,{sourceRect:[0,0,20,20],backend:"cpu"});
nativeWindowCapturedBinding({style:"regular",scheme:"dark",active:false});
roundedBoxField(0,0,20,20,4); query({x:0,y:0,w:20,h:20,r:4}); nativeAffineMatrix(.8,.2,1); void createEvaluator; void frame;
// @ts-expect-error unknown material
glassEffect({rect:[0,0,20,20],glass:new Glass({style:"incorrect"})});
// @ts-expect-error invalid backend
await render(surface,scene,view,{}, {backend:"metal"});
// @ts-expect-error plain dimensions require explicit offscreen mode
await createCanvasRenderer({width:2,height:2},scene);
`;
 writeFileSync(join(consumer,"consumer.mts"),typed);
 exec(process.execPath,[join(root,"node_modules/typescript/bin/tsc"),"--strict","--noEmit","--module","nodenext","--target","es2022","consumer.mts"],consumer);
 console.log(JSON.stringify({version:metadata.version,private:metadata.private,files:pack.files.length,unpackedSize:pack.unpackedSize,entrypoints:Object.keys(metadata.exports).length,installedConsumer:"passed",typedConsumer:"passed",shaderServing:"passed"}));
}finally{rmSync(temp,{recursive:true,force:true});}
