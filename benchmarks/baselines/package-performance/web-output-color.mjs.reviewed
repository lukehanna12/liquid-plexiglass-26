// Explicit standalone color operations. Not a recovered runtime compositor chain.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
const finite=x=>Array.isArray(x)&&x.length===4&&x.every(Number.isFinite);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const even=x=>{const i=Math.floor(x),f=x-i;return i+(f>.5||(f===.5&&i%2!==0)?1:0);};
export function decodeSRGB(x){
 if(!Number.isFinite(x))throw RangeError("Finite color channel required");
 const a=Math.abs(x);return Math.sign(x)*(a<=.04045?a/12.92:((a+.055)/1.055)**2.4);
}
export function encodeSRGB(x){
 if(!Number.isFinite(x))throw RangeError("Finite color channel required");
 const a=Math.abs(x);return Math.sign(x)*(a<=.0031308?12.92*a:1.055*a**(1/2.4)-.055);
}
// Retained standalone ColorSync seven-stage parameter model, real arithmetic.
// No claim of bit-exact private pow or fused matrix arithmetic.
const DECODE=[2.4000000953674316,.9478672742843628,.05213269963860512,.07739938050508499,.040449999272823334,0,0];
const ENCODE=[.4166666567325592,1.1371190547943115,0,12.920000076293945,.003130804980173707,-.054999999701976776,0];
const MATRIX=[[.8224260807037354,.17755700647830963,.000016891721315914765],[.0332198292016983,.9667982459068298,-.00001806962609407492],[.01707417704164982,.07237478345632553,.9105510711669922]];
function curve(v,[g,a,b,c,d,e,f]){
 const x=Math.abs(v);return Math.sign(v)*(x>=d?(a*x+b)**g+e:c*x+f);
}
export function standaloneDisplayConversion(rgba){
 if(!finite(rgba))throw RangeError("Four finite channels required");
 const a=rgba.slice(0,3).map(v=>curve(v,DECODE));
 const out=[...MATRIX.map(r=>curve(r.reduce((s,v,i)=>s+v*a[i],0),ENCODE)),rgba[3]];
 if(!out.every(Number.isFinite))throw RangeError("Nonfinite color conversion");return out;
}
// Explicit truncation toward zero on a finite f32 render-target operand.
// Distinct from IEEE nearest-even binary16 serialization used elsewhere.
export function halfTowardZeroBits(value){
 if(!Number.isFinite(value))throw RangeError("Finite channel required");
 let x=Math.fround(value);
 if(!Number.isFinite(x))throw RangeError("Outside finite f32 domain");
 let bits=binary16Bits(x);
 if(Math.abs(decodeBinary16(bits))>Math.abs(x))bits--;
 return bits;
}
export const OUTPUT_FORMATS=Object.freeze(["rgba16Float","bgra8Unorm","bgra8Unorm_sRGB","bgra10XR","bgra10XR_sRGB"]);
// Native Metal XR sRGB positive output-code transitions. Each entry is
// the first nonnegative binary16 word producing code 385+i. These are
// scalar output-format quantization boundaries, not a sampled optical field.
const XR_SRGB_THRESHOLDS=Object.freeze([
    1025, 2560, 3840, 4225, 4480, 4737, 5185, 5312, 5441, 5568, 5824, 5953, 6080, 6177, 6305, 6368,
    6433, 6496, 6624, 6689, 6752, 6817, 6945, 7008, 7073, 7185, 7216, 7280, 7313, 7377, 7408, 7472,
    7536, 7600, 7633, 7697, 7761, 7825, 7889, 7953, 8017, 8081, 8145, 8201, 8233, 8280, 8312, 8344,
    8393, 8425, 8457, 8504, 8536, 8585, 8632, 8664, 8713, 8760, 8809, 8841, 8888, 8937, 8984, 9033,
    9080, 9129, 9193, 9228, 9253, 9276, 9308, 9333, 9365, 9388, 9420, 9445, 9477, 9509, 9541, 9564,
    9596, 9628, 9660, 9692, 9724, 9756, 9788, 9829, 9861, 9893, 9932, 9964, 10005, 10037, 10076, 10108,
    10149, 10188, 10220, 10251, 10270, 10291, 10310, 10331, 10350, 10374, 10395, 10414, 10435, 10459, 10478, 10502,
    10523, 10547, 10566, 10590, 10614, 10638, 10662, 10686, 10710, 10734, 10758, 10782, 10806, 10835, 10859, 10883,
    10910, 10934, 10963, 10987, 11014, 11043, 11070, 11099, 11123, 11150, 11182, 11211, 11238, 11266, 11279, 11295,
    11310, 11326, 11339, 11355, 11370, 11386, 11402, 11418, 11431, 11447, 11463, 11482, 11498, 11514, 11530, 11546,
    11563, 11579, 11598, 11614, 11631, 11650, 11666, 11683, 11702, 11719, 11738, 11755, 11774, 11794, 11811, 11830,
    11850, 11867, 11887, 11906, 11926, 11946, 11963, 11983, 12003, 12023, 12043, 12063, 12086, 12106, 12126, 12146,
    12167, 12187, 12210, 12231, 12251, 12274, 12292, 12303, 12314, 12325, 12336, 12347, 12359, 12370, 12381, 12393,
    12404, 12416, 12428, 12439, 12451, 12463, 12475, 12487, 12499, 12511, 12523, 12536, 12548, 12560, 12573, 12585,
    12598, 12611, 12624, 12636, 12649, 12662, 12675, 12689, 12702, 12715, 12728, 12742, 12755, 12769, 12783, 12796,
    12810, 12824, 12838, 12852, 12866, 12880, 12894, 12908, 12923, 12937, 12952, 12966, 12981, 12996, 13010, 13025,
    13040, 13055, 13070, 13086, 13101, 13116, 13131, 13147, 13162, 13178, 13194, 13210, 13225, 13241, 13257, 13273,
    13289, 13306, 13317, 13325, 13334, 13342, 13350, 13358, 13367, 13375, 13384, 13392, 13401, 13409, 13418, 13426,
    13435, 13444, 13453, 13461, 13470, 13479, 13488, 13497, 13506, 13515, 13524, 13533, 13542, 13551, 13561, 13570,
    13579, 13589, 13598, 13607, 13617, 13626, 13636, 13645, 13655, 13665, 13674, 13684, 13694, 13704, 13714, 13723,
    13733, 13743, 13753, 13763, 13773, 13784, 13794, 13804, 13814, 13824, 13835, 13845, 13856, 13866, 13877, 13887,
    13898, 13908, 13919, 13930, 13940, 13951, 13962, 13973, 13984, 13995, 14006, 14017, 14028, 14039, 14050, 14061,
    14072, 14084, 14095, 14106, 14118, 14129, 14141, 14152, 14164, 14175, 14187, 14199, 14210, 14222, 14234, 14246,
    14258, 14270, 14282, 14294, 14306, 14318, 14330, 14339, 14345, 14352, 14358, 14364, 14370, 14376, 14383, 14389,
    14395, 14401, 14408, 14414, 14421, 14427, 14433, 14440, 14446, 14453, 14459, 14466, 14472, 14479, 14485, 14492,
    14499, 14505, 14512, 14519, 14525, 14532, 14539, 14546, 14553, 14559, 14566, 14573, 14580, 14587, 14594, 14601,
    14608, 14615, 14622, 14629, 14636, 14643, 14650, 14657, 14664, 14672, 14679, 14686, 14693, 14701, 14708, 14715,
    14722, 14730, 14737, 14745, 14752, 14760, 14767, 14774, 14782, 14790, 14797, 14805, 14812, 14820, 14828, 14835,
    14843, 14851, 14858, 14866, 14874, 14882, 14890, 14897, 14905, 14913, 14921, 14929, 14937, 14945, 14953, 14961,
    14969, 14977, 14985, 14993, 15002, 15010, 15018, 15026, 15034, 15043, 15051, 15059, 15068, 15076, 15084, 15093,
    15101, 15110, 15118, 15127, 15135, 15144, 15152, 15161, 15170, 15178, 15187, 15196, 15204, 15213, 15222, 15231,
    15239, 15248, 15257, 15266, 15275, 15284, 15293, 15302, 15311, 15320, 15329, 15338, 15347, 15356, 15363, 15367,
    15372, 15377, 15381, 15386, 15390, 15395, 15400, 15404, 15409, 15414, 15419, 15423, 15428, 15433, 15437, 15442,
    15447, 15452, 15457, 15461, 15466, 15471, 15476, 15481, 15486, 15491, 15496, 15500, 15505, 15510, 15515, 15520,
    15525, 15530, 15535, 15540, 15545, 15550, 15555, 15560, 15565, 15571, 15576, 15581, 15586, 15591, 15596, 15601,
    15607, 15612, 15617, 15622, 15627, 15633, 15638, 15643, 15648, 15654, 15659, 15664, 15670, 15675, 15680, 15686,
    15691, 15696, 15702, 15707, 15713, 15718, 15723, 15729, 15734, 15740, 15745, 15751, 15756, 15762, 15767, 15773,
    15779, 15784, 15790, 15795, 15801, 15807, 15812, 15818, 15824, 15829, 15835, 15841, 15846, 15852, 15858, 15864,
    15869, 15875, 15881, 15887, 15893, 15899, 15904, 15910, 15916, 15922, 15928, 15934, 15940, 15946, 15952, 15958,
    15964, 15970, 15976, 15982, 15988, 15994, 16000, 16006, 16012, 16018, 16024, 16030, 16036, 16042, 16049,
]);
function nativeXRSRGBCode(x){
 const half=binary16Bits(x),magnitude=half&0x7fff;
 let lo=0,hi=XR_SRGB_THRESHOLDS.length;
 while(lo<hi){const mid=(lo+hi)>>>1;if(XR_SRGB_THRESHOLDS[mid]<=magnitude)lo=mid+1;else hi=mid;}
 return half&0x8000?Math.max(0,384-lo):384+lo;
}
// Native BGRA8 sRGB positive Float32 code transitions, not an optical field.
const BGRA8_SRGB_THRESHOLDS=Object.freeze([
    956303361, 968887297, 979373569, 982518017, 984615681, 986713345, 990382209, 991431041,
    992479873, 993528705, 995626369, 996675201, 997724033, 999033025, 999557441, 1000606273,
    1001655105, 1002179521, 1003228353, 1004277185, 1005326017, 1006374849, 1007028321, 1007814945,
    1008339361, 1009125985, 1009650401, 1010437025, 1010961441, 1011748065, 1012534689, 1013321313,
    1014107937, 1014894561, 1015482481, 1015875793, 1016269105, 1016793521, 1017317937, 1017711249,
    1018235665, 1018760081, 1019284497, 1019940017, 1020464433, 1020988849, 1021644369, 1022168785,
    1022824305, 1023445001, 1023772761, 1024100521, 1024428281, 1024756041, 1025083801, 1025477113,
    1025804873, 1026198185, 1026591497, 1026984809, 1027378121, 1027771433, 1028164745, 1028558057,
    1029016921, 1029410233, 1029869097, 1030327961, 1030786825, 1031245689, 1031704553, 1031981101,
    1032243309, 1032472741, 1032734949, 1032997157, 1033226589, 1033488797, 1033783781, 1034045989,
    1034308197, 1034603181, 1034865389, 1035160373, 1035455357, 1035750341, 1036045325, 1036340309,
    1036668069, 1036963053, 1037290813, 1037618573, 1037946333, 1038274093, 1038601853, 1038929613,
    1039290149, 1039617909, 1039978445, 1040263187, 1040443455, 1040623723, 1040803991, 1041000647,
    1041180915, 1041377571, 1041574227, 1041770883, 1041967539, 1042164195, 1042360851, 1042573895,
    1042770551, 1042983595, 1043196639, 1043409683, 1043622727, 1043852159, 1044065203, 1044294635,
    1044524067, 1044737111, 1044966543, 1045212363, 1045441795, 1045687615, 1045917047, 1046162867,
    1046408687, 1046654507, 1046900327, 1047162535, 1047408355, 1047670563, 1047932771, 1048194979,
    1048457187, 1048647698, 1048778802, 1048918100, 1049057398, 1049196696, 1049335994, 1049475292,
    1049614590, 1049762082, 1049901380, 1050048872, 1050196364, 1050343856, 1050499542, 1050647034,
    1050802720, 1050950212, 1051105898, 1051261584, 1051417270, 1051581150, 1051736836, 1051900716,
    1052064596, 1052228476, 1052392356, 1052556236, 1052728310, 1052900384, 1053064264, 1053236338,
    1053416606, 1053588680, 1053760754, 1053941022, 1054121290, 1054301558, 1054481826, 1054662094,
    1054850556, 1055030824, 1055219286, 1055407748, 1055596210, 1055784672, 1055981328, 1056169790,
    1056366446, 1056563102, 1056759758, 1056964608, 1057062937, 1057165362, 1057263690, 1057366115,
    1057472637, 1057575062, 1057677487, 1057784009, 1057890531, 1057997053, 1058103575, 1058210097,
    1058320716, 1058431335, 1058541954, 1058652573, 1058763192, 1058873811, 1058988527, 1059099146,
    1059213862, 1059332675, 1059447391, 1059562107, 1059680920, 1059799733, 1059918546, 1060037359,
    1060156172, 1060279082, 1060397895, 1060520805, 1060643715, 1060770722, 1060893632, 1061020639,
    1061143549, 1061270556, 1061397563, 1061528667, 1061655674, 1061786778, 1061917882, 1062048986,
    1062180090, 1062315291, 1062446395, 1062581596, 1062716797, 1062851998, 1062987199, 1063126497,
    1063265795, 1063405093, 1063544391, 1063683689, 1063822987, 1063966382, 1064109777, 1064253172,
    1064396567, 1064539962, 1064687454, 1064834946, 1064982438, 1065129930, 1065277422,
]);
const srgb8Word=new DataView(new ArrayBuffer(4));
function nativeBGRA8SRGBCode(x){
 srgb8Word.setFloat32(0,x,true);
 const w=srgb8Word.getUint32(0,true);
 if(w&0x80000000)return 0;
 let lo=0,hi=BGRA8_SRGB_THRESHOLDS.length;
 while(lo<hi){const m=(lo+hi)>>>1;if(BGRA8_SRGB_THRESHOLDS[m]<=w)lo=m+1;else hi=m;}
 return lo;
}
// Finite target-derived format operation, not the native display chain.
export function encodeFixedOutput(rgba,format){
 if(!finite(rgba)||!OUTPUT_FORMATS.includes(format))throw RangeError("Invalid explicit output");
 const src=rgba.map(Math.fround);
 if(!src.every(Number.isFinite))throw RangeError("Outside finite f32 domain");
 if(format==="rgba16Float"){
  const out=new Uint8Array(8),view=new DataView(out.buffer);
  src.forEach((x,i)=>view.setUint16(i*2,halfTowardZeroBits(x),true));return out;
 }
 const bgra=[src[2],src[1],src[0],src[3]];
 if(format.startsWith("bgra10"))bgra[3]=clamp(bgra[3],0,1);
 if(format==="bgra10XR_sRGB"){
  const out=new Uint8Array(8),view=new DataView(out.buffer);
  for(let i=0;i<3;i++)view.setUint16(i*2,nativeXRSRGBCode(bgra[i])*64,true);
  view.setUint16(6,even(384+510*decodeBinary16(binary16Bits(bgra[3])))*64,true);
  return out;
 }else if(format==="bgra8Unorm_sRGB")return Uint8Array.from([nativeBGRA8SRGBCode(bgra[0]),nativeBGRA8SRGBCode(bgra[1]),nativeBGRA8SRGBCode(bgra[2]),clamp(even(255*bgra[3]),0,255)]);
 if(format.startsWith("bgra10")){
  const out=new Uint8Array(8),view=new DataView(out.buffer);
  bgra.forEach((x,i)=>{const v=format==="bgra10XR"?decodeBinary16(binary16Bits(x)):x;view.setUint16(i*2,clamp(even(384+510*v),0,1023)*64,true);});return out;
 }
 return Uint8Array.from(bgra,x=>clamp(even(255*x),0,255));
}

