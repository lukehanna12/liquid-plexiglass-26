"""Replay selected native interpolation and prior same-process encoder evidence."""
import hashlib
import json
import math
import os
from pathlib import Path
import re
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
E = ROOT / "evidence/qualification/public-radius"
w = json.loads((E / "public_native_radius_interpolation_20_case.json").read_text())
s = json.loads((E / "public_native_cache_mipmap_20_case.json").read_text())
e = json.loads((E / "public_native_full_p_scale_encoder_20_case.json").read_text())
assert w["target"]["build"] == s["target"]["build"] == e["target"]["build"] == "25F80"
assert e["status"] == s["proof_status"] == "LG-P-SCALARS-OPEN"
raw = bytes.fromhex(w["helper_body"]["hex"])
assert len(raw) == 316 and hashlib.sha256(raw).hexdigest() == "c8016fc6509d61e13bcdd3fba0a4ba37fadc8bfceaf3671d08999694d73a6f77"
start = int(w["helper_body"]["start_unslid"], 16)
for address, word in w["exact_native_words"].items():
    off = int(address,16) - start
    if 0 <= off < len(raw):
        assert raw[off:off+4].hex() == word
def f64(word):
    return struct.unpack("<d",bytes.fromhex(word))[0]
def dword(v):
    return struct.pack("<d",v).hex()
def fword(v):
    return struct.pack("<f",v).hex()
def f32(v):
    return struct.unpack("<f",struct.pack("<f",v))[0]
assert len(w["style_cases"]) == len(s["rows"]) == len(e["rows"]) == 20
rep = w["independent_process_repetition"]
first = [r["native_radius_f64_le"] for r in w["style_cases"]]
assert rep["process_runs"] == 2 and rep["cases_per_run"] == 20
assert first == rep["second_run_native_radius_f64_le"] and rep["all_exact_words_equal"]
assert hashlib.sha256("".join(first).encode()).hexdigest() == "f0dca03b8d14e829761e8fa41fa94ca442216cca3172420b13c4ffc623533ddd"
assert e["errors"] == e["unmatched_buffer_copies"] == []
assert s["errors"] == []
events, copies, hashes, surfaces, caches, threads, lines = set(), set(), set(), set(), set(), set(), []
for i,(a,b,c) in enumerate(zip(w["style_cases"],s["rows"],e["rows"])):
    assert a["case_index"] == b["case"] == c["case_index"] == i
    style = "regular" if i%2 == 0 else "clear"
    assert a["style"] == b["style"] == c["public_style"] == style
    assert a["mode_flags"] == {"0x20":"00","0x30":"01","0x40":"01"}
    x,lo,hi,ylo,yhi = (f64(a[k]) for k in ("input_dimension_f64_le","dimension_low_f64_le","dimension_high_f64_le","output_low_f64_le","output_high_f64_le"))
    assert x == a["min_dimension"] == b["minimum_geometry_dimension"] == c["public_min_dimension"]
    assert (lo,hi,ylo,yhi) == ((48.,160.,2.,4.) if style=="regular" else (48.,120.,5.,10.))
    t = hi-lo
    divisor = math.sqrt(t*t)
    u = 0.
    if divisor > 2**-26:
        delta = x-lo
        u = math.sqrt(delta*delta)
        if x < lo:
            u = -u
        u /= divisor
    radius = ylo + (yhi-ylo)*min(1.,max(0.,u))
    assert dword(radius) == a["native_radius_f64_le"] == c["selected_radius_f64_le"]
    assert dword(radius+radius) == a["native_doubled_sdf_f64_le"] == c["sdfstyle_double_f64_le"]
    assert a["native_caller_return"] == c["selected_radius_return_unslid"]
    scale = .25 if style=="regular" else .5
    flags = 2 if style=="regular" else 130
    assert b["capture_control_u32"] == c["renderer_reciprocal_control_u32"] == 0
    for key in ("render_layer_scale_f32_le","capture_scale_after_override_f32_le","cache_source_after_copy_f32_le","cache_scale_after_copy_f32_le","mipmap_scale_before_f32_le"):
        assert c[key] == fword(scale)
    assert c["cache_scale_before_copy_f32_le"] == "00000000"
    assert c["mipmap_surface_flags_u16"] == b["surface_flag_u16"] == flags
    assert b["same_thread"] and b["cache_pointer"] == b["consumer_cache_pointer"] and b["surface_pointer"] == b["consumer_surface_pointer"]
    selected = scale*(.5 if flags & 128 else 1.)
    assert fword(selected) == c["mipmap_scale_after_f32_le"] == c["consumed_cache_scale_f32_le"] == b["consumer_selected_f32_le"]
    assert c["selected_cpu_input_radius_f32_le"] == fword(radius)
    assert c["selected_cpu_factor_f32_le"] == fword(f32(selected)*f32(1.6))
    product = fword(f32(radius)*f32(f32(selected)*f32(1.6)))
    assert c["product_f32_le"] == product
    positions = c["ordered_primary_event_seq"]
    assert len(positions) == 11 and positions == sorted(set(positions))
    assert not events.intersection(positions)
    events.update(positions)
    surfaces.add(c["surface_pointer"]); caches.add(c["cache_pointer"]); threads.add(c["thread_id"])
    assert len(c["copies_and_bindings"]) == 3
    for j in c["copies_and_bindings"]:
        assert positions[-1] < j["copy_seq"] < j["binding_seq"]
        assert j["copy_seq"] == j["matched_copy_seq"]
        assert j["copy_sha256_264"] == j["bound_sha256_264"]
        assert re.fullmatch("[0-9a-f]{64}",j["copy_sha256_264"])
        assert j["copy_sha256_264"] not in hashes
        hashes.add(j["copy_sha256_264"])
        assert j["copy_blur_f32_le"] == j["bound_blur_f32_le"] == product
        assert j["copy_seq"] not in copies and j["binding_seq"] not in copies
        copies.update([j["copy_seq"],j["binding_seq"]])
    lines.append(f"{style} {x!r} {scale} {flags} {dword(radius)} {product}")
assert len(events)==220 and len(copies)==120 and len(hashes)==60
assert len(surfaces)==20 and len(caches)==len(threads)==1
with tempfile.TemporaryDirectory(prefix="lp26-radius-interpolation-") as tmp:
    file = Path(tmp)/"cases.txt"
    file.write_text("\n".join(lines)+"\n")
    env = dict(os.environ,LP_NATIVE_RADIUS_CASES=str(file))
    subprocess.run(["node","--test","tests/native-sdf-pass.test.mjs"],cwd=ROOT,env=env,check=True,timeout=60)
    subprocess.run(["cargo","test","--test","native_sdf_pass"],cwd=ROOT,env=env,check=True,timeout=180)
print(json.dumps({"selected_radius_cases":20,"independent_radius_runs":2,"native_primary_events":220,"encoder_hash_joins":60,"scope":"Selected branch and finite source/cache/encoder chain; global scalar proof remains open."}))
