"""Validate resolved descriptor dispatch against retained instructions and independent C."""
import hashlib
import json
import lzma
import sys
import os
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
body = (ROOT / "evidence/qualification/native-sdf-joins/emit_sdf_bounds_internal.bin").read_bytes()
assert hashlib.sha256(body).hexdigest() == "69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42"
words = {
    100: 0xa941a029, 124: 0xb7480068, 128: 0xb64000c8,
    136: 0x6d470ec2, 140: 0x6d0c0fe2,
    764: 0xf9400ecc, 768: 0xb9402d88, 772: 0x12000508,
    884: 0x394096cb, 888: 0x3708074b,
    1000: 0x394096cc, 1004: 0x370803ac,
    1444: 0x1e2c69a5, 1448: 0x1e2b68a5, 1452: 0x1e2020a8, 1456: 0x1a9fd7e9,
    1592: 0x1e222000, 1604: 0x1e652080, 1608: 0x54000eca,
    1652: 0x340017c9, 1944: 0x528000c2,
    2080: 0xb4001235, 2084: 0x34001309, 2328: 0x52800082,
    2540: 0x52800082, 2656: 0x14000026, 2684: 0x35000573,
    2748: 0x52800042,
}
for offset, value in words.items():
    assert struct.unpack_from("<I", body, offset)[0] == value, hex(offset)
with tempfile.TemporaryDirectory(prefix="lp26-sdf-descriptor-") as tmp:
    d = Path(tmp)
    exe, cases, private = d / "witness", d / "cases.txt", d / "private.txt"
    subprocess.run(["cc", "-std=c11", "-O2", "-ffp-contract=off", "-fno-fast-math",
                    str(ROOT / "native/SdfDescriptorArithmeticProbe.c"), "-lm", "-o", str(exe)],
                   check=True, timeout=60)
    with cases.open("wb") as out:
        subprocess.run([str(exe)], stdout=out, check=True, timeout=60)
    assert len(cases.read_text().splitlines()) == 60000
    evidence = ROOT / "evidence/qualification/native-sdf-joins"
    sys.path.insert(0, str(evidence))
    from sdf_live_bridge import verify_witness
    witness = json.loads(lzma.decompress((evidence / "live_mode_joins.json.xz").read_bytes()))
    verify_witness(witness, body)
    rows = []
    for row in witness["rows"]:
        if row["parameter_case"] == 0:
            continue
        src = row["entry"]["indirect_lane_diagnostic"]["source_f64_hex"]
        radii = [struct.unpack("<d", bytes.fromhex(v))[0] for v in src]
        prefix = row["upload"]["source48_hex"]
        hw, hh = struct.unpack_from("<2f", bytes.fromhex(prefix))
        rows.append(" ".join(map(str, [2 * hw, 2 * hh, *radii, prefix])))
    assert len(rows) == 6
    private.write_text("\n".join(rows) + "\n")
    env = dict(os.environ, LP_SDF_DESCRIPTOR_CASES=str(cases), LP_SDF_PRIVATE_CASES=str(private))
    subprocess.run(["node", "--test", "tests/native-sdf-descriptor.test.mjs"], cwd=ROOT, env=env, check=True, timeout=60)
    subprocess.run(["cargo", "test", "--test", "native_sdf_descriptor"], cwd=ROOT, env=env, check=True, timeout=180)
    print(json.dumps({"cases":60000,"private_lane_joins":6,"instruction_words":len(words),"sha256":hashlib.sha256(cases.read_bytes()).hexdigest(),"scope":"Resolved descriptor arithmetic and topology only."}))
