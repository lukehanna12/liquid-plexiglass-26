"""Independent declared-layout replay; no inferred physical event dispatch."""
import argparse
import collections
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
E = ROOT / "evidence/qualification/native-event-v1"
FILES = ["discovery-a", "discovery-b", "held-a", "held-b"]


def node(id, frame, *, flipped=False, bounds=None, hidden=False, children=(), wrapper=False):
    return dict(id=id, frame=frame, bounds=bounds or [0,0,frame[2],frame[3]],
                flipped=flipped, hidden=hidden, children=list(children), wrapper=wrapper)


def scene(mode, held):
    offset = 3.5 if held else 0
    a = node("a", [8,8,64,48])
    b = node("b", [40,20,72,48], hidden=mode=="hidden")
    children = [b,a] if mode=="reordered" else [a,b]
    if mode=="disabled":
        children.append(node("disabled-button",[40,20,72,48],flipped=True))
    if mode.startswith("glass"):
        content = node("glass-content", [0,0,72,48])
        glass = node("glass", [40,20,72,48], children=[content],wrapper=True)
        if mode=="glass-container":
            carrier = node("carrier",[0,0,128,88],children=[glass])
            children.append(node("glass-container",[0,0,128,88],children=[carrier],wrapper=True))
        else:
            children.append(glass)
    group = node("group",[24+offset,24,128,88],flipped=mode=="flipped",
                 bounds=[4,6,64,44] if mode=="scaled" else None,children=children)
    return node("root",[0,0,240,160],flipped=mode=="flipped",children=[group])


def local_to_parent(n,p,parent_flipped):
    fx,fy,fw,fh=n["frame"]
    bx,by,bw,bh=n["bounds"]
    u=(p[0]-bx)*fw/bw
    v=(p[1]-by)*fh/bh
    return [fx+u,fy+(fh-v if n["flipped"]!=parent_flipped else v)]


def hit(n,p,parent_flipped=False):
    x,y,w,h=n["frame"]
    if n["hidden"] or not (x<=p[0]<x+w and
          (y<=p[1]<y+h if parent_flipped else y<p[1]<=y+h)):
        return None
    bx,by,bw,bh=n["bounds"]
    q=[bx+(p[0]-x)*bw/w,by+((h-(p[1]-y)) if n["flipped"]!=parent_flipped else p[1]-y)*bh/h]
    for c in reversed(n["children"]):
        result=hit(c,q,n["flipped"])
        if result is not None: return result
    return None if n["wrapper"] else (n["id"],q)


def geometry(n,ancestors=()):
    def to_window(p):
        chain=(*ancestors,n)
        for i in range(len(chain)-1,-1,-1):
            p=local_to_parent(chain[i],p,chain[i-1]["flipped"] if i else False)
        return p
    yield n, [to_window(p) for p in [[0,0],[1,0],[0,1]]]
    for c in n["children"]: yield from geometry(c,(*ancestors,n))


def capture_rows(f):
    with gzip.open(E/(f+".jsonl.gz"),"rt") as source:
        return [json.loads(line) for line in source]


def check():
    counts=collections.Counter()
    residual=[]
    replay=[]
    for f in FILES:
        rows=capture_rows(f)
        if f.endswith("-b"):
            assert rows==capture_rows(f[:-1]+"a"), f+" exact repeat"
        declared={}
        modes=set()
        last={}
        for r in rows:
            mode=r["mode"]
            held=f.startswith("held")
            if r["kind"]=="scene":
                assert mode not in modes and r["held"]==held
                modes.add(mode)
                root=scene(mode,held)
                declared[mode]=root
                assert r["state"]=={"key":False,"main":False,"active":False,"visible":False,"scale":2,"firstResponder":"not-view"}
                # Validate every declared public node, including its native coordinate
                # conversions. Private hosting subviews are preserved but not inferred.
                actual={n["id"]:n for n in r["nodes"]}
                for n,basis in geometry(root):
                    a=actual[n["id"]]
                    assert [a[k] for k in ["frame","bounds","flipped","hidden","basis"]]==[n[k] for k in ["frame","bounds","flipped","hidden"]]+[basis],(f,mode,n["id"],basis,a)
                    counts["geometryNodes"]+=1
                    counts["basisPoints"]+=3
                counts["scenes"]+=1
            elif r["kind"]=="hit":
                expected=hit(declared[mode],r["point"])
                if (("none",None) if expected is None else expected)!=(r["target"],r["local"]):
                    residual.append([f,mode,r["index"],r["point"],expected,r["target"],r["local"]])
                counts["hitQueries"]+=1
                if not f.endswith("-b"):
                    replay.append((f,mode,r["index"],*r["point"],r["target"],*(r["local"] or ["-","-"])))
                if r["target"]!="none":
                    counts["localCoordinates"]+=2
            elif r["kind"]=="event":
                # These are actual NSEvent objects passed to public sendEvent;
                # no responder callback, no input event/transaction join.
                assert r["state"]=={"key":False,"main":False,"active":False,"visible":False,"scale":2,"firstResponder":"not-view"}
                assert r["callbacks"]==[],(f,mode,r)
                assert r["number"]==last.get(mode,999)+1
                last[mode]=r["number"]
                counts["directEventAttempts"]+=1
                counts["actualCallbacks"]+=len(r["callbacks"])
            else:
                raise AssertionError(r["kind"])
        assert len(modes)==9 and len(last)==4 and all(v==1009 for v in last.values())
    result={"target":"25F80 / Apple M2","scope":"Owned invisible non-key inactive AppKit view hierarchy; direct hitTest, not WindowServer event delivery",
            "counts":dict(counts),"residuals":residual,
            "sourceSHA256":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(E.iterdir()) if p.is_file() and p.name!="receipt.json" and p.name!="replay.tsv"}}
    return result,replay


def main():
    p=argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    a=p.parse_args()
    r,replay=check()
    print(json.dumps({**r,"residuals":r["residuals"][:12]},indent=2))
    assert not r["residuals"],len(r["residuals"])
    tsv="".join("\t".join(str(x) for x in row)+"\n" for row in replay)
    if a.write:
        (E/"replay.tsv").write_text(tsv)
        r["sourceSHA256"]["replay.tsv"]=hashlib.sha256(tsv.encode()).hexdigest()
        (E/"receipt.json").write_text(json.dumps(r,sort_keys=True,indent=2)+"\n")
    else:
        assert (E/"replay.tsv").read_text()==tsv
        r["sourceSHA256"]["replay.tsv"]=hashlib.sha256(tsv.encode()).hexdigest()
        assert json.loads((E/"receipt.json").read_text())==r


if __name__=="__main__":
    main()
