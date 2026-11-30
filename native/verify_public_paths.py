"""Reproduce exact independent public path witness; not native glass shader evidence."""
import json, os, subprocess, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
if subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip() != "25F80":
    raise RuntimeError("Exact target build required")
if subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip() != "Apple M2":
    raise RuntimeError("Exact target chip required")
with tempfile.TemporaryDirectory(prefix="lp26-path-") as tmp:
    root=Path(tmp)
    for name in ("home","tmp","cache","clang"):
        (root/name).mkdir()
    env=dict(os.environ,HOME=str(root/"home"),TMPDIR=str(root/"tmp"),XDG_CACHE_HOME=str(root/"cache"),SWIFT_MODULE_CACHE_PATH=str(root/"cache"),CLANG_MODULE_CACHE_PATH=str(root/"clang"))
    exe=root/"probe"
    subprocess.run(["xcrun","swiftc","-module-cache-path",str(root/"cache"),"-Xcc","-fmodules-cache-path="+str(root/"clang"),str(ROOT/"native/PublicGeometryPathProbe.swift"),"-o",str(exe)],env=env,check=True,timeout=90)
    actual=json.loads(subprocess.check_output([str(exe)],env=env,text=True,timeout=30))
expected=json.loads((ROOT/"benchmarks/native-public-paths.json").read_text())["rows"]
if actual != expected:
    raise AssertionError({"expected":expected,"actual":actual})
print(json.dumps({"verified":len(actual),"scope":"exact native public path controls, not native optical distance"}))
