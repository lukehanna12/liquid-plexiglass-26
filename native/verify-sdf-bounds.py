"""Independent rectangle arithmetic verification; no native execution claim."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix="lp26-sdf-bounds-") as tmp:
    d = Path(tmp)
    exe, cases = d / "witness", d / "cases.txt"
    subprocess.run(["cc", "-std=c11", "-O2", "-ffp-contract=off", "-fno-fast-math",
                    str(ROOT / "native/SdfBoundsArithmeticProbe.c"), "-lm", "-o", str(exe)],
                   check=True, timeout=60)
    with cases.open("wb") as out:
        subprocess.run([str(exe)], stdout=out, check=True, timeout=60)
    assert len(cases.read_text().splitlines()) == 40000
    env = dict(os.environ, LP_SDF_BOUNDS_CASES=str(cases))
    subprocess.run(["node", "--test", "tests/native-sdf-bounds.test.mjs"], cwd=ROOT, env=env, check=True, timeout=60)
    subprocess.run(["cargo", "test", "--test", "native_sdf_bounds"], cwd=ROOT, env=env, check=True, timeout=180)
    print(json.dumps({"cases": 40000, "words_per_backend": 640000,
                      "signed_zero_equivalence": True, "witness_sha256": hashlib.sha256(cases.read_bytes()).hexdigest(),
                      "scope": "Independent finite arithmetic; external clip and live runtime remain open."}))
