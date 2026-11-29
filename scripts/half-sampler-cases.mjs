// Deterministic parity inputs, not a native evidence corpus.
export function halfCases(){
 let rng=0x79f2ab31;
 const next=()=>rng=(Math.imul(rng,1664525)+1013904223)>>>0;
 const rows=[];
 for(let i=0;i<8192;i++){
  const taps=Array.from({length:4},()=>{const b=next()&65535;return (b&0x7c00)===0x7c00?b^0x0400:b;});
  rows.push({taps,kx:i%257,ky:next()%257});
 }
 for(const b of [0,1,0x3ff,0x400,0x3c00,0x7bff,0x8001,0xfbff])for(const kx of [0,1,128,255,256])rows.push({taps:[b,b,b,b],kx,ky:256-kx});
 return rows;
}

export function mipCases(){
 let rng=0x83ace163;const next=()=>rng=(Math.imul(rng,1664525)+1013904223)>>>0;
 const word=()=>{const b=next()&65535;return (b&0x7c00)===0x7c00?b^0x0400:b;};
 return Array.from({length:8192},(_,i)=>({taps:Array.from({length:4},word),tapsB:Array.from({length:4},word),kx:i%257,ky:next()%257,bx:next()%257,by:next()%257,r:i%64}));
}
