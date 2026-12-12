"""Replay actual offscreen graph/writer/consumer joins and owned menu view geometry."""
import base64, collections, gzip, hashlib, json, math, pathlib, struct
root=pathlib.Path(__file__).resolve().parents[2]/"evidence/qualification/control-solid-menu-v6"
def load(name):
    with gzip.open(root/(name+".json.gz"),"rt") as f:return json.load(f)
def h(v):return struct.unpack("<e",struct.pack("<e",v))[0]
def f(v):return struct.unpack("<f",struct.pack("<f",v))[0]
def word(v):return struct.unpack("<H",struct.pack("<e",v))[0]
def decode(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def rgba_words(c,o):
    a=h(math.floor(f(f(o)*255)+.5)/255)
    return [word(h(decode(x)*c[3])*a) for x in c[:3]]+[word(h(c[3])*a)]
def verify():
    totals=collections.Counter();paint=[]
    for name,count,pairs in [("ordinary",16,192),("slider-resources",34,102),("opacity",27,81)]:
        rows=load(name);assert len(rows)==count
        assert sum(len(r["result"]["hashes"]) for r in rows)==pairs
        for r in rows:
            assert r["result"]["hashes"]==r["baseline"]["hashes"],r["case"]
            events=r["events"];frames={};frame=None
            for e in events:
                if e["event"]=="frame":frame=e["index"];frames[frame]=[]
                if frame is not None:frames[frame].append(e)
            for s in r["snapshots"]:
                raw=base64.b64decode(s["raw"],validate=True)
                assert hashlib.sha256(raw).hexdigest()==s["sha256"]
                assert len(raw)==s["scissor"][2]*s["scissor"][3]*8
                mode,n=collections.Counter(raw[i:i+8] for i in range(0,len(raw),8)).most_common(1)[0]
                assert list(struct.unpack("<4H",mode))==s["words"] and n==s["count"]
                ev=frames[s["frame"]];snap=next(e for e in ev if e["seq"]==s["seq"])
                assert snap["event"]=="snapshot" and snap["texture"]["id"]==s["id"] and snap["texture"]["format"]==115
                assert any(e["event"]=="render" and e["enc"]==s["enc"] and any(a["texture"]["id"]==s["id"] for a in e["attachments"]) for e in ev)
                assert any(e["event"]=="scissor" and e["enc"]==s["enc"] and e["rect"]==s["scissor"] for e in ev)
                assert any(e["event"]=="texture" and e.get("stage")=="fragment" and e["index"]==3 and e["texture"]["id"]==s["id"] and e["seq"]>s["seq"] for e in ev)
                writer=[e for e in ev if e.get("enc")==s["enc"] and e["seq"]<s["seq"]]
                assert [e["program"]["fragment"] for e in writer if e["event"]=="pipeline"]==["A2Xhfcu","TcimA2Xhfcu_Isup"]
                assert [(e["event"],e["count"]) for e in writer if e["event"] in ("draw","indexed")]==[("draw",6),("indexed",48)]
                totals["writer-consumer joins"]+=1
                totals["two-stage writer snapshots"]+=1
                totals["stored scissor texels"]+=len(raw)//8
                totals["modal paint texels"]+=n
                assert n<len(raw)//8
            if name=="ordinary":continue
            # Match by reverse native layer ordering, not target color.
            layers=[l for l in r["before"] if l["path"].startswith("0/1/0/0/") and l["path"].count("/")==4 and l["background"] and l["bounds"][0]>0 and math.floor(f(l["opacity"]*255)+.5)>0]
            for fr in sorted(set(s["frame"] for s in r["snapshots"])):
                snaps=[s for s in r["snapshots"] if s["frame"]==fr];assert len(snaps)==len(layers)
                for s,l in zip(snaps,reversed(layers)):
                    assert l["background"]["space"]=="kCGColorSpaceExtendedSRGB"
                    c=l["background"]["components"];o=l["opacity"]
                    assert s["scissor"][2:]==[round(l["bounds"][0]),round(l["bounds"][1])] or abs(s["scissor"][2]-l["bounds"][0])<=1 and abs(s["scissor"][3]-l["bounds"][1])<=1
                    assert rgba_words(c,o)==s["words"],(name,r["case"],fr,l["path"],rgba_words(c,o),s["words"])
                    paint.append([*c,o,*s["words"]])
                    totals[name+" exact paint"]+=1
    assert totals["slider-resources exact paint"]==300 and totals["opacity exact paint"]==158
    assert totals["writer-consumer joins"]==totals["two-stage writer snapshots"]==634
    assert totals["stored scissor texels"]==371260 and totals["modal paint texels"]==247768
    fixtures=[]
    for group in load("popup"):
        rows=group["rows"];header=rows[0];cases={x["case"]:x for x in rows if x["kind"]=="case"}
        totals["popup attempted cases"]+=len(cases)
        for r in rows:
            if r["kind"]!="sample":continue
            c=cases[r["case"]];v={x["path"]:x for x in r["viewGraph"]};w,h0=r["windowFrame"][2:]
            cl=v["0/1/0/0"]["bounds"];H=v["0/1/0/0/0"]["frame"][3];off=cl[1];ch=cl[3]
            up=bool(v.get("0/1/1") and not v["0/1/1"]["hidden"]);down=bool(v.get("0/1/2") and not v["0/1/2"]["hidden"])
            assert H==c["menuSize"][1]==10+24*c["n"]
            assert cl==[0,off,w,h0-24*(up+down)] and 0<=off<=H-ch
            assert up==(off>0) and down==(off+ch<H)
            assert v["0/1/0"]["frame"]==[0,24*down,w,ch]
            for path,flag in [("0/1/1",up),("0/1/2",down)]:
                if flag:
                    assert v[path]["frame"]==[0,h0-24 if path.endswith("1") else 0,w,24]
                    if path+"/0" in v:
                        assert v[path+"/0"]["frame"]==[math.floor((w-13)/2),8,13,8]
                        totals["arrow glyph boxes"]+=1
            fixtures.append(dict(file=group["file"],case=r["case"],checkpoint=r["checkpoint"],scheme="dark" if header["dark"] else "light",rtl=header["rtl"],count=c["n"],command=c["command"],width=w,height=h0,fullHeight=H,offset=off,up=up,down=down,clipHeight=ch,highlight=r["highlight"],button=c["trigger"],frame=r["windowFrame"],anchor=c["anchor"],visible=header["visible"]))
            totals["popup checkpoints"]+=1;totals["clipped checkpoints"]+=up or down
    assert fixtures==json.load(open(root/"popup-layout.json"))
    assert [totals[k] for k in ["popup attempted cases","popup checkpoints","clipped checkpoints","arrow glyph boxes"]]==[392,680,274,286]
    toolbar=load("toolbar-geometry");assert len(toolbar)==8
    rows=[];completed=0
    for name,cases in sorted(toolbar.items()):
        captured=[r for r in cases if "graph" in r];completed+=bool(captured)
        for r in captured:
            g={l["path"]:l["model"] for l in r["graph"]};w,h0=r["box"][2:];assert h0==36
            n=len(r["labels"]);j=r["nativeSelection"];sw=w/n
            keys=["0/0/0","0/0/0/0","0/0/0/0/0","0/0/0/0/0/0"]
            pos=[sum(g[k]["position"][i] for k in keys) for i in range(2)]
            p=g[keys[-1]];a=4 if j==0 else 2;b=4 if j==n-1 else 1
            expected=[j*sw+a,4,sw-a-b,28]
            assert pos+p["bounds"][2:]==expected
            div=sorted(l["model"]["position"]+l["model"]["bounds"][2:] for l in r["graph"] if l["model"]["background"] and l["model"]["bounds"][2:]==[1,20] and not l["model"]["hidden"])
            assert div==[[k*sw,8,1,20] for k in range(1,n) if j not in [k-1,k]]
            assert all(g[k]["opacity"]==1 for k in ["0","0/0"]+keys)
            assert all(l["model"]["opacity"]==1 for l in r["graph"] if l["model"]["background"] and l["model"]["bounds"][2:]==[1,20] and not l["model"]["hidden"])
            rows.append(dict(case=name,width=w,count=n,selected=j,enabled=r["enabled"],active=r["key"],pill=expected,dividers=div))
    assert completed==4 and len(rows)==28 and rows==json.load(open(root/"toolbar-layout.json"))
    lines=[]
    for r in rows:
        a=[r["width"],r["count"],r["selected"],int(r["enabled"]),int(r["active"]),int(r["case"].startswith("dark")),*r["pill"],len(r["dividers"]),*[v for b in r["dividers"] for v in b]]
        lines.append("\t".join(map(str,a))+"\n")
    assert "".join(lines)==(root/"toolbar-layout.tsv").read_text()
    totals["toolbar checkpoints"]=len(rows)
    neg=load("toolbar-negative")
    frames=[x for x in neg["frames"] if x["stage"]=="frame"]
    assert len(frames)==24 and all(x["unchanged"] for x in frames)
    assert all(x["event"] not in ["render","draw","drawIndexed"] for x in neg["events"])
    assert paint==json.load(open(root/"paint.json"))
    receipt=root/"receipt.json"
    if receipt.exists():
        r=json.loads(receipt.read_text())
        assert totals==r["totals"] and r["controlledPaintWords"]==4*len(paint)
        assert r["pairedNativeCases"]==77 and r["matchingNativeFrames"]==r["pairedNativeFrames"]==375
        for p,expected in r["sourceHashes"].items():
            assert hashlib.sha256((root.parents[2]/p).read_bytes()).hexdigest()==expected,p
    print(json.dumps(totals,sort_keys=True))
if __name__=="__main__":verify()
