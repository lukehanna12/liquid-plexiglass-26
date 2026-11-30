export function specializeHalfRound(source){
 const anchor="export function half(x){\n if(!Number.isFinite(x)||x===0)return x;";
 if(source.split(anchor).length!==2)throw Error("Pinned binary16 round source mismatch");
 return source.replace(anchor,'// Standard binary16 rounding when available; original arithmetic fallback.\nconst platformHalf=typeof Math.f16round==="function"?Math.f16round:null;\n'+anchor+'\n if(platformHalf)return platformHalf(x);');
}
