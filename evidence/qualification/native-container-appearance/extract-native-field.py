"""Owned 25F80 system shader evidence. Extract named AIR modules locally.
No native intermediate field raster enters the portable implementation."""
from pathlib import Path
import hashlib,struct,subprocess,tempfile,json
lib=Path("/System/Library/Frameworks/QuartzCore.framework/Versions/A/Resources/default.metallib")
def sha(b):return hashlib.sha256(b).hexdigest()
raw=lib.read_bytes()
magic,n=struct.unpack_from(">II",raw)
assert magic==0xcafebabe and n>=1
_,_,off,size,_=struct.unpack_from(">IIIII",raw,8)
b=raw[off:off+size];assert b[:4]==b"MTLB"
names=["sdf_gen_field_lph","sdf_gen_field_lpf","sdf_gen_gradients_lph","sdf_gen_gradients_lpf","sdf_filter_vert_lph"]
mods={}
with tempfile.TemporaryDirectory() as tmp:
 for name in names:
  i=b.index(name.encode()+b"\0");o=b.index(b"OFFT",i);m=b.index(b"MDSZ",o)
  start=struct.unpack_from("<Q",b,72)[0]+struct.unpack_from("<QQQ",b,o+6)[2]
  count=struct.unpack_from("<Q",b,m+6)[0]
  air=b[start:start+count];p=Path(tmp)/f"{name}.air";p.write_bytes(air)
  ir=subprocess.check_output(["xcrun","air-opt","-S",str(p),"-o","-"],text=True)
  if "gen_field" in name:
   assert "air.read_texture_2d.u.v4i32" in ir and "fast_sqrt" in ir and "5.000000e-01" in ir
  if "gen_gradients" in name:
   assert "fast_rsqrt" in ir and "i32 -1, i32 0" in ir and "i32 0, i32 1" in ir
  mods[name]={"airSHA256":sha(air),"bytes":len(air),"irBodySHA256":sha(ir[ir.index("define "):ir.index("\n; Function Attrs:",ir.index("define "))].encode()) if "gen_" in name else None}
print(json.dumps({"build":subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip(),"librarySHA256":sha(raw),"sliceSHA256":sha(b),"modules":mods,"scope":"Field generator consumes resolved nearest seed coordinates and source alpha, computes signed distance plus boundary-alpha correction, then scale and offset. Gradient generator uses centered axial differences and normalized gradient. These are raster field stages; neither establishes smoothness-to-boundary merger selection. No raster port."},indent=2))
