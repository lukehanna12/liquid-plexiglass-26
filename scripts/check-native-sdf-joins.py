"""Replay byte-identical, causal native SDF upload/draw witnesses."""
import json
import lzma
import struct
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
evidence = root / "evidence/qualification/native-sdf-joins"
sys.path.insert(0, str(evidence))
from sdf_live_bridge import verify_witness

data = json.loads(lzma.decompress((evidence / "live_mode_joins.json.xz").read_bytes()))
report = verify_witness(data, (evidence / "emit_sdf_bounds_internal.bin").read_bytes())
rows = []
for row in data["rows"]:
    raw = bytes.fromhex(row["upload"]["source48_hex"])
    rows.append({"case": row["parameter_case"], "repeat": row["repeat"],
                 "words": list(struct.unpack("<12f", raw)), "bytes": list(raw)})
if "--prefixes" in sys.argv:
    print(json.dumps(rows))
else:
    subprocess.run(["node", "--input-type=module", "-e", """
import assert from "node:assert/strict";
import {decodeNativeSdfPrefix,nativeSdfField,nativeSdfAirPoint} from "./web/index.mjs";
let input="";for await(const c of process.stdin)input+=c;
const rows=JSON.parse(input),counts={4:0,5:0};let samples=0;
for(const r of rows){
 const p=decodeNativeSdfPrefix(Uint8Array.from(r.bytes)),w=r.words;
 assert.equal(p.mode,w[2]);counts[p.mode]++;
 assert.deepEqual(p.halfExtents,w.slice(0,2));assert.equal(p.normalBlend,w[3]);
 assert.deepEqual(p.normalMatrix,w.slice(4,8));assert.deepEqual(p.lanes,w.slice(8));
 const [x,y]=p.halfExtents;
 for(const position of [[x*.7,y*.3],[x*1.1,y*.2],[-x*.9,-y*.75]]){
  const g=nativeSdfField(p,position);
  assert.ok(Number.isFinite(g.distance)&&g.opticalNormal.every(Number.isFinite));
  const a=nativeSdfAirPoint(p,{position,uv:[.5,.5],fwidth:.5,shadowOffset:[0,-1]});
  assert.ok(a.coverage>=0&&a.coverage<=1);samples++;
 }
}
assert.deepEqual(counts,{4:4,5:4});assert.equal(samples,24);
console.log(JSON.stringify({counts,samples,scope:"captured inputs; continuous analytic replay"}));
"""], input=json.dumps(rows), text=True, cwd=root, check=True)
    print(json.dumps(report))
