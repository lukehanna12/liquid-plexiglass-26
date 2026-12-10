#!/usr/bin/env python3
"""Owned active 2x control graph replay. No screen capture or framebuffer equivalence."""
import collections
import gzip
import hashlib
import json
import math
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[2]
Q = ROOT / "evidence/qualification/control-motion-v2"
F = lambda x: struct.unpack("<f", struct.pack("<f", x))[0]
def clamp(x,a,b): return max(F(a),min(F(b),x))
def load(n):
    with gzip.open(Q/(n+".json.gz"),"rt") as f: return json.load(f)
def thumb(r):
    return next(l["model"] for l in r["graph"] if l["path"].count("/")==2 and l["class"]=="NSViewBackingLayer")
def tracks(r):
    return [l for l in r["graph"] if l["path"].count("/")==2 and l["class"]=="CALayer"]
def center(m):
    return m["position"][0]+m["bounds"][2]/2
def validate(rs,mode):
    assert rs[0]["kind"]=="header" and rs[-1]["kind"]=="done"
    assert rs[0]["device"]=="Apple M2" and "25F80" in rs[0]["os"] and rs[0]["scale"]==2
    prev=None; maxgap=0
    for r in rs[1:-1]:
        assert r["kind"]=="sample"
        st=r.get("status",r)
        assert st["active"] and st["key"]==(mode!="inactive")
        if "visible" in st: assert st["visible"] and st["main"]==(mode!="inactive")
        if "elapsed" in r and prev and r["stage"]==prev["stage"]:
            gap=r["elapsed"]-prev["elapsed"];assert 0<=gap<.05
            maxgap=max(maxgap,gap)
        prev=r
    return maxgap

sliders,switches,wrappers=map(load,("sliders","switches","wrappers"))
assert (len(sliders),len(switches),len(wrappers))==(5,8,6)
metrics=collections.Counter(); maxgap=0; center_max=fill_max=0.
drag=[]; switches_out=[]; wrappers_out=[]
for name,rs in sliders.items():
    maxgap=max(maxgap,validate(rs,"active"))
    h=rs[0];w=h["width"];height=h["frame"][3];rtl=h["rtl"];rw=rs[1]["knob"][2]
    assert (rw,height) in ((16,12),(18,14),(20,16),(24,20))
    assert len(rs)==326 and rs[-1]["samples"]==324
    bases={}
    for r in rs[1:-1]:
        metrics["sliderSamples"]+=1
        assert r["accepted"]
        stage=r["stage"].split("-");kind=stage[0];initial=float(stage[1])
        if kind=="baseline":
            assert r["native"]==initial
            grab=r["point"][0]
            c=rw/2+(w-rw)*(1-initial if rtl else initial)
            bases[initial]=(grab,grab-c)
        if kind=="press" and r["elapsed"]>.3:
            assert thumb(r)["bounds"][2:]==[rw*1.25,height*1.25]
            metrics["sliderHeldSize"]+=1
        if kind!="move":continue
        v=r["native"];grab,offset=bases[initial];point=r["point"][0]
        pred=(point-offset-rw*1.25/2)/(w-rw*1.25)
        if rtl:pred=1-pred
        assert v==max(0,min(1,pred)),(name,r["sequence"],v,pred)
        metrics["sliderDragValues"]+=1
        drag.append((name,w,height,int(rtl),int(h["dark"]),initial,grab,point,v))
        # Direct event delivery can precede the graph transaction. Only
        # later checkpoints join graph layout to the same tracked value.
        if r["elapsed"]<.04:continue
        m=thumb(r);assert m["bounds"][2:]==[rw*1.25,height*1.25]
        c=center(m);expected=rw/2+(w-rw)*(1-v if rtl else v)
        center_max=max(center_max,abs(c-expected))
        assert abs(c-expected)<=.5
        fill=tracks(r)[1:]
        fw=fill[0]["model"]["bounds"][2] if fill else 0
        exp=0 if v==0 else w if v==1 else rw/2+(w-rw)*v
        fill_max=max(fill_max,abs(fw-exp))
        assert abs(fw-exp)<=.5
        assert len(fill)==(0 if v==0 else 5)
        if fill:
            assert all(l["model"]["bounds"][2]==fw for l in fill)
            assert F(fill[-1]["model"]["background"]["components"][3])==F(25/255)
            assert fill[-1]["model"]["opacity"]==1
        metrics["sliderGraphJoins"]+=1
