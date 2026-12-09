// Finite constant RGBA16Float 8x4 block identity candidate.
// A null result deliberately says nothing about other compression modes.
export function tryConstantHalfStorageBlockV1(words){
 if(!(words instanceof Uint16Array)||words.length!==128)
  throw RangeError("Expected 8x4 RGBA16Float block");
 for(let i=0;i<128;i++){
  if((words[i]&0x7c00)===0x7c00)throw RangeError("Finite binary16 words required");
 }
 for(let i=4;i<128;i++)if(words[i]!==words[i%4])return null;
 return new Uint16Array(words);
}
