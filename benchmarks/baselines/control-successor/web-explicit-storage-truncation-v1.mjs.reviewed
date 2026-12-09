// Explicit observed high-entropy RGBA16Float storage suboperator.
// Does NOT select a native compression mode or emulate adaptive compression.
export function explicitHalfStorageTruncationV1(word){
 if(!Number.isInteger(word)||word<0||word>65535||(word&0x7c00)===0x7c00)
  throw RangeError("Finite binary16 word required");
 return word&0xff00;
}
