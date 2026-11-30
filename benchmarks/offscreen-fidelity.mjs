// Diagnostic code-value comparison against independently observed native frames.
// It does not identify the private optical stage responsible for any difference.
export function roiError(candidate,reference,width,height,roi){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||candidate.length!==width*height*4||reference.length!==candidate.length)throw RangeError("RGBA8 frame dimensions");
 const [x,y,w,h]=roi;
 if(![x,y,w,h].every(Number.isSafeInteger)||x<0||y<0||w<1||h<1||x+w>width||y+h>height)throw RangeError("Invalid matched ROI");
 let n=0,absolute=0,squared=0,max=0;
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
  const p=(j*width+i)*4;
  if(candidate[p+3]!==255||reference[p+3]!==255)throw Error("Opaque sRGB fixture required");
  for(let k=0;k<3;k++){const d=Math.abs(candidate[p+k]-reference[p+k]);absolute+=d;squared+=d*d;max=Math.max(max,d);n++;}
 }
 return {rgbChannels:n,maeCodes:absolute/n,rmseCodes:Math.sqrt(squared/n),maxCodeError:max};
}
export function replicateRange(candidate,references,width,height,roi){
 if(references.length!==2)throw Error("Two native witnesses required");
 const observations=references.map(r=>roiError(candidate,r,width,height,roi));
 return {observations,rmseRange:[Math.min(...observations.map(x=>x.rmseCodes)),Math.max(...observations.map(x=>x.rmseCodes))]};
}
