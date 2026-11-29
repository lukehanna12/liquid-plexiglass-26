// Deterministic explicit helper operands, not public-state assumptions.
const view=new DataView(new ArrayBuffer(4));
export function bits(x){view.setFloat32(0,x,true);return view.getUint32(0,true);}
export function value(x){view.setUint32(0,x,true);return view.getFloat32(0,true);}
export function blurHelperCases(){
 const rows=[],f=Math.fround,dimensions=[[1,1],[2,3],[63,31],[128,256],[4096,2048]];
 for(const [w,h] of dimensions)for(let e=-5;e<=13;e++)for(let j=-16;j<=16;j++)for(const k of [-1,0,1]){
  const r=value(bits(f(2**e/f(1.6)))+j),o=k<0?0:k===0?r:1000;
  rows.push([w,h,r,o,0,0,256,256,(j+16)%4]);
 }
 let rng=0x6ac17e25;const next=()=>rng=(Math.imul(rng,1664525)+1013904223)>>>0;
 for(let i=0;i<8192;i++){
  const w=1+next()%4096,h=1+next()%4096,r=f((next()%409600)/64),o=f((next()%409600)/64);
  const x=(next()%2_000_001)-1_000_000,y=(next()%2_000_001)-1_000_000,bw=next()%100000,bh=next()%100000;
  rows.push([w,h,r,o,x,y,i%17?bw:0,i%19?bh:0,next()%256]);
 }
 // Exact and near-half-integer expansion boundaries with fractional Float32 values.
 for(let i=0;i<1024;i++){
  const r=i%31?f(i/7):0,o=value(bits(f((i+1)/2.8))+(i%3)-1);
  rows.push([512,511,r,o,-i,i-512,37,61,i%256]);
 }
 return rows;
}
