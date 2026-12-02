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
 }else if(format.endsWith("_sRGB"))for(let i=0;i<3;i++)bgra[i]=encodeSRGB(bgra[i]);
 if(format.startsWith("bgra10")){
  const out=new Uint8Array(8),view=new DataView(out.buffer);
  bgra.forEach((x,i)=>{const v=format==="bgra10XR"?decodeBinary16(binary16Bits(x)):x;view.setUint16(i*2,clamp(even(384+510*v),0,1023)*64,true);});return out;
 }
 return Uint8Array.from(bgra,x=>clamp(even(255*x),0,255));
}
