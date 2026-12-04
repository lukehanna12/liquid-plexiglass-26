"""Pinned instruction identity and independent arithmetic parity; not live execution."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BODY = ROOT / "evidence/qualification/native-sdf-joins/emit_sdf_bounds_internal.bin"
SHA = "69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42"
BLOCKS = {
    0xa4: "0415406d8440621ea540621e061d426dc640621ee740621ed008251ef0c0241fb108251ef144071f9208241ed248061f31c2211e52c2211e316a321e12102e1e511a311e300a301e240a241ee46f00bd280a271eaf88311ec488311ee45300bd08000014",
    0x108: "04e4006fe45300bd04102e1ee46f00bd0fe4006f08102e1e10102e1e",
    0x124: "071ca04e6706186e84c1221e65c1221e4628641e6228651e4604186e0020731e02cc731e0802f0920301679e4020631e650500540020731e024c731e4820601e6d0200542240211e4218301e42c0221ee333c03d4404084e63d4644ee333803d4328621e0338631e0410701e424c441fe30b0d6d6820601e690000544820601e68000054e80303911f7d01a90020731e024c731e4820601e2d020054a241211e4218301e42c0221e4304084ec6d4634e4328621e0038631e0310701e434c431f0278631e6004186e03e4006f62e4626e4258206e4204084e471c204ee01746ade01705ada2d8e06ee3d8e06e6438c24e6278c24e821ca24e42a8e04e4228a10e493c0c0e4800261ef08701ada9000036c01ca64ee11ca74e0801003608000014e800003701d4654ec2d4674e00c4e64e21c4624e21d4e04ee00705ad",
    0x270: "e00640f9e02fc03d01d8e04e2204184e411ca14e2800669ec802f8b701e4604e2258206e4204184e411ce14e2800669e0802f8b7e85f68b2e837f8f2010d084ee22bc03d41c4614e40d4604e0838e8d2020d084e00c4e24e21b8614e00a8e14e0084e16e2018804ea003953c02000014bf7f35a9",
    0x31c: "f19f41ad21c2221ee037c03d0090c14f0368610ee267010fe404040e60dc222e8ef8a02e4ecc230e",
    0x344: "8b4540f92a0900f0290900b02b0100b4640141bd8020241e46010054422d41bd8020221ee503005422a941fd1e000014cb9640394b07083722a941fd4c0000148d00261e22a941fd0efcaf52bf010e6ba10200548599456da020661ea54c661e06106c1ea508661ea540621e462d41bda020261e840100548d00261ebf010e6b04e4006fe10000548291456d4020641e424c641e04106c1e4208641e4440621e82c0221ecc964039ac030837",
    0x3f0: "0b0600b46a2540f9ca0500b44ba10091420d40fd6285404d0b00a8d22b5ccff28bf0e7f2640d084e85e4626e821ca56e4268610e441d40fd25a941fd8020651ea49c641e8440621e462540fdc020651ea59c661ea540621e46040c5e4020261ec004241e8004251ea002005434000014",
    0x460: "49e19a526984a772220d040ec44a40fd45e4a42e821ce52e452d41bdc41a532d8020251ea44c241ec020251ea54c261e46040c5e4020261ea1040054c020241e610400548020251e2104005442c0221e",
    0x5c4: "48450039880a40f90ec900fd069901bde52f40bd059d01bd0d1da84e08a101bdec1daf4e0fa501bdef5340bd0fa901bde86f40bd08ad01bd15d900fd09b901bd0abd01bd",
    0x60c: "8e5a00fde52f40bd8616172d0d1da84e883e182dec1daf4eef5340bde86f40bd8f22192d956a00fd892a1b2d",
}
body = BODY.read_bytes()
assert len(body) == 2932 and hashlib.sha256(body).hexdigest() == SHA
for offset, expected in BLOCKS.items():
    data = bytes.fromhex(expected)
    assert body[offset:offset+len(data)] == data
with tempfile.TemporaryDirectory(prefix="lp26-sdf-arithmetic-") as temp:
    d = Path(temp)
    exe, cases = d / "witness", d / "cases.txt"
    subprocess.run(["cc", "-std=c11", "-O2", "-ffp-contract=off", "-fno-fast-math",
                    str(ROOT / "native/SdfTransformArithmeticProbe.c"), "-lm", "-o", str(exe)], check=True, timeout=60)
    with cases.open("wb") as out:
        subprocess.run([str(exe)], stdout=out, check=True, timeout=60)
    assert len(cases.read_text().splitlines()) == 30000
    env = dict(os.environ, LP_SDF_TRANSFORM_CASES=str(cases))
    subprocess.run(["node", "--test", "tests/native-sdf-transform.test.mjs"], cwd=ROOT, env=env, check=True, timeout=60)
    subprocess.run(["cargo", "test", "--test", "native_sdf_transform"], cwd=ROOT, env=env, check=True, timeout=180)
    print(json.dumps({"body_sha256": SHA, "instruction_blocks": len(BLOCKS), "cases": 30000,
                      "words_per_backend": 240000, "witness_sha256": hashlib.sha256(cases.read_bytes()).hexdigest(),
                      "scope": "Independent IEEE arithmetic parity; no live nonidentity native execution claim."}))
