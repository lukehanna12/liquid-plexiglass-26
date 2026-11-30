"""Fresh, bounded SwiftUI public API controls. No private view state or screenshots."""
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]

def run():
    if subprocess.check_output(["sw_vers", "-buildVersion"], text=True).strip() != "25F80":
        raise RuntimeError("Exact target build required")
    with tempfile.TemporaryDirectory(prefix="lp26-public-surface-") as folder:
        root = Path(folder)
        for name in ("cache", "clang", "home", "tmp"):
            (root / name).mkdir()
        env = dict(os.environ, HOME=str(root / "home"), TMPDIR=str(root / "tmp"),
                   XDG_CACHE_HOME=str(root / "cache"), SWIFT_MODULE_CACHE_PATH=str(root / "cache"),
                   CLANG_MODULE_CACHE_PATH=str(root / "clang"))
        exe = root / "probe"
        subprocess.run(["xcrun", "swiftc", "-module-cache-path", str(root / "cache"),
                        "-Xcc", "-fmodules-cache-path=" + str(root / "clang"),
                        str(ROOT / "native/PublicSurfaceProbe.swift"), "-o", str(exe)],
                       env=env, check=True, timeout=90)
        output = subprocess.check_output([str(exe)], env=env, text=True, timeout=30)
    rows = output.splitlines()
    expected = [
        "DEFAULT 20.0 20.0 18 18 true", "DEFAULT 120.0 40.0 18 18 true",
        "DEFAULT 40.0 120.0 18 18 true", "DEFAULT 243.5 38.5 18 18 true",
        "DEFAULT 18.5 95.5 18 18 true",
        "EQUALITY true true true false false false false",
        "TINT true true true false true", "INTERACTIVE true false true true true",
        "ZERO false false false false true true false",
        "CIRCLE 120.0 40.0 47.0 13.0 40.0 40.0",
        "CIRCLE 40.0 120.0 7.0 53.0 40.0 40.0",
        "CIRCLE 60.0 60.0 7.0 13.0 60.0 60.0",
        "SHAPE_ROLE fill fixed",
        "SHAPE_FIT 10.0 10.0", "SHAPE_FIT 100.0 10.0",
        "SHAPE_FIT 10.0 60.0", "SHAPE_FIT 100.0 60.0",
    ]
    if rows != expected:
        raise AssertionError({"expected": expected, "observed": rows})
    print(json.dumps({"defaultShapeCases": 5, "equalityControls": 24, "layoutControls": 8, "target": "25F80 / M2",
                      "rows": rows, "scope": "finite public path element equality and Glass value semantics, not rendered native optics"}))

if __name__ == "__main__":
    run()
