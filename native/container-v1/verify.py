"""Independent model-layer and public-stimulus replay; no inferred GPU resource IDs."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / "evidence/qualification/native-container-v1"
NAMES = ["BlurRadius", "InnerRefractionAmount", "InnerRefractionHeight",
         "OuterRefractionAmount", "OuterRefractionHeight", "BleedAmount", "BleedHeight",
         "BleedBlurRadius", "BleedOpacity", "ShadowAmount", "ShadowHeight", "ShadowRadius",
         "ShadowBlurRadius", "ShadowOpacity", "ShadowVibrancyContribution", "SDRShadowOpacity",
         "BlurDistance0", "BlurDistance4"]
EPS = 1e-6

def sha(b):
    return hashlib.sha256(b).hexdigest()

def close(a, b):
    return len(a) == len(b) and all(abs(x-y) < EPS for x, y in zip(a,b))

def envelope(rects):
    if not rects:
        return [0]*4
    x = min(r[0] for r in rects)
    y = min(r[1] for r in rects)
    return [x,y,max(r[0]-x+r[2] for r in rects),max(r[1]-y+r[3] for r in rects)]

def shape(rect, kind):
    if kind == 2:
        x,y,w,h = rect
        d = min(w,h)
        return [x+(w-d)/2,y+(h-d)/2,d,d]
    return rect

def public_plan(stage, prior=None):
    groups = {}
    for j,item in enumerate(stage["items"]):
        if item["style"] == 2:
            continue
        key = ("union",item["union"],item.get("unionNS",0)) if item["union"] >= 0 else ("id",item.get("effectID",item["id"]),item.get("ns",0))
        groups.setdefault(item["style"],{}).setdefault(key,[]).append(j)
    result = []
    for style,parts in groups.items():
        els = []
        keys = list(parts)
        if prior is not None:
            retained = [k for k in prior.get(style,[]) if k in parts]
            keys = retained + [k for k in keys if k not in retained]
            prior[style] = keys
        for key in keys:
            inds = parts[key]
            members = [stage["items"][i] for i in inds]
            rs = [shape([i["x"],i["y"],i["w"],i["h"]],i["shape"]) for i in members]
            first = members[0]
            rect = shape(envelope(rs),first["shape"])
            radius = min(rect[2:])/2 if first["shape"] != 1 else min(7,min(rect[2:])/2)
            els.append((inds,rect,radius,first["tint"]))
        result.append((style,els))
    if prior is not None:
        for style in list(prior):
            if style not in groups:
                del prior[style]
    return result

def inactive(style, lo, hi):
    regular = style == 0
    t = min(1,max(0,(hi-48)/(112 if regular else 72)))
    return [2+2*t if regular else 5+5*t,max(-60,(-.8 if regular else -1)*lo),
            min(20,(.25 if regular else .36)*lo),0,0,.35*hi if regular else 0,
            .35*hi if regular else 0,0,0,min(75,.625*hi),.4*hi,0,0,0,0,0,0,0]

def rect(layer,state="model"):
    s = layer[state]
    return [*s["position"],*s["bounds"][2:]]

def records(row):
    graph = row["graph"]
    assert len({a["token"] for a in graph}) == len(graph), "nonunique model tokens"
    out = []
    for g in graph:
        if g["class"] != "CABackdropLayer":
            continue
        f = next((q["inputs"] for q in g["filters"] if "inputInnerRefractionAmount" in q["inputs"]),None)
        if not f:
            continue
        src = [a for a in graph if a["class"] == "CASDFLayer" and
               a["path"].rsplit("/",1)[0] == g["path"] and a["extra"].get("name") == f["inputSourceSublayerName"]]
        assert len(src) == 1, "ambiguous filter-to-SDF source"
        src = src[0]
        assert src["extra"]["effect"] == "CASDFOutputEffect" and not src["extra"]["mergeElements"]
        els = [a for a in graph if a["class"] == "CASDFElementLayer" and a["path"].startswith(src["path"]+"/")]
        assert all(a["extra"]["operation"] == "union" and a["extra"]["mode"] == "bounds"
                   and a["extra"]["anchorPoint"] == [0,0] for a in els)
        assert close(envelope([rect(e) for e in els]),g["model"]["bounds"])
        assert close(src["model"]["bounds"],g["model"]["bounds"])
        assert close(src["model"]["position"],g["model"]["position"])
        assert all(a["presentation"] is not None for a in [g,src,*els])
        assert close(envelope([rect(e,"presentation") for e in els]),g["presentation"]["bounds"])
        assert close(src["presentation"]["bounds"],g["presentation"]["bounds"])
        # Gradient masks are sibling descendants; all-hidden cross-style masks
        # are not additional owners. Match by ordered realized element rects.
        parent = g["path"].rsplit("/",1)[0]+"/"
        masks = []
        for m in graph:
            if m["class"] != "CASDFLayer" or m["extra"].get("effect") != "CASDFGradientEffect" or not m["path"].startswith(parent):
                continue
            members = [a for a in graph if a["class"] == "CASDFElementLayer" and a["path"].startswith(m["path"]+"/")]
            assert len(members) == len(els)
            assert all(close(rect(a),rect(b)) for a,b in zip(members,els))
            masks.append(tuple(i for i,e in enumerate(members) if not e["model"]["hidden"]))
        out.append((g,src,els,f,masks))
    return out

def line(words):
    return " ".join(map(str,words))+"\n"

def replay(captures):
    counts = Counter()
    residuals = []
    plans = []
    groups = []
    lifetimes = []
    history_plans = []
    ownership = []
    for cap in captures:
        stage_list = json.loads((DIR/cap["stimuli"]).read_text())
        raw = gzip.decompress((DIR/cap["file"]).read_bytes())
        assert sha(raw) == cap["rawSHA256"]
        rows = [json.loads(l) for l in raw.splitlines()]
        assert len(rows) == cap["rows"]
        by_stage = {}
        history = cap["stimuli"] in ("history.json","group-order.json")
        prior = {}
        history_expected = [public_plan(stage,prior) for stage in stage_list] if history else []
        last = {r["stage"]:r["frame"] for r in rows}
        old_groups,old_elements = {},{}
        for row in rows:
            counts["frames"] += 1
            assert row["nonKey"] and row["withinVisibleFrame"]
            stage = stage_list[row["stage"]]
            assert stage["name"] == row["name"]
            actual = records(row)
            by_stage.setdefault(row["stage"],[]).append(actual)
            counts["groups"] += len(actual)
            counts["sourceNameJoins"] += len(actual)
            counts["modelBoundsJoins"] += len(actual)
            counts["presentationBoundsJoins"] += len(actual)
            counts["elements"] += sum(len(g[2]) for g in actual)
            counts["emptyGroups"] += sum(not g[2] for g in actual)
            qualified = ((not stage["animated"] and all(not i["angle"] and i["scale"]==1 for i in stage["items"])) or
                         (stage["animated"] and row["frame"] == 5))
            if history:
                qualified = row["frame"] == last[row["stage"]] or (cap["stimuli"] == "group-order.json" and not stage["animated"])
            new_groups = {g["token"]:(src["token"],i) for i,(g,src,els,f,masks) in enumerate(actual)}
            new_elements = {e["token"]:(g["token"],src["token"],j) for g,src,els,f,masks in actual for j,e in enumerate(els)}
            ow = [cap["file"],row["stage"],row["frame"]]
            for kind,old,new,width in (("group",old_groups,new_groups,2),("element",old_elements,new_elements,3)):
                order = list(new)+[k for k in old if k not in new]
                ow += [len(order)]
                for k in order:
                    a,b = old.get(k),new.get(k)
                    counts[kind+("Retained" if a is not None and b is not None else "Created" if b is not None else "Removed")] += 1
                    if a is not None and b is not None and a[:-1] != b[:-1]:
                        counts[kind+"OwnerChanged"] += 1
                    ow += [k,*(a if a is not None else [-1]*width),*(b if b is not None else [-1]*width)]
            ownership.append(line(ow))
            old_groups,old_elements = new_groups,new_elements
            material = {}
            styles = {i["style"] for i in stage["items"] if i["style"]!=2}
            if stage["animated"] and row["stage"]:
                styles |= {i["style"] for i in stage_list[row["stage"]-1]["items"] if i["style"]!=2}
            candidates = {}
            if qualified:
                expected = history_expected[row["stage"]] if history else public_plan(stage)
                nonempty = [g for g in actual if g[2]]
                assert len(expected) == len(nonempty)
                words = [cap["file"],row["stage"],row["frame"],row["scheme"],stage["spacing"],len(stage["items"])]
                for i in stage["items"]:
                    words += [i[k] for k in ("id","x","y","w","h","style","tint","union","shape")]
                    if history:
                        words += [i.get("effectID",i["id"]),i.get("ns",0),i.get("unionNS",0),int(i.get("interactive",False))]
                words += [len(expected)]
                counts["historyGeometryFrames" if history else "staticGeometryFrames"] += 1
                for (style,parts),(g,src,els,f,masks) in zip(expected,nonempty):
                    assert len(parts) == len(els)
                    assert src["extra"]["smoothness"] == stage["spacing"]
                    words += [style,*g["model"]["bounds"],len(els)]
                    tint_parts = {}
                    for j,((inds,r,radius,tint),e) in enumerate(zip(parts,els)):
                        assert close(r,rect(e)), (stage["name"],r,rect(e))
                        assert abs(radius-e["model"]["radius"])<EPS, (stage["name"],radius,e["model"]["radius"])
                        if tint:
                            tint_parts.setdefault(tint,[]).append(j)
                        words += [*rect(e),e["model"]["radius"],len(inds),*inds]
                        counts["historyElements" if history else "staticElements"] += 1
                    # Some cross-style tint masks are all hidden. They are
                    # explicitly counted; only visible ownership is compared.
                    visible = sorted(m for m in masks if m)
                    assert sorted(tuple(v) for v in tint_parts.values()) == visible, (stage["name"],tint_parts,masks)
                    counts["visibleTintMasks"] += len(visible)
                    counts["allHiddenTintMasks"] += sum(not m for m in masks)
                    ds = [min(p[1][2:]) for p in parts]
                    lo,hi = min(ds),max(ds)
                    candidates[g["token"]] = (style,lo,hi)
                (history_plans if history else plans).append(line(words))
            for g,src,els,f,masks in actual:
                if not els:
                    continue
                candidate = candidates.get(g["token"])
                if candidate is None and cap["stimuli"] == "group-order.json":
                    matches = [(style,parts) for style,parts in history_expected[row["stage"]]
                               if len(parts)==len(els) and all(close(p[1],rect(e)) and abs(p[2]-e["model"]["radius"])<EPS for p,e in zip(parts,els))]
                    if len(matches)==1:
                        style,parts=matches[0]
                        ds=[min(p[1][2:]) for p in parts]
                        candidate=(style,min(ds),max(ds))
                        counts["geometryAttributedMixedGroups"] += 1
                if candidate is None and len(styles)==1:
                    ds = [min(rect(e)[2:]) for e in els]
                    candidate = (next(iter(styles)),min(ds),max(ds))
                if candidate is None:
                    counts["materialUnresolvedGroups"] += 1
                    continue
                style,lo,hi = candidate
                progress = f["inputFaceOpacity"]
                if not (1<=lo<=hi<=200 and 0<=progress<=1):
                    counts["materialUnresolvedGroups"] += 1
                    continue
                values = [f["input"+k] for k in NAMES]
                prediction = [v*progress for v in inactive(style,lo,hi)]
                errors = [{"field":k,"observed":a,"predicted":b}
                          for k,a,b in zip(NAMES,values,prediction) if abs(a-b)>=EPS]
                status = 2 if errors else 1
                counts["candidateMaterialGroups"] += 1
                counts["materialMatchingFields"] += len(NAMES)-len(errors)
                counts["materialResidualFields"] += len(errors)
                if errors:
                    residuals.append({"capture":cap["file"],"stage":row["name"],"frame":row["frame"],"lo":lo,"hi":hi,"progress":progress,"fields":errors})
                else:
                    counts["qualifiedMaterialGroups"] += 1
                material[g["token"]] = [status,style,lo,hi,progress,*values]
            for g,src,els,f,masks in actual:
                w = [cap["file"],row["stage"],row["frame"],row["scheme"],g["token"],src["token"],
                     src["extra"]["smoothness"],*g["model"]["bounds"],len(els)]
                for e in els:
                    w += [e["token"],*rect(e)]
                w += material.get(g["token"],[0])
                groups.append(line(w))
        # Same process monotonic weak-layer token: actual lifetime observations,
        # not public identity or cross-process pointer identity.
        if cap["stimuli"] == "stimuli.json":
            seq = [by_stage[i][-1][0] for i in range(10)]
            assert len({g[0]["token"] for g in seq}) == 1
            before = by_stage[14][-1][0]
            crossing = by_stage[15]
            assert all(len(gs)==1 and gs[0][0]["token"]==before[0]["token"] and
                       [e["token"] for e in gs[0][2]]==[e["token"] for e in before[2]] for gs in crossing)
            removal = by_stage[16]
            assert any(len(gs)>1 for gs in removal)
            assert removal[-1][0][0]["token"] != before[0]["token"]
            assert by_stage[18][-1][0][0]["token"] != by_stage[17][-1][0][0]["token"]
            lifetimes.append({"capture":cap["file"],"gapStableFrames":sum(len(by_stage[i]) for i in range(10)),
                              "crossingStableFrames":len(crossing),"removalGroupCounts":[len(gs) for gs in removal],
                              "identityReplacementRecreated":True})
        elif cap["stimuli"] == "heldout.json":
            before = by_stage[27][-1][0]
            crossing = by_stage[28]
            assert all(len(gs)==1 and gs[0][0]["token"]==before[0]["token"] and
                       [e["token"] for e in gs[0][2]]==[e["token"] for e in before[2]] for gs in crossing)
            lifetimes.append({"capture":cap["file"],"crossingStableFrames":len(crossing),
                              "removalGroupCounts":[len(gs) for gs in by_stage[29]],
                              "emptyFinalGroupCount":len(by_stage[30][-1])})
        elif cap["stimuli"] == "group-order.json":
            def tokens(i):
                return [(g["token"],[e["token"] for e in els]) for g,src,els,f,m in by_stage[i][-1]]
            initial = tokens(0)
            assert tokens(1) == initial[::-1]
            assert tokens(2) == initial
            assert tokens(3) != initial[::-1] # animated reorder can recreate layers
            assert tokens(6) == tokens(5)[::-1]
            assert tokens(9) == tokens(8) and tokens(10) == tokens(9)
            assert tokens(14) == tokens(13)[::-1]
            assert tokens(17) == []
            assert tokens(19) == tokens(18)[::-1]
            lifetimes.append({"capture":cap["file"],"groupOrderFlipsWithCurrentTraversal":True,
                              "staticReplacementReusesLayerSlots":True,
                              "animatedOrderRecreatesLayers":True,"emptyFinalGroupCount":0})
    # Deliberately preserve every candidate residual. Do not substitute a
    # guessed dynamic material dimension or report this as GPU resource lineage.
    report = {"counts":dict(counts),"materialResiduals":residuals,"lifetimes":lifetimes,
              "actualNativeSourceResourceJoins":0,"actualNativeCaptureTimeJoins":0}
    return report,"".join(plans),"".join(groups),"".join(history_plans),"".join(ownership)

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    args = p.parse_args()
    manifest_path = DIR/"manifest.json"
    if args.write:
        captures = []
        for prefix,stim in (("","stimuli.json"),("heldout-","heldout.json"),("confirmation-","confirmation.json"),("history-","history.json"),("group-order-","group-order.json")):
            for scheme in ("dark","light"):
                name = prefix+scheme+".jsonl.gz"
                b = gzip.decompress((DIR/name).read_bytes())
                captures.append({"file":name,"stimuli":stim,"rawSHA256":sha(b),"rows":len(b.splitlines())})
        report,plans,groups,history_plans,ownership = replay(captures)
        (DIR/"plans.tsv").write_text(plans)
        (DIR/"groups.tsv").write_text(groups)
        (DIR/"history-plans.tsv").write_text(history_plans)
        (DIR/"ownership.tsv").write_text(ownership)
        (DIR/"receipt.json").write_text(json.dumps(report,indent=2)+"\n")
        paths = [p.relative_to(ROOT).as_posix() for p in DIR.iterdir() if p.name!="manifest.json"]
        paths += ["native/container-v1/OwnedContainer.swift","native/container-v1/OwnedContainerHistory.swift","native/container-v1/verify.py"]
        manifest = {"schema":1,"target":"25F80 / Apple M2 / G14G","captures":captures,
                    "files":{path:sha((ROOT/path).read_bytes()) for path in sorted(paths)}}
        manifest_path.write_text(json.dumps(manifest,indent=2)+"\n")
    manifest = json.loads(manifest_path.read_text())
    assert manifest["target"] == "25F80 / Apple M2 / G14G"
    for path,digest in manifest["files"].items():
        assert sha((ROOT/path).read_bytes()) == digest, path
    report,plans,groups,history_plans,ownership = replay(manifest["captures"])
    assert json.loads((DIR/"receipt.json").read_text()) == report
    assert (DIR/"plans.tsv").read_text() == plans
    assert (DIR/"groups.tsv").read_text() == groups
    assert (DIR/"history-plans.tsv").read_text() == history_plans
    assert (DIR/"ownership.tsv").read_text() == ownership
    print(json.dumps(report["counts"],indent=2))

if __name__ == "__main__":
    main()
