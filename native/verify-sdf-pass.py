"""Pinned native call sites and prior causal joins; not new live execution."""
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
evidence = ROOT / "evidence/qualification"
body = (evidence / "native-sdf-joins/emit_sdf_bounds_internal.bin").read_bytes()
assert hashlib.sha256(body).hexdigest() == "69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42"
words = {1984:0x52800203,1988:0x52800484,1992:0x97f8cca7,
         2000:0x1e214120,2012:0x2d172280,2028:0x52800803,
         2032:0x52800484,2036:0x97f8cc9c,2040:0x1e321000,
         2048:0x1e202920,2052:0x2d172280,2068:0x52800283,
         2072:0x52800484,2076:0x140000c1,2364:0x52800083,
         2368:0x52800204,2372:0x97f8cc48,2376:0x1e214102,
         2388:0x2d170282,2404:0x52800403,2408:0x1400006d,
         2572:0x52800203,2576:0x52800204,2580:0x97f8cc14,
         2680:0x97f810f8,2780:0x52800083,2784:0x52800084,
         2788:0x1400000f,2844:0x52800204,2848:0x97f8cbd1}
for offset, word in words.items():
    assert struct.unpack_from("<I", body, offset)[0] == word, hex(offset)
compressed = (evidence / "native-sdf-joins/mode4_exact_joins.json.xz").read_bytes()
assert hashlib.sha256(compressed).hexdigest() == "8c83d562f0c81ddee13cb2f6dce0811267fc7a5e1fbf46e7aa9b3c1d23bb8fe9"
native = json.loads(lzma.decompress(compressed))
assert native["schema"] == "liquid-plexiglass-sdf-exact-joins-v1"
counts, cases, lines = Counter(), set(), []
for r in native["rows"]:
    assert r["causal_order"] and r["same_case"] and r["exact_equality"]
    assert r["cpu_event_seq"] < r["gpu_event_seq"]
    assert r["binding_index"] == 1 and r["binding_captured_length"] >= 48
    assert r["fragment_function"].startswith("glass_background_sdf")
    a = bytes.fromhex(r["cpu_sdf48_hex"])
    assert a == bytes.fromhex(r["gpu_sdf48_hex"])
    assert len(a) == 48 and hashlib.sha256(a).hexdigest() == r["sdf48_sha256"]
    values = struct.unpack("<12f", a)
    assert values[2] == r["mode"] == 4
    offsets = [int(re.search(r"\+ (\d+)$", s).group(1))
               for s in r["cpu_stack"] if "emit_sdf_bounds_internal" in s]
    gpu_offsets = [int(re.search(r"\+ (\d+)$", s).group(1))
                   for s in r["gpu_stack"] if "emit_sdf_bounds_internal" in s]
    assert offsets == gpu_offsets and len(offsets) == 1
    counts[offsets[0]] += 1
    cases.add(r["case_id"])
    lines.append(f"{offsets[0]} {a.hex()}")
assert len(cases) == 48 and counts == {1996:90,2376:8,2584:2}
radius = evidence / "public-radius"
source = json.loads((radius / "live_swiftui_public_radius_source.json").read_text())
aggregate = json.loads((radius / "public_sdf_native_aggregate_four_case.json").read_text())
assert source["target"]["build"] == aggregate["target"]["build"] == "25F80"
subprocess.run([sys.executable, str(ROOT / "native/verify-public-radius-cfg.py")], check=True, timeout=30)
public = []
for r in source["finite_cases"]:
    a = struct.unpack("<d", bytes.fromhex(r["sdfstyle_double_field_0x98_hex"]))[0]
    assert struct.pack("<d", a * 0.5).hex() == r["post_half_float64_hex"]
    public.append(f'{r["style"]} {r["min_dimension"]} {r["post_half_float64_hex"]}')
assert len(public) == 8
for r in aggregate["cases"]:
    assert r["same_thread_all_six_stages"] and len(r["event_sequence"]) == 6
    assert r["event_sequence"] == sorted(set(r["event_sequence"]))
    assert r["aggregate_after_128_hex"] == r["boxed_source_128_hex"] == r["provider_copy_source_128_hex"] == r["vector_source_128_hex"]
    assert r["aggregate_after_128_hex"][:16] == r["source_double_f64_le"]
    a = struct.unpack("<d", bytes.fromhex(r["source_double_f64_le"]))[0]
    public.append(f'{r["style"]} {min(r["width"], r["height"])} {struct.pack("<d", a * .5).hex()}')
assert len(public) == 12
with tempfile.TemporaryDirectory(prefix="lp26-sdf-pass-") as tmp:
    a, b = Path(tmp) / "joins.txt", Path(tmp) / "public.txt"
    a.write_text("\n".join(lines) + "\n")
    b.write_text("\n".join(public) + "\n")
    env = dict(os.environ, LP_SDF_PASS_CASES=str(a), LP_SDF_PUBLIC_RADIUS_CASES=str(b))
    subprocess.run(["node","--test","tests/native-sdf-pass.test.mjs"], cwd=ROOT, env=env, check=True, timeout=60)
    subprocess.run(["cargo","test","--test","native_sdf_pass"], cwd=ROOT, env=env, check=True, timeout=180)
print(json.dumps({"retained_native_joins":sum(counts.values()),"cases":len(cases),"observed_return_sites":counts,"pinned_instruction_words":len(words),"public_radius_transfers":len(public),"scope":"Prior native joins, local normal-return CFG, portable explicit analytic pass transport; upstream and GPU proof open."}))