// Explicit tightly packed little-endian linear RGBA attachment transport.
// No color-space selection, unpremultiplication, tone mapping or re-sampling.
function attachmentLayout(bytes,sourceFormat,format){
 if(!(bytes instanceof Uint8Array)||!["rgba16Float","rgba32Float"].includes(sourceFormat)||!OUTPUT_FORMATS.includes(format))throw RangeError("Invalid explicit attachment encoding");
 const half=sourceFormat==="rgba16Float",stride=half?8:16,wide=format!=="bgra8Unorm"&&format!=="bgra8Unorm_sRGB";
 if(bytes.byteLength%stride)throw RangeError("Incomplete RGBA attachment pixel");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=bytes.byteLength/stride;
 for(let i=0;i<bytes.byteLength;i+=stride/4){
  const w=half?view.getUint16(i,true):view.getUint32(i,true);
  if(half?(w&0x7c00)===0x7c00:(w&0x7f800000)===0x7f800000)throw RangeError("Nonfinite attachment word");
 }
 return {half,stride,wide,view,count,outStride:wide?8:4};
}
export function encodeFixedAttachment(bytes,sourceFormat,format){
 const {half,stride,view,count,outStride}=attachmentLayout(bytes,sourceFormat,format);
 if(half&&format==="rgba16Float")return Uint8Array.from(bytes);
 const out=new Uint8Array(count*outStride);
 for(let i=0;i<count;i++){
  const p=i*stride,rgba=Array.from({length:4},(_,k)=>half?decodeBinary16(view.getUint16(p+2*k,true)):view.getFloat32(p+4*k,true));
  out.set(encodeFixedOutput(rgba,format),i*outStride);
 }
 return out;
}

