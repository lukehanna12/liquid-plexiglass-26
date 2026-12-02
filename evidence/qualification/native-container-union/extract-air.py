"""Extract the native SDF union helper and textured backdrop input contract.
No intermediate raster, native runtime code, or AIR blob is shipped."""
from pathlib import Path
import hashlib,struct,subprocess,tempfile,json,re
lib=Path("/System/Library/Frameworks/QuartzCore.framework/Versions/A/Resources/default.metallib")
def sha(b):return hashlib.sha256(b).hexdigest()
raw=lib.read_bytes()
assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
assert struct.unpack_from(">I",raw)[0]==0xcafebabe
_,_,off,size,_=struct.unpack_from(">IIIII",raw,8)
b=raw[off:off+size];assert b[:4]==b"MTLB"
names=["fixed_frag_lph_cpf","fixed_frag_lph_cph","fixed_frag_lpf_cpf","glass_background_lph","glass_background_no_bleed_lph","glass_foreground_lph"]
mods={}
with tempfile.TemporaryDirectory() as tmp:
 for name in names:
  i=b.index(b"NAME"+struct.pack("<H",len(name)+1)+name.encode()+b"\0");o=b.index(b"OFFT",i);m=b.index(b"MDSZ",o)
  start=struct.unpack_from("<Q",b,72)[0]+struct.unpack_from("<QQQ",b,o+6)[2]
  count=struct.unpack_from("<Q",b,m+6)[0]
  air=b[start:start+count];p=Path(tmp)/f"{name}.air";p.write_bytes(air)
  ir=subprocess.check_output(["xcrun","air-opt","-S",str(p),"-o","-"],text=True)
  if name.startswith("fixed_frag"):
   a=re.search(r"^define .*9sdf_union.*\{",ir,re.M);assert a
   body=ir[a.start():ir.index("\n}",a.start())+2]
   assert "@air.dot.v2f" in body and "@air.mix.v2f" in body and "fdiv fast" in body
   assert "fsub fast" in body and "saturate" in body and "fpext" in body if "lph" in name else "fsub fast" in body and "saturate" in body
  else:
   a=re.search(r"^define .*@"+name+r"\(",ir,re.M);assert a
   body=ir[a.start():ir.index("\n}",a.start())+2]
   assert "sample_texture_2d" in body
   if name.startswith("glass_background"):
    assert "i32 1, i32 2" in body and "sqrt" not in body and "rsqrt" not in body
  mods[name]={"airSHA256":sha(air),"bytes":len(air),"helperSHA256":sha(body.encode())}
print(json.dumps({"build":"25F80","librarySHA256":sha(raw),"modules":mods,"scope":"Three specialized GPU fixed-fragment variants confirm angular smoothing and linear normal interpolation; textured glass backdrop forwards raw normal lanes and distance to optical base without normalization. Not a live GPU execution or proof of complete renderer dispatch."},indent=2))
