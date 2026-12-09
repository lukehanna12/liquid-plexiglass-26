export async function replayCrossStage(fixture,api,backend,runner){
 const {binary16Bits,resolvedMaterialColor,OUTPUT_FORMATS}=api;
 const b=new DataView(new ArrayBuffer(4));const word=x=>{b.setFloat32(0,x,true);return b.getUint32(0,true);};
 let colorWords=0,outputWords=0;
 const equal=(a,b,msg)=>{if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error(msg);};
 const layout=(p,w,h,salt)=>Array.from({length:w*h},(_,i)=>{const x=i%w,y=Math.floor(i/w);return p[(x*3+y*5+salt+(x*y)%7)%p.length];}).flat();
 for(const q of fixture.sequences)for(let i=0;i<q.sources.length;i++){
  const n=q.sources[i],pal=fixture.palettes[n].map(([space,...rgba],j)=>{
   const a=resolvedMaterialColor(["srgb","linear","p3"][space],rgba).linearRGBA;
   equal(a.map(word),fixture.resolved[n][j],"Public color "+n+"/"+j);colorWords+=4;
   return [Math.fround(a[0]*a[3]),Math.fround(a[1]*a[3]),Math.fround(a[2]*a[3]),a[3]].map(binary16Bits);
  });
  const source=layout(pal,32,32,0),initial=layout(pal,64,4,11);
  equal(source,fixture.sourceWords[n],"Source "+n);equal(initial,q.initials[i],"Initial "+n);
  fixture.sourceWords[n]=source;q.initials[i]=initial;
 }
 const enc=backend==="gpu"?await api.createFixedAttachmentEncoder():null;
 let index=0;const frames=fixture.sequences.flatMap(q=>q.frames);
 try{
  const result=await runner(fixture,{...api,renderResolvedTemporalFrame:async(...args)=>{
   const r=await api.renderResolvedTemporalFrame(...args),f=frames[index++];
   const d=new Uint8Array(r.rgba.length*2),v=new DataView(d.buffer);
   for(let i=0;i<r.rgba.length;i++)v.setUint16(i*2,binary16Bits(r.rgba[i]),true);
   const fmt=OUTPUT_FORMATS[f.formatIndex],out=enc?await enc.encode(d,"rgba16Float",fmt):api.encodeFixedAttachment(d,"rgba16Float",fmt);
   const want=Uint8Array.from(fixture.output[f.name].match(/../g),x=>parseInt(x,16));
   equal(out,want,"Drawable "+f.name+" "+fmt);outputWords+=r.rgba.length;
   return r;
  }},backend);
  if(index!==frames.length)throw Error("Frame count");
  return {...result,colorWords,outputWords,...(enc?{adapter:enc.adapter}:{})};
 }finally{enc?.dispose();}
}
