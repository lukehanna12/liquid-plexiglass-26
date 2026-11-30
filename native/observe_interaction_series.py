"""Record owned-window appearance variation; never convert a failed strict check into a pass."""
import json, os, subprocess, tempfile, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
if subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()!="25F80":
    raise RuntimeError("Exact target build required")
source=ROOT/"native/InteractionProbe.swift"
witness=json.loads((ROOT/"evidence/button-appearance.json").read_text())
out={"target":"25F80 / Apple M2","sourceSHA256":hashlib.sha256(source.read_bytes()).hexdigest(),"scope":"Serial owned-window event/no-event observation; not a causal model, timing law, or qualification pass.","runs":[]}
with tempfile.TemporaryDirectory(prefix="lp26-interaction-series-") as tmp:
    exe=Path(tmp)/"probe"
    subprocess.run(["xcrun","swiftc",str(source),"-o",str(exe)],check=True,timeout=90)
    for style,scheme,sequence in [("regular","dark","inside"),("regular","dark","inside"),("clear","dark","inside"),("regular","light","inside")]:
        for control in ["no-events","events"]:
            lines=subprocess.check_output([str(exe),style,scheme,sequence,"series",control],text=True,timeout=20).splitlines()
            rows=[json.loads(l) for l in lines if l.startswith("{")]
            assert len(rows)==17
            assert lines.count("CLICK")==int(control=="events")
            expected=dict(witness["sequences"][sequence])
            matrix=witness["schemes"][scheme]
            observations=[]
            for row in rows[1:]:
                pressed=control=="events" and expected[row["stage"]]
                assert row["textMatrices"]==[matrix["pressed" if pressed else "idle"]],row
                assert row["added"]==int(pressed) and row["layers"]==17+int(pressed),row
                assert row["overlayMatrices"]==([{"matrix":matrix["overlay"],"opacity":1,"rgba":[1,1,1,1]}] if pressed else []),row
                b,c=row["beforeScalars"],row["currentScalars"]
                assert len(b)==len(c)==1
                observations.append({"stage":row["stage"],"elapsedSinceEvent":row["elapsedSinceEvent"],"pressed":pressed,"changedScalars":{k:{"before":b[0].get(k),"after":c[0].get(k)} for k in sorted(b[0].keys()|c[0].keys()) if b[0].get(k)!=c[0].get(k)}})
            out["runs"].append({"style":style,"scheme":scheme,"control":control,"baselineScalars":rows[1]["beforeScalars"],"clicks":lines.count("CLICK"),"observations":observations})
            path=ROOT/"benchmark-output/interaction-series-receipt.json";path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps(out,indent=2)+"\n")
print(json.dumps({"runs":len(out["runs"]),"observations":sum(len(r["observations"]) for r in out["runs"]),"changedRuns":sum(any(o["changedScalars"] for o in r["observations"]) for r in out["runs"])}))