for name,rs in switches.items():
    maxgap=max(maxgap,validate(rs,"active"))
    h=rs[0];w,height=h["frame"][2:];rtl=h["rtl"]
    expected={16:(36,21,13,33,20.5,12),20:(44,26,16,40.5,25,14),24:(54,32,20,50,31,18),28:(64,38,24,59,37.5,22)}[height]
    assert len(rs)==225 and rs[-1]["samples"]==223 and w==expected[0]
    metrics["switchSamples"]+=223
    for state in (0,1):
        st="on" if state else "off"
        held=next(r for r in reversed(rs) if r.get("stage")=="press-"+st)
        rest=next(r for r in reversed(rs) if r.get("stage")=="release-"+st)
        assert held["highlighted"] and not rest["highlighted"] and held["nativeState"]==rest["nativeState"]==state
        m=thumb(held);r=thumb(rest)
        assert m["bounds"][2:]==list(expected[3:5]) and r["bounds"][2:]==list(expected[1:3])
        c=(w-expected[5])/2+expected[5]*(1-state if rtl else state)
        assert abs(center(m)-c)<=.25 and center(r)==c
        a=tracks(held)
        assert len(a)==(5 if state else 2)
        overlay=a[-1]
        assert overlay["model"]["opacity"]==1
        if h["control"]=="glass-toggle":
            f=next(f for f in overlay["filters"] if f["type"]=="vibrantColorMatrix")
            words=struct.unpack("<20f",bytes.fromhex(f["inputs"]["inputColorMatrix"]))
            assert words[18]==F(.08) and f["inputs"]["inputBackdropAware"]
            assert words[4]==words[9]==words[14]==(1 if h["dark"] else -1)
        else: assert F(overlay["model"]["background"]["components"][3])==F(25/255)
        switches_out.append((h["control"],int(h["dark"]),int(rtl),w,height,state,*expected[1:5],c))
        metrics["switchEndpointPairs"]+=1

def wrapper_candidate(q,active,dark):
    """Neutral fresh mount candidate. Requested gray is not a traced observer value."""
    light=q>=(29/32 if dark else 7/32)
    if active:
        white=clamp(F(q+.45),.45,1.03 if light else .9)
        black=clamp(F(q-F(.15)),.1,.85)
    else:
        white=clamp(F(q+(.4 if light else .5)),.5,.97 if light else .9)
        black=clamp(F(q-(F(.2) if light else F(F(.15)-F(.05)))),.1,.8)
    if light:
        t=F(q-.3)/.7
        alpha=clamp(F(.25+F(F(1-t)*(F(.6)-.25))),.25,.6)
        lo,hi,a,b=map(F,[.4,.95,.3,.18]);t=F(q-lo)/F(hi-lo)
        shadow=F(.05) if q>hi else clamp(F(b+F((1-t)*(a-b))),.18,.3)
    else:
        alpha=clamp(F(.25+F(q*5/14)),.25,.5);shadow=0.
    return white,black,alpha,shadow,light
for name,rs in wrappers.items():
    validate(rs,rs[0]["mode"]);seen=collections.defaultdict(list)
    for r in rs[1:-1]:
        g,l=next((f,l) for l in r["graph"] for f in l["filters"] if f["type"]=="glassBackground")
        assert l["bounds"]==([91.5,24] if name.startswith("held") else [54,24])
        q=r["level"];active=r["status"]["key"];dark=r["dark"]
        s=g["scalars"];c=g["colors"];fill=c["inputFaceColorMatrixFillColor"]["components"]
        obs=(s["inputFaceColorMatrixWhite"],s["inputFaceColorMatrixBlack"],fill[-1],c.get("inputShadowColorMatrixFillColor",{}).get("components",[0])[-1],fill[0]==1)
        expected=wrapper_candidate(q,active,dark)
        assert obs==expected,(name,q,obs,expected)
        assert fill[:3]==[int(expected[-1])]*3
        assert s["inputFaceColorMatrixSaturation"]==1
        assert s["inputShadowOpacity"]==(F(.5 if expected[-1] else .4) if active else 0)
        assert s["inputSDRShadowOpacity"]==(F(.08) if active else 0)
        seen[q].append(obs)
        metrics["wrapperGraphSamples"]+=1
        if r["checkpoint"]==2: wrappers_out.append((name,q,int(active),int(dark),*obs[:-1],int(obs[-1])))
    assert all(len(a)==3 and a[0]==a[1]==a[2] for a in seen.values())
    metrics["wrapperSettledCases"]+=len(seen)
    if name.startswith("held"):metrics["wrapperHeldOutCases"]+=len(seen)

assert metrics["sliderSamples"]==1620 and metrics["sliderDragValues"]==600
assert metrics["switchSamples"]==1784 and metrics["switchEndpointPairs"]==16
assert metrics["wrapperGraphSamples"]==237 and metrics["wrapperSettledCases"]==79 and metrics["wrapperHeldOutCases"]==10
assert len(drag)==600 and len(switches_out)==16 and len(wrappers_out)==79
def tsv(rows): return "".join("\t".join(map(str,r))+"\n" for r in rows)
for name,rows in (("slider-drag.tsv",drag),("switch-endpoints.tsv",switches_out),("wrapper-candidate.tsv",wrappers_out)):
    data=tsv(rows);path=Q/name
    if "--write-fixtures" in sys.argv:path.write_text(data)
    else:assert path.read_text()==data,name
if "--write-fixtures" not in sys.argv:
    manifest=json.loads((Q/"manifest.json").read_text())
    for name,digest in manifest["files"].items():
        assert hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==digest,name
print(json.dumps({**metrics,"maxMotionSamplingGapSeconds":maxgap,"maxJoinedSliderCenterErrorPoints":center_max,"maxJoinedSliderFillErrorPoints":fill_max,"scope":"Native owned model graphs and explicit event operands, not unrestricted timing, feedback producer or framebuffer equivalence"},sort_keys=True))