// Independent integer WGSL implementation of the fixed format word contract.
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
export async function createFixedAttachmentEncoder(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw Error("WebGPU unavailable for attachment encoding");
 const shaderSource=startShaderLoad(async()=>{
  const response=await fetch(new URL("./output-encoding.wgsl",import.meta.url));
  if(!response.ok)throw Error("Attachment encoding shader unavailable");
  return response.text();
 });
 const device=await adapter.requestDevice();
 let table=null,batch=null,disposed=false,lost=false;const errors=[];
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Attachment encoder unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;batch?.dispose();table?.destroy();device.removeEventListener("uncapturederror",onError);device.destroy();}};
 try{
  const module=device.createShaderModule({code:await shaderSource()});
  const info=await module.getCompilationInfo(),invalid=info.messages.filter(m=>m.type==="error");
  if(invalid.length)throw Error(invalid.map(m=>m.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  const thresholds=Uint32Array.from([...XR_SRGB_THRESHOLDS,...BGRA8_SRGB_THRESHOLDS]);
  table=device.createBuffer({size:thresholds.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});
  new Uint32Array(table.getMappedRange()).set(thresholds);table.unmap();
  batch=createBatchExecutor(device,pipeline,(src,out)=>[src,out,table],check);
  const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
  const maxRows=Math.min(16384,Math.floor(limit/24),device.limits.maxComputeWorkgroupsPerDimension*64);
  if(maxRows<1)throw RangeError("Insufficient GPU attachment encoding budget");
  check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async encode(bytes,sourceFormat,format){
    check();
    if(!(bytes instanceof Uint8Array))throw RangeError("Invalid explicit attachment encoding");
    // Snapshot before any await, including the validation of the input.
    const {half,stride,wide,view,count,outStride}=attachmentLayout(Uint8Array.from(bytes),sourceFormat,format);
    const out=new Uint8Array(count*outStride),dst=new DataView(out.buffer),mode=OUTPUT_FORMATS.indexOf(format);
    for(let base=0;base<count;base+=maxRows){
     const n=Math.min(maxRows,count-base),rows=new Uint32Array(n*6);
     for(let i=0;i<n;i++){
      const p=(base+i)*stride;
      for(let k=0;k<4;k++)rows[i*6+k]=half?view.getUint16(p+2*k,true):view.getUint32(p+4*k,true);
      rows[i*6+4]=half?0:1;rows[i*6+5]=mode;
     }
     await batch.run(rows,n*16,Math.ceil(n/64),mapped=>{
      const a=new Uint32Array(mapped);
      for(let i=0;i<n;i++)for(let k=0;k<4;k++){
       const p=(base+i)*outStride;
       if(wide)dst.setUint16(p+k*2,a[i*4+k],true);else dst.setUint8(p+k,a[i*4+k]);
      }
     });
    }
    check();return out;
   },dispose});
 }catch(e){dispose();throw e;}
}
