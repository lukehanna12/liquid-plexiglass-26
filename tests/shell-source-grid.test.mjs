import test from "node:test";
import assert from "node:assert/strict";
import {ContinuousScene} from "../web/sampling.mjs";
import {AirMipSource} from "../web/air-mip-source.mjs";
import {shellSourceFromScene} from "../web/shell-native-material.mjs";
function reference(scene){
 const {width,height,origin,step}=scene,rect=[origin[0]-step[0]/2,origin[1]-step[1]/2,width*step[0],height*step[1]];
 const premul=scene.rgba;for(let i=0;i<premul.length;i+=4)for(let k=0;k<3;k++)premul[i+k]*=premul[i+3];
 const base=new ContinuousScene(width,height,premul,{origin,step}),levels=[{width,height,values:premul}];let w=width,h=height;
 while((w>1||h>1)&&levels.length<12){
  w=Math.max(1,Math.floor(w/2));h=Math.max(1,Math.floor(h/2));const dx=rect[2]/w,dy=rect[3]/h,values=new Float64Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=base.box(rect[0]+(x+.5)*dx,rect[1]+(y+.5)*dy,dx/2,dy/2);c[3]=Math.max(0,Math.min(1,c[3]));values.set(c,(y*w+x)*4);}
  levels.push({width:w,height:h,values});
 }
 return new AirMipSource(levels);
}
test("hoisted sparse mip grid preserves source Float32 transport and logical f64 samples",()=>{
 for(const [w,h,step] of [[1,17,[.3,1.7]],[31,27,[.2,1.75]],[64,32,[1,1]],[101,97,[.5,.25]]]){
  const rgba=new Float64Array(w*h*4);for(let i=0;i<rgba.length;i++)rgba[i]=((i*177+37)%1031)/1030;
  const scene=new ContinuousScene(w,h,rgba,{origin:[-17.25,4.125],step}),a=reference(scene),b=shellSourceFromScene(scene).source;
  assert.deepEqual(b.transport(),a.transport());
  for(let level=0;level<a.count;level++)for(let i=0;i<200;i++){
   const uv=[((i*97+13)%257)/256,((i*199+19)%263)/262];assert.deepEqual(b.sample(uv,level+.125),a.sample(uv,level+.125));
  }
 }
});
