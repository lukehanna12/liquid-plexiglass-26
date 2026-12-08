// Independent logical sequence projection. Native mounted dimensions and
// explicit events are evidence; the remaining source, time and optical
// operands are declared projection inputs, not native framebuffer identity.
export async function integrationFrames(lp,rows,trace,consume){
 const state=lp.nativeControlState,step=lp.advanceNativeControl,layout=lp.nativeControlLayout;
 const sourceRect=[-16,-16,640,240];
 const render=async(l,gray,binding=null,tag)=>{
  const r=l.regions.thumb??l.regions.popup??l.rect;
  const view={width:4,height:3,origin:[r[0]+.125,r[1]+r[3]/2-1.5],samples:1};
  const source={source:new lp.AirMipSource([{width:1,height:1,values:[gray,gray,gray,1]}]),sourceRect};
  await consume(l,view,source,binding?{button:binding}:{},tag);
 };
 for(const x of rows){
  const route=x.route,kind=route.startsWith("button-")?"button":route==="menu"?"dropdown":route;
  let s=state(kind,{scheme:x.scheme,rtl:x.rtl,style:kind==="button"?route.slice(7):"regular",count:x.count,value:kind==="slider"?.13:kind.includes("toggle")?0:.25});
  const options={rect:[0,0,...x.size]};
  let m=lp.nativeCommandMenuState({scheme:x.scheme,rtl:x.rtl,count:x.count,disabledItems:[1]});
  for(let i=0;i<4;i++){
   const t=i*.2,gray=i%2===0?x.gray:.875;
   if(route==="menu"){
    if(i===1)m=lp.advanceNativeCommandMenu(m,"open",t);
    if(i===2)m=lp.advanceNativeCommandMenu(m,"choose",t,{index:0});
    if(i===3){m=lp.advanceNativeCommandMenu(m,"open",t);m=lp.advanceNativeCommandMenu(m,"choose",t,{index:1});}
    await render(lp.nativeCommandMenuLayout(m,options),gray,null,{route,scheme:x.scheme,rtl:x.rtl,i});continue;
   }
   if(i>0){
    if(kind==="button")s=step(s,["tick","down","move","up"][i],t,{inside:i!==2});
    else if(kind.includes("segmented"))s=step(s,"set",t,{index:i===1?1:i===2?2:0});
    else if(kind==="slider")s=step(s,"set",t,{value:i===1?.67:i===2?.31:.13});
    else if(kind.includes("toggle"))s=step(s,"set",t,{value:i===1?1:0});
    else s=step(s,["tick","open","dismiss","open"][i],t);
   }
   await render(layout(s,{...options,time:t+(i===0?0:.12)}),gray,null,{route,scheme:x.scheme,rtl:x.rtl,i});
  }
 }
 let s;
 for(const x of trace){
  if(x.reset)s=lp.resolvedMaterialSpringZero();
  const order={styles:x.keys,tints:[]},orders={velocity:order,acceleration:order,residual:order,tolerance:order};
  s=lp.resolvedMaterialSpringAdvance(s,{response:.5,dampingFraction:1,blendDuration:0},{scalar:x.delta,pair:[0,0],styles:x.keys.map((k,i)=>[k,x.styles[i]]),tints:[]},x.time,orders);
  const map=new Map(s.position.styles),q=s.finished?x.target:Math.fround(x.base+s.position.scalar),d=s.finished?Number(x.target<7/32):Number(x.base<7/32)+(map.get(x.keys.find(k=>k.endsWith("01")))??0);
  const black=lp.nativeActiveControlFaceBlack(q,d);
  if(black!==x.black)throw Error("Native black field residual");
  const l=layout(state("button",{scheme:"light"}),{rect:[0,0,94,24]});
  // Other face words deliberately fixed, not presented as native recovery.
  const binding=lp.nativeControlOptics("regular","light",{sourceRect,pressed:false,size:[94,24],face:{white:Math.fround(.85),black,saturation:1,fill:[0,0,0,Math.fround(.2)]}});
  await render(l,q,binding,{route:"active-black-binding",phase:x.phase,time:x.time});
 }
}
