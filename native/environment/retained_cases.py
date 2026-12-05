"""Reconstruct the target powf arguments from the existing RGB receipt."""
import gzip,json
from pathlib import Path
from color_cases import f,fw,fv
ROOT=Path(__file__).resolve().parents[2]
P=ROOT/"evidence/qualification/native-color-resolution"
def cases():
 for name in ("discovery","heldOut","chain"):
  for r in map(json.loads,gzip.decompress((P/(name+".jsonl.gz")).read_bytes()).splitlines()):
   if r["space"]!="srgb":continue
   for a,b in zip(r["input"][:3],r["r"][:3]):
    x=fv(int(a,16))
    if abs(x)>fv(0x3d25aee6):
     yield f(f(abs(x)*fv(0x3f72a76f))+fv(0x3d55891a)),int(a,16),int(b,16)
if __name__=="__main__":
 for x,a,b in cases():print(f"{fw(x):08x} 4019999a")
