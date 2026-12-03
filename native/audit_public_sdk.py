"""Inventory public macOS 26.5 SDK candidates and compile/run owned public probes.

The receipt pins the exact SDK surfaces reviewed, not private implementation
declarations. The declaration mapping is maintained in inventory.json.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import os

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "evidence/qualification/public-sdk-audit"
def sha(b):
    return hashlib.sha256(b).hexdigest()

def inventory():
    sdk = Path(subprocess.check_output(["xcrun","--sdk","macosx","--show-sdk-path"],text=True).strip())
    version = subprocess.check_output(["xcrun","--sdk","macosx","--show-sdk-version"],text=True).strip()
    assert version == "26.5", version
    frameworks = sdk / "System/Library/Frameworks"
    files = []
    for name in ("SwiftUI","SwiftUICore","AppKit"):
        paths = list((frameworks/(name+".framework")/"Versions").glob("*/Modules/"+name+".swiftmodule/arm64e-apple-macos.swiftinterface"))
        paths = sorted(p for p in paths if "Current" not in p.parts)
        assert len(paths)==1,(name,paths)
        files += paths
    # All public AppKit Objective-C headers, including the general types.
    headers = sorted((frameworks/"AppKit.framework/Headers").glob("*.h"))
    assert headers
    files += headers
    pattern = re.compile(r"glass|sharedBackgroundVisibility|ToolbarSpacer|SpacerSizing|backgroundTintColor|NSToolbarItemStyle",re.I)
    candidates=[]
    hashes=[]
    for path in files:
        raw=path.read_bytes()
        label=str(path.relative_to(sdk))
        hashes.append({"path":label,"sha256":sha(raw)})
        for line_no,line in enumerate(raw.decode("utf-8",errors="replace").splitlines(),1):
            if pattern.search(line) and not re.search(r"hourglass|magnifyingglass",line,re.I):
                candidates.append({"path":label,"line":line_no,"sha256":sha(line.encode()),"text":line.strip()})
    return {"sdkVersion":version,"files":hashes,"candidateCount":len(candidates),"candidates":candidates}

def run():
    parser=argparse.ArgumentParser()
    parser.add_argument("--record",action="store_true",help="write initial target receipt")
    args=parser.parse_args()
    assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
    assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
    scan=inventory()
    with tempfile.TemporaryDirectory(prefix="lp26-public-sdk-") as tmp:
        d=Path(tmp)
        for name in ("cache","clang","home","tmp"):(d/name).mkdir()
        env=dict(os.environ,HOME=str(d/"home"),TMPDIR=str(d/"tmp"),XDG_CACHE_HOME=str(d/"cache"),SWIFT_MODULE_CACHE_PATH=str(d/"cache"),CLANG_MODULE_CACHE_PATH=str(d/"clang"))
        exe=d/"probe"
        source=ROOT/"native/SDKPublicAuditProbe.swift"
        subprocess.run(["xcrun","swiftc","-module-cache-path",str(d/"cache"),"-Xcc","-fmodules-cache-path="+str(d/"clang"),str(source),"-o",str(exe)],env=env,check=True,timeout=90)
        rows=subprocess.check_output([str(exe)],env=env,text=True,timeout=30).splitlines()
    expected=["VIEW 0 8.0 true true","CONTAINER 0.0 true","SET 1 7.25 true true true 12.5","TOOLBAR 0 true false","TOOLBAR_SET 1 true true","BEZEL 16","INTERACTIVE_SELECTOR false"]
    assert rows==expected,(rows,expected)
    receipt={"target":"25F80 Apple M2","probeSHA256":sha(source.read_bytes()),"scope":"Public declaration review and compile/value controls only; not native visual equivalence.",**scan,"rows":rows}
    path=OUT/"sdk-receipt.json"
    if args.record:
        path.write_text(json.dumps(receipt,indent=2)+"\n")
    else:
        assert json.loads(path.read_text())==receipt,"SDK declaration or native value drift requires review"
    print(json.dumps({"sdkVersion":scan["sdkVersion"],"scannedFiles":len(scan["files"]),"candidateLines":scan["candidateCount"],"nativeValueRows":len(rows),"compiled":"passed"}))

if __name__=="__main__":
    run()
