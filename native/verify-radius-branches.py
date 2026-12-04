"""Check retained branch destinations and independent finite arithmetic."""
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
p = ROOT / "evidence/qualification/public-radius/public_native_radius_interpolation_20_case.json"
raw = bytes.fromhex(json.loads(p.read_text())["helper_body"]["hex"])
assert len(raw) == 316 and hashlib.sha256(raw).hexdigest() == "c8016fc6509d61e13bcdd3fba0a4ba37fadc8bfceaf3671d08999694d73a6f77"
def target(off, bits):
    w = struct.unpack_from("<I",raw,off)[0]
    imm = (w >> 5) & ((1 << bits)-1)
    if imm & (1 << (bits-1)):
        imm -= 1 << bits
    return off + 4*imm
for off, bits, dest in [(0x70,19,0x188),(0x90,19,0x13c),(0xb4,14,0x148),(0xc0,19,0x18c)]:
    assert target(off,bits) == dest and dest >= len(raw)
for off, bits, dest in [(0x20,19,0x40),(0x48,19,0x100),(0x54,19,0x100),(0x60,19,0x100)]:
    assert target(off,bits) == dest
with tempfile.TemporaryDirectory(prefix="lp26-radius-branches-") as tmp:
    d = Path(tmp)
    exe, cases = d/"witness",d/"cases.txt"
    subprocess.run(["cc","-std=c11","-O2","-ffp-contract=off","-fno-fast-math",str(ROOT/"native/RadiusInterpolatorArithmeticProbe.c"),"-lm","-o",str(exe)],check=True,timeout=60)
    with cases.open("wb") as out:
        subprocess.run([str(exe)],stdout=out,check=True,timeout=60)
    assert len(cases.read_text().splitlines()) == 40000
    env = dict(os.environ,LP_RADIUS_BRANCH_CASES=str(cases))
    subprocess.run(["node","--test","tests/native-radius-branches.test.mjs"],cwd=ROOT,env=env,check=True,timeout=60)
    subprocess.run(["cargo","test","--test","native_radius_branches"],cwd=ROOT,env=env,check=True,timeout=180)
    print(json.dumps({"cases":40000,"backend_word_comparisons":80000,"unretained_exits":4,"witness_sha256":hashlib.sha256(cases.read_bytes()).hexdigest(),"scope":"Independent finite arithmetic; no new native runtime reachability."}))
