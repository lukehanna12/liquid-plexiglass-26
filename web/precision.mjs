// Output sampling and coordinate precision policy, not a native optical law.
// The safety margins are dispatch heuristics, not a formal shader error bound.
export function precisionPlan(surface,scene,{width,height,origin=[0,0],density=1,magnification=1,samples=2}){
 const rate=density*magnification;
 if(![width,height,samples].every(x=>Number.isSafeInteger(x)&&x>0)||width*height>16_777_216||samples>16||!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||![density,magnification,rate].every(x=>Number.isFinite(x)&&x>0))throw RangeError("Invalid precision viewport");
 const [left,top,w,h]=surface.rect;
 const span=[width/rate,height/rate],pixel=1/rate;
 const scale=Math.max(1,w,h,...origin.map((v,i)=>Math.abs(v-surface.rect[i])),...span,...scene.step);
 const world=Math.max(scale,...origin.map(Math.abs),Math.abs(left),Math.abs(top),...scene.origin.map(Math.abs));
 const budget=pixel/16;
 const gpuEstimate=scale*2**-23*16;
 const cpuEstimate=world*Number.EPSILON*16;
 const pathEstimate=surface.path?.tolerance??0;
 // A path's stored tolerance and f32 transport cannot support arbitrarily deep zoom.
 const route=cpuEstimate>budget?"unsupported":gpuEstimate>budget||pathEstimate>budget||surface.path?.gpuEligible===false?"cpu":"gpu";
 return Object.freeze({route,rate,pixel,budget,gpuEstimate,cpuEstimate,pathTolerance:pathEstimate});
}
export function renderCPU(surface,scene,viewport,state,sample,plan=precisionPlan(surface,scene,viewport),encode=x=>x){
 if(plan.route==="unsupported")throw RangeError("Coordinate precision exhausted; rebase the scene or use a higher precision evaluator");
 const {width,height,origin=[0,0],samples=2}=viewport,rate=plan.rate;
 const out=new Float32Array(width*height*4),count=samples*samples;
 // This is the final output only. No intermediate geometry or optical raster.
 // Geometry solver tolerance follows the logical footprint, not a stored sample grid.
 const options={...state,fieldTolerance:plan.budget};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
   const px=origin[0]+(x+(sx+.5)/samples)/rate,py=origin[1]+(y+(sy+.5)/samples)/rate;
   const c=sample(surface,scene,px,py,options);
   for(let k=0;k<3;k++)out[i+k]+=encode(c[k])*c[3]/count;
   out[i+3]+=c[3]/count;
  }
 }
 return out;
}
