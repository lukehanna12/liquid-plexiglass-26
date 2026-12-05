"""Independently verify Pass 16 owned model and explicit offscreen target observations."""
import argparse
import gzip
import hashlib
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
D = ROOT / "evidence/qualification/native-tint-v1"

def load(name):
    return json.loads((D / name).read_text())

def sha(data):
    return hashlib.sha256(data).hexdigest()

def word(x):
    return struct.pack("<f", x).hex()

def code(x):
    return math.floor(max(0, min(255, x)) + 0.5)

def verify():
    old = json.loads((ROOT / "evidence/tint-graph-fixtures.json").read_text())
    neutral = {r["scheme"]: r for r in old if r["style"] == "regular" and r["opacity"] == 1}
    assert set(neutral) == {"light", "dark"}
    model_rows = []
    model_count = tint_count = matrix_words = 0
    model_face = {}
    for kind in ("discovery", "heldout"):
        cases = load(kind + ".json")
        rows = [json.loads(s) for s in gzip.decompress((D / (kind + ".jsonl.gz")).read_bytes()).splitlines()]
        assert len(cases) == len(rows) == (72 if kind == "discovery" else 32)
        for c, r in zip(cases, rows):
            assert c["id"] == r["id"] and r["active"] is False and r["key"] is False
            scheme = "dark" if c["dark"] else "light"
            expected = neutral[scheme]
            graph = r["graph"]
            fs = [(l, f) for l in graph for f in l["filters"]]
            face = [(l, f) for l, f in fs if f["type"] == "glassBackground"]
            assert len(face) == 1 and face[0][0]["class"] == "CABackdropLayer"
            if kind == "discovery":
                k = (c["style"], scheme)
                operand = face[0][1]["inputs"]
                assert model_face.setdefault(k, operand) == operand
            vs = [(l, f) for l, f in fs if f["type"] == "vibrantColorMatrix"]
            alpha = None if c["rgba"] is None else c["rgba"][3]
            assert len(graph) == (13 if alpha is None else 20)
            assert len(fs) == (2 if alpha is None else 3)
            assert len(vs) == (1 if alpha is None else 2)
            assert vs[-1][0]["model"]["opacity"] == 0
            assert vs[-1][1]["inputs"]["inputColorMatrix"] == expected["vibrancy"]
            assert vs[-1][1]["inputs"]["inputClamp"] == 1
            tint = "-"
            if alpha is not None:
                layer, filt = vs[0]
                assert layer["class"] == "CASDFLayer" and layer["model"]["opacity"] == 1
                assert layer["extra"]["effect"] == "CASDFGradientEffect"
                op = layer["extra"]["operands"]
                assert op["distances"] == [-1, 0, 10] and op["premultiplied"] is True
                assert [v["components"] for v in op["colors"]] == [[1,1,1,1],[1,1,1,1],[1,1,1,0]]
                assert [word(v) for p in op["interpolations"][1][1:3] for v in p] == [word(v) for v in (.60938,.00663,.47124,.99115)]
                clips = [l for l in graph if l["extra"].get("compositingFilter") == "destIn"]
                assert len(clips) == 1 and clips[0]["extra"]["effect"] == "CASDFFillEffect"
                assert clips[0]["extra"]["operands"]["color"]["components"] == [1,1,1,1]
                assert layer["path"].rsplit("/",1)[0] == clips[0]["path"].rsplit("/",1)[0]
                assert graph.index(layer) < graph.index(clips[0]) < graph.index(vs[-1][0])
                q = filt["inputs"]
                assert q["inputBackdropAware"] is True and q["inputClamp"] is None and q["inputClampPreserveHue"] is None
                tint = q["inputColorMatrix"]
                wanted = expected["tintMatrix"][:144] + word(alpha) + expected["tintMatrix"][152:]
                assert tint == wanted
                tint_count += 1
                matrix_words += 20
            matrix_words += 20
            model_count += 1
            model_rows.append(" ".join(map(str,[c["style"],scheme,"-" if alpha is None else alpha,len(graph),len(fs),tint,expected["vibrancy"]])))
    # Normalize decimal spelling only; exact binary32 words above remain unchanged.
    retained = (D / "model-rows.txt").read_text().splitlines()
    assert len(retained) == len(model_rows)
    for a,b in zip(retained,model_rows):
        x,y=a.split(),b.split()
        assert x[:2] == y[:2] and x[3:] == y[3:]
        assert x[2] == y[2] == "-" or float(x[2]) == float(y[2])
    files = {}
    def frames(name, probe):
        w = load(name)
        assert w["target"] == "25F80 / Apple M2" and w["probeSHA256"] == sha(probe.read_bytes())
        out = {}
        for run in w["runs"]:
            frame = run["frame"]
            raw = gzip.decompress((D / frame).read_bytes())
            assert sha(raw) == run["rawSHA256"]
            r = run["record"]
            assert r["size"] == [128,84] and r["frameSize"] == [480,232]
            assert len(raw) == 480*232*4 and len(r["rows"]) == len(r["filters"]) == 6
            for i, row in enumerate(r["rows"]):
                x,y=(i%3)*160,(i//3)*116
                def pixel(a,b):
                    o=((231-b)*480+a)*4
                    return [raw[o+2],raw[o+1],raw[o],raw[o+3]]
                assert pixel(x+4,y+58) == row["outside"]
                assert pixel(x+80,y+58) == row["center"]
                assert row["outside"] == [code(v*255) for v in row["source"]]+[255]
            files[frame] = sha(raw)
            out[frame.removesuffix(".bgra.gz")] = (run,raw)
        return out
    face = frames("witness.json",D.parent/"native-clear-half-face/GridProbe.swift")
    tint = frames("tinted-witness.json",D/"TintGrid.swift")
    alpha = frames("alpha-witness.json",D/"TintGrid.swift")
    assert (len(face),len(tint),len(alpha)) == (8,12,36)
    zero_bytes = hue_bytes = 0
    residuals = []
    counts = {"discovery":0,"heldout":0}
    def candidate(run, base, phase, name):
        r = run["record"]
        a = run["config"]["tint"][3]
        m = struct.unpack("<20f",bytes.fromhex(neutral[r["scheme"]]["tintMatrix"]))
        # Candidate based on measured BGRA8 destination and observed neutral
        # color matrix. Each premultiplied source contribution is quantized
        # separately; the destination uses the complement of stored alpha.
        # This is a hypothesis, not native shader/binding proof.
        for i,(row,src) in enumerate(zip(r["rows"],base["record"]["rows"])):
            d=src["center"][:3]
            for j in range(3):
                mapped=sum(m[j*5+k]*d[k] for k in range(3))+255*m[j*5+4]
                p=min(255, code(a*mapped)+code(d[j]*(255-code(255*a))/255))
                actual=row["center"][j]
                counts[phase]+=1
                if p!=actual:
                    residuals.append(dict(phase=phase,frame=name,tile=i,lane=j,alpha=a,destination=d,source=row["outside"][:3],predicted=p,actual=actual,delta=p-actual))
    for style in ("regular","clear"):
        for scheme in ("light","dark"):
            k=style+"-"+scheme
            b,raw=face["grid-"+k+"-heldout"]
            z,zraw=tint["tintgrid-"+k+"-zero"]
            red,rraw=tint["tintgrid-"+k+"-red"]
            blue,uraw=tint["tintgrid-"+k+"-blue"]
            assert zraw == raw and rraw == uraw and rraw != raw
            zero_bytes+=len(raw)
            hue_bytes+=len(rraw)
            candidate(red,b,"discovery","tintgrid-"+k+"-red")
            base,_=alpha["tintheld-"+k+"-none"]
            for name,(run,_) in sorted(alpha.items()):
                if name.startswith("tintheld-"+k+"-a"):
                    candidate(run,base,"heldout",name)
    assert model_count==104 and zero_bytes==hue_bytes==1781760
    assert counts=={"discovery":72,"heldout":576}
    # Preserve every counterexample, not a relaxed tolerance or accepted renderer path.
    return dict(target="25F80 / Apple M2",modelCases=model_count,explicitTintCases=tint_count,matrixWords=matrix_words,
                zeroAlphaIdenticalBytes=zero_bytes,inactiveRedBlueIdenticalBytes=hue_bytes,
                nativeUntintedCenterLanes=144,offscreenGridCount=len(files),positiveCandidateLanes=counts,
                positiveCandidateResiduals=residuals,
                maximumAbsoluteCandidateCodeResidual=max(abs(r["delta"]) for r in residuals),
                evidenceSHA256={p.name:sha(p.read_bytes()) for p in sorted(D.iterdir()) if p.name != "receipt.json"},
                scope="Owned non-key inactive mounted model, separate offscreen BGRA8/sRGB target. No active hue, private producer, headroom-to-optics or exact positive-alpha composition claim.")

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    a=p.parse_args()
    result=verify()
    if a.write:
        (D/"receipt.json").write_text(json.dumps(result,indent=2)+"\n")
    else:
        assert result==load("receipt.json")
    print(json.dumps({k:v for k,v in result.items() if k not in ("evidenceSHA256","positiveCandidateResiduals")} | {"residualCount":len(result["positiveCandidateResiduals"])}))
