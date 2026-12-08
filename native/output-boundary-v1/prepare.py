"""Generate the owned optical/output probe from the retained spatial probe.
The only modification to the original optical stages is a successor draw
that binds the same still-live attachment, not its CPU readback."""
import json, sys, hashlib
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'native/spatial-frame-v1'))
from spatial_replay import generate, predict, raw
def main():
    out=Path(sys.argv[1])
    out.mkdir(parents=True,exist_ok=True)
    s=(ROOT/'native/spatial-frame-v1/Probe.swift').read_text()
    a='let w=64,h=4'
    b='  try b.write(to:dir.appendingPathComponent("stage-\\(i).bin"))'
    assert s.count(a)==1 and s.count(b)==1
    s=s.replace(a,'let boundary = try OutputBoundary(d, queue)\n'+a)
    s=s.replace(b,b+'\n  if i == c.stages.count - 1 { try boundary.capture(target, dir) }')
    (out/'main.swift').write_text(s)
    cs,ms,src=generate()
    assert cs==json.loads((ROOT/'evidence/qualification/native-spatial-frame-v1/cases.json').read_text())
    for m in ms:
        p=out/'mips'/m['name'];p.mkdir(parents=True,exist_ok=True)
        for i,v in enumerate(predict(m,src[m['source']])):
            (p/f'level-{i}.bin').write_bytes(raw(v))
    print('generated',len(cs),'original optical scenes',hashlib.sha256(s.encode()).hexdigest())
if __name__=='__main__':main()
