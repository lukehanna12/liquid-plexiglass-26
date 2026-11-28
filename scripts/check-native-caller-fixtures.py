import base64
import gzip
import hashlib
import json
import lzma
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1] / "evidence"
ORACLE = ROOT / "oracle"
load = lambda p: json.loads(p.read_text())
f32 = lambda x: struct.unpack("<f", bytes.fromhex(x))[0]
f64 = lambda x: struct.unpack("<d", bytes.fromhex(x))[0]
d = json.loads(lzma.decompress((ORACLE/"model/primary_evidence/scalars/live_swiftui_tint_scheme_native.json.xz").read_bytes()))
rows = []
for r in d["cases"]:
    f = r["filters"]
    t = r["tint_code"]
    rows.append(dict(style=r["style"],scheme=r["scheme"],interactive=r["interactive"],tintCode=t,
                     opacity=d["public_setup"]["tint_cases"][t]["opacity"],layerCount=len(r["layers"]),
                     filterCount=len(f),baseScale=struct.unpack(">d",bytes.fromhex(r["scale_bits_f64_be"]))[0],
                     tintMatrix=f[1]["inputs"]["inputColorMatrix"].split("hex=")[1] if t else None,
                     vibrancy=f[-1]["inputs"]["inputColorMatrix"].split("hex=")[1]))
assert rows == load(ROOT/"tint-graph-fixtures.json")
d = load(ORACLE/"model/derived_evidence/public_blur_caller_inputs_80_case.json")
older = load(ORACLE/"model/derived_evidence/public_native_mipmap_transition_matrix.json")
m = {x["id"]:x["cases"] for x in older["matrices"]}
rows = []
for g in d["groups"]:
    for i,run in enumerate(g["runs"]):
        raw = gzip.decompress(base64.b64decode(run["raw_trace_gzip_b64"],validate=True))
        assert hashlib.sha256(raw).hexdigest() == run["raw_trace_sha256"]
        events = json.loads(raw)["events"]
        for case in range(g["case_count"]):
            a = {e["stage"]:e for e in events if e["case"]==case}
            c,h,l,v = (a[k] for k in ("caller_entry","helper_entry","helper_level","mipmap_consumer"))
            old = m[g["id"]][case]
            transform = f64(a["before_scale_product"]["singular_max_d64_le"])
            assert transform == f64(old["native_transform_f64_le"])
            rows.append(dict(group=g["id"],run=i,case=case,radius=f32(c["group_radius_s0_f32_le"]),
                             otherRadius=f32(c["group_other_s1_f32_le"]),captureScale=f32(c["cache_in_f32_le"]),
                             helperWidth=h["input_w1"],helperHeight=h["input_w2"],
                             radiusOperand=f32(h["helper_s0_f32_le"]),otherOperand=f32(h["helper_s1_f32_le"]),
                             available=l["available_levels"],level=l["selected_level_u32"],
                             surfaceFlags=int.from_bytes(bytes.fromhex(v["surface_flags_u16_le"]),"little"),
                             transformScale=transform,blurWord=f32(old["cpu_blur_output_f32_le"]),
                             selectedSurfaceScale=f32(old["cache_scale_after_mipmap_f32_le"]),
                             style=old["public_style"],width=old["public_width"],height=old["public_height"]))
assert rows == load(ROOT/"blur-caller-fixtures.json")
print("Verified 104 static tint and 160 caller fixtures against original pinned traces.")
