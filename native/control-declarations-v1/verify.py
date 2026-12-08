"""Replay public owned AppKit declarations, AX geometry and cell geometry.
SwiftUI graph observations are readbacks, not framebuffer or binding proof.
"""
import argparse, collections, gzip, hashlib, json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
E = ROOT / "evidence/qualification/native-control-declarations-v1"
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def round_half(x):
    y = 2*x
    f = math.floor(y)
    return (f + int(y-f >= .5))/2
def build():
    counts = collections.Counter()
    fixture = []
    for p in sorted(E.glob("*.jsonl.gz")):
        data = [json.loads(l) for l in gzip.decompress(p.read_bytes()).splitlines()]
        header = data[0]
        assert header["kind"] == "header" and "25F80" in header["os"] and data[-1]["kind"] == "done", p
        scheme = "dark" if header["dark"] else "light"
        counts["processes"] += 1
        for x in data[1:-1]:
            k = x["kind"]
            counts["observations"] += 1
            assert k=="axPress" or x.get("mounted"), (p,k)
            if k=="sample":
                assert header["device"]=="Apple M2" and x["scale"]==2 and x["visible"] and not x["key"] and not x["active"] and x["actions"]==0
                counts["swiftuiGraph"]+=1
                types=[f["type"] for g in x["graph"] for f in g["filters"]]
                optical=x["route"] in ("button-regular","button-clear","button-prominent","glass-segmented","glass-toggle")
                assert ("glassBackground" in types)==optical,(p,x["route"],x["stage"],types)
                counts["swiftuiOpticalGraph"]+=optical
                if p.name.startswith("readback-"):
                    views=[v for v in x["views"] if "control" in v]
                    if x["stage"] in ("baseline","declare-settled","disable-settled"):
                        expected={"segmented":"segment","glass-segmented":"segment","slider":"slider","toggle":"switch","glass-toggle":"switch","dropdown":"popup","menu":"popup"}.get(x["route"])
                        if expected:
                            assert len(views)==1 and views[0]["control"]==expected
                            v=views[0]
                            assert v["enabled"]==x["enabled"]
                            if expected=="segment":assert v["selected"]==x["selected"]
                            elif expected=="slider":assert v["value"]==x["value"]
                            elif expected=="switch":assert v["state"]==int(x["on"])
                            else:assert v["selected"]==(-1 if x["route"]=="menu" else x["selected"])
                            counts["swiftuiSettledTyped"]+=1
                            if expected=="segment" and x["stage"]=="declare-settled":
                                counts["swiftuiItemDisabledNotTransported"]+=v["items"][1]["enabled"]
                continue
            assert header["scale"]==2
            if k in ("menu","segment") and "previous" in x:
                assert x["input"]==x["selected"] and x["actions"]==0
                counts["assignment"]+=1
                counts["initialUnset"]+=x["previous"]<0
                counts["disabledItemAssignment"]+=not x["itemEnabled"]
                counts["disabledParentAssignment"]+=not x["enabled"]
                fixture.append(dict(x,scheme=scheme,case="set"))
            elif k=="axPress":
                assert x["supported"] and not x["result"]
                assert x["actions"]==int(x["itemEnabled"]) and x["selected"]==(x["input"] if x["itemEnabled"] else x["previous"])
                counts["directAX"]+=1
                counts["directAXDisabledParentAction"]+=not x["enabled"] and x["actions"]==1
                fixture.append(dict(x,scheme=scheme,case="choose"))
            elif k=="layout" or k=="segment":
                widths=x["widths"]
                w=math.ceil(sum(widths)+len(widths)-1)
                assert x["rect"]==[0,0,w,x["rect"][3]]
                if k=="segment":
                    group=x["elements"][0]
                    assert group["role"]=="AXRadioGroup" and group["rect"]==[-1,-1,w+2,x["rect"][3]+2]
                    items=x["elements"][1:]
                    if not items:
                        counts["groupOnly"]+=1
                        continue
                    assert all(i["role"]=="AXRadioButton" and not i["selected"] for i in items)
                    selected=x["selected"]
                else:
                    items=x["items"];selected=0
                slack=w-(sum(widths)+len(widths)-1)
                offset=0
                assert len(items)==len(widths)
                for i,(item,width) in enumerate(zip(items,widths)):
                    x0=w-offset-width if x["rtl"] else slack+offset
                    assert item["rect"]==[x0,0,width,x["rect"][3]],(p,item,x0)
                    assert item["value"]==int(i==selected)
                    assert item["enabled"]==(i!=1)
                    offset+=width+1
                    counts["segmentItems"]+=1
                counts["segmentLayouts"]+=1
                fixture.append(dict(case="segment-layout",scheme=scheme,rtl=x["rtl"],rect=x["rect"],widths=widths,selected=selected,items=[i["rect"] for i in items]))
            elif k=="slider":
                w,h=x["rect"][2:]
                kw,bh={12:(16,4),14:(18,4),16:(20,6),20:(24,6)}[h]
                q=x["input"]; assert x["value"]==q
                v=1-q if x["rtl"] else q
                center=kw/2+(w-kw)*v
                lo,hi=round_half(center-kw/2),round_half(center+kw/2)
                assert x["knob"]==[lo,0,hi-lo,h],(p,x,lo,hi)
                assert x["bar"]==[0,(h-bh)/2,w,bh] and x["track"]==x["rect"]
                counts["sliderGeometry"]+=1
                if p.name.startswith("slider-"):
                    counts["sliderDiscriminating"]+=1
                    counts["directEdgeResidual"]+=round_half((w-kw)*v)!=lo
                fixture.append(dict(x,scheme=scheme,case="slider-layout"))
            elif k=="button":
                assert x["bezel"]==16 and x["consumed"]==x["enabled"] and x["actions"]==int(x["enabled"])
                counts["buttonKey"]+=1
                fixture.append(dict(x,scheme=scheme,case="button-key"))
            elif k=="switch":
                assert x["input"]==x["state"] and x["actions"]==0
                assert x["fit"]=={0:[54,24],1:[44,20],2:[36,16],3:[64,28]}[x["size"]]
                counts["switchDeclaration"]+=1
                fixture.append(dict(x,scheme=scheme,case="switch-set"))
            else:raise AssertionError((p,k))
    return dict(counts),fixture

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--write",action="store_true");args=parser.parse_args()
    counts,fixture=build()
    source={p.name:digest(p) for p in sorted(E.iterdir()) if p.suffix in (".gz",".swift",".m") or p.name=="sdk.json"}
    result={"schema":1,"parent":"432c61c4ca752967bbe78d957fd526d3101258c9","target":"macOS 26.5.1 25F80 / Apple M2 / 2x","sourceSHA256":source,"counts":counts,"limitations":["Direct in-process AX action is not OS accessibility dispatch; disabled-parent counterexamples are not admitted to the host reducer.","SwiftUI inactive model graph is not actual native pixel, active-window or binding identity.","AppKit fitted explicit widths and settled horizontal slider cells only; arbitrary geometry, selection policies and animation remain open."]}
    # Plain whitespace fixture consumed independently by Rust; JSON for JS.
    lines=[]
    for x in fixture:
        c=x["case"];scheme=x["scheme"];rtl=int(x["rtl"])
        if c in ("set","choose"):
            lines.append(f'{c} {scheme} {rtl} {x["kind"]} {x["count"]} {int(x["enabled"])} {int(x["itemEnabled"])} {x["previous"]} {x["input"]} {x["selected"]} {x["actions"]}')
        elif c=="segment-layout":
            lines.append(" ".join(map(str,[c,scheme,rtl,x["selected"],len(x["widths"]),*x["rect"],*x["widths"],*(v for r in x["items"] for v in r)])))
        elif c=="slider-layout":
            lines.append(" ".join(map(str,[c,scheme,rtl,x["input"],*x["rect"],*x["knob"],*x["bar"]])))
        elif c=="button-key":
            lines.append(f'{c} {scheme} {rtl} {int(x["enabled"])} {x["actions"]}')
        else:
            lines.append(f'{c} {scheme} {rtl} {int(x["enabled"])} {x["input"]} {x["state"]} {x["actions"]}')
    outputs={"receipt.json":json.dumps(result,indent=2)+"\n","fixtures.json":json.dumps(fixture,separators=(",",":"))+"\n","fixtures.txt":"\n".join(lines)+"\n"}
    for n,s in outputs.items():
        if args.write:(E/n).write_text(s)
        else:assert (E/n).read_text()==s,n
    physical=json.loads((E/"physical-gpu.json").read_text())
    assert physical["native"] and physical["adapter"]["vendor"]=="apple" and not physical["adapter"]["isFallbackAdapter"]
    assert physical["frames"]==32 and physical["channels"]==1536 and physical["distinctFrames"]>=8 and physical["maxAbsoluteError"]<=2e-4
    for path,sha in physical["sourceSHA256"].items():
        historical={"web/native-controls.mjs":"benchmarks/baselines/native-control-integration-v1/web-native-controls.mjs.prior","web/control-gpu.mjs":"benchmarks/baselines/package-performance/web-control-gpu.mjs.prior"}.get(path,path)
        assert digest(ROOT/historical)==sha,path
    assert counts=={"assignment":256,"buttonKey":128,"directAX":176,"directAXDisabledParentAction":64,"directEdgeResidual":20,"disabledItemAssignment":64,"disabledParentAssignment":128,"groupOnly":48,"initialUnset":16,"observations":1888,"processes":28,"segmentItems":256,"segmentLayouts":80,"sliderDiscriminating":480,"sliderGeometry":608,"swiftuiGraph":400,"swiftuiItemDisabledNotTransported":8,"swiftuiOpticalGraph":200,"swiftuiSettledTyped":84,"switchDeclaration":192}
    print(json.dumps(counts,sort_keys=True))
if __name__=="__main__":main()
