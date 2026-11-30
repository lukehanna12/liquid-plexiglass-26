"""Reproduce measured button appearance in independent owned processes."""
import argparse,json,os,subprocess,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument("--style",choices=["regular","clear","prominent"])
p.add_argument("--scheme",choices=["dark","light"])
p.add_argument("--outside",action="store_true")
a=p.parse_args()
if subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()!="25F80":
    raise RuntimeError("Exact target build required")
f=json.loads((ROOT/"evidence/button-appearance.json").read_text())
cases=[(style,scheme,"inside") for style in (a.style or "",) if style for scheme in (a.scheme or "",) if scheme]
if not cases:
    cases=[(s,k,"inside") for s in f["styles"] for k in f["schemes"]]
    cases.append(("regular","dark","outside"))
elif a.outside:
    cases=[(s,k,"outside") for s,k,_ in cases]
count=0
with tempfile.TemporaryDirectory(prefix="lp26-interaction-") as tmp:
    root=Path(tmp)
    for name in ("home","tmp","cache","clang"):
        (root/name).mkdir()
    env=dict(os.environ,HOME=str(root/"home"),TMPDIR=str(root/"tmp"),XDG_CACHE_HOME=str(root/"cache"),SWIFT_MODULE_CACHE_PATH=str(root/"cache"),CLANG_MODULE_CACHE_PATH=str(root/"clang"))
    exe=root/"probe"
    subprocess.run(["xcrun","swiftc","-module-cache-path",str(root/"cache"),"-Xcc","-fmodules-cache-path="+str(root/"clang"),str(ROOT/"native/InteractionProbe.swift"),"-o",str(exe)],env=env,check=True,timeout=90)
    for style,scheme,sequence in cases:
        result=subprocess.check_output([str(exe),style,scheme,sequence],env=env,text=True,timeout=20).splitlines()
        assert result.count("CLICK")==int(sequence=="inside"),(style,scheme,result)
        rows=[json.loads(v) for v in result if v.startswith("{")]
        expected=f["sequences"][sequence]
        assert len(rows)==len(expected)
        m=f["schemes"][scheme]
        for row,(stage,pressed) in zip(rows,expected):
            assert row["stage"]==stage and row["style"]==style and row["scheme"]==scheme
            assert row["textMatrices"]==[m["pressed" if pressed else "idle"]],row
            if stage=="baseline":
                assert row["backdrops"]==1 and row["layers"]==17
            else:
                assert row["unchangedBackdropScalars"] is True, (style, scheme, sequence, row["stage"], [(k,x.get(k),y.get(k)) for x,y in zip(row["beforeScalars"],row["currentScalars"]) for k in sorted(x.keys()|y.keys()) if x.get(k)!=y.get(k)])
                assert row["added"]==int(pressed) and row["layers"]==17+int(pressed)
                assert row["overlayMatrices"]==([{"matrix":m["overlay"],"opacity":1,"rgba":[1,1,1,1]}] if pressed else []),row
            count+=1
print(json.dumps({"cases":len(cases),"observations":count,"scope":f["scope"]}))
