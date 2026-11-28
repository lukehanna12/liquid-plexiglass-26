// Output sampling and coordinate precision policy, not a native optical law.
// The safety margins are dispatch heuristics, not a formal shader error bound.
export const MAX_OUTPUT_PIXELS=16_777_216;
export const MAX_FINAL_SAMPLES=67_108_864;

export function validateViewport({width,height,origin=[0,0],density=1,magnification=1,samples=2}){
 const rate=density*magnification,pixel=1/rate,span=[width/rate,height/rate];
 if(![width,height,samples].every(x=>Number.isSafeInteger(x)&&x>0)||
    width*height>MAX_OUTPUT_PIXELS||samples>16||width*height*samples*samples>MAX_FINAL_SAMPLES||
    !Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||
    ![density,magnification,rate,pixel,...span].every(x=>Number.isFinite(x)&&x>0)||
    !origin.every((v,i)=>Number.isFinite(v+span[i])))throw RangeError("Invalid or oversized precision viewport");
 return {width,height,origin:origin.slice(),density,magnification,samples,rate,pixel,span};
}
export function precisionPlan(surface,scene,viewport){
 const {origin,rate,pixel,span}=validateViewport(viewport);
 const [left,top,w,h]=surface.rect;
 const scale=Math.max(1,w,h,...origin.map((v,i)=>Math.abs(v-surface.rect[i])),...span,...scene.step);
 const world=Math.max(scale,...origin.map(Math.abs),Math.abs(left),Math.abs(top),...scene.origin.map(Math.abs));
 const budget=pixel/16;
 const gpuEstimate=scale*2**-23*16;
 const cpuEstimate=world*Number.EPSILON*16;
 const pathEstimate=surface.path?.tolerance??0;
 // Transport coordinates must fit the exact bounded integer source cell
 // representation. The continuous CPU sampler is not bound by this GPU ABI.
 const grid=origin.map((v,i)=>(v-scene.origin[i])/scene.step[i]);
 const gridEnd=grid.map((v,i)=>v+span[i]/scene.step[i]);
 const gpuGrid=grid.concat(gridEnd).every(v=>Number.isFinite(v)&&Math.abs(v)<=1048575);
 const route=cpuEstimate>budget||budget===0?"unsupported":
   gpuEstimate>budget||pathEstimate>budget||surface.path?.gpuEligible===false||!gpuGrid?"cpu":"gpu";
 return Object.freeze({route,rate,pixel,budget,gpuEstimate,cpuEstimate,pathTolerance:pathEstimate,gpuGrid});
}
export function renderCPU(surface,scene,viewport,state,sample,plan=precisionPlan(surface,scene,viewport),encode=x=>x){
 if(plan.route==="unsupported")throw RangeError("Coordinate precision exhausted; rebase the scene or use a higher precision evaluator");
 const {width,height,origin,samples,rate}=validateViewport(viewport);
 if(rate!==plan.rate)throw RangeError("Viewport precision plan mismatch");
 const out=new Float32Array(width*height*4),count=samples*samples;
 // Only the final output is sampled. Curves and optical fields stay analytic.
 const options={...state,fieldTolerance:plan.budget};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
   const px=origin[0]+(x+(sx+.5)/samples)/rate,py=origin[1]+(y+(sy+.5)/samples)/rate;
   const c=sample(surface,scene,px,py,options);
   if(c?.length!==4||!c.every(Number.isFinite)||c[3]<0||c[3]>1)throw Error("Invalid continuous optical sample");
   for(let k=0;k<3;k++)out[i+k]+=encode(c[k])*c[3]/count;
   out[i+3]+=c[3]/count;
  }
 }
 return out;
}
