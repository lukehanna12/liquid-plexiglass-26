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
 // Full positive uint32 dimension transport, large finite operands.
 // The helper is pure scalar/rectangle arithmetic; no texture is allocated.
 for(const w of [4097,8191,8192,8193,65535,65536,16777215,16777216,16777217,2147483647,2147483648,4294967295])for(const r of [6250,10000,100000,1e7,1e8])rows.push([w,1,r,r,0,0,1,1,0]);
 for(let i=0;i<4096;i++){
  const w=1+next()%0xffffffff,h=1+next()%0xffffffff;
  const r=f((next()%100000001)),o=i%31?f(next()%100000001):0;
  rows.push([w,h,r,o,(next()%20000001)-10000000,(next()%20000001)-10000000,next()%10000001,next()%10000001,next()%256]);
 }
 return rows;
}

// Independent native helper frontier: large uint32 dimensions, every
// Float32 power-of-two neighborhood, and zero/subnormal transport.
export function blurHelperDimensionFrontier(){
 const rows=[],f=Math.fround;
 for(let e=1;e<=31;e++)for(let j=-1000;j<=1000;j++){
  const w=2**e+j;if(w<1)continue;rows.push([w,1,f(1e8),f(1e8),0,0,1,1,0]);
 }
 for(let e=-126;e<=27;e++)for(let j=-64;j<=64;j++){
  const x=bits(f(2**e/f(1.6)))+j;if(x<=0||value(x)>1e8)continue;
  rows.push([0xffffffff,1,value(x),f(1e8),0,0,1,1,0],[0xffffffff,1,f(1e8),value(x),0,0,1,1,0]);
 }
 for(const w of [1,2,3,128,0xffffffff])for(const r of [0,1,2,3,0x7fffff,0x800000,0x800001,0x1000000,0x33800000,0x3f800000])for(const o of [0,1,2,0x7fffff,0x800000,0x800001,0x3f800000])rows.push([w,1,value(r),value(o),-1,-1,3,5,0]);
 return rows;
}
