#!/usr/bin/env python3
"""Owned wrapper notification -> observer -> settled descriptor -> graph replay."""
from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[2]
Q = ROOT / "evidence/qualification/control-feedback-v3"
F = lambda x: struct.unpack("<f", struct.pack("<f", x))[0]
WORD = lambda x: struct.unpack("<f", bytes.fromhex(x))[0]
UUIDS = {"QuartzCore":"C57B87A6-283C-3588-87EF-145BBEE8E257","DesignLibrary":"4A4E8FA7-6AC3-3D6B-B377-FD39089726BA","SwiftUICore":"A8FC6D2D-DFE9-3557-A734-7F2B231F8C97"}
KEYS = [
 "inputBlurRadius","inputInnerRefractionAmount","inputInnerRefractionHeight",
 "inputOuterRefractionAmount","inputOuterRefractionHeight","inputBleedAmount",
 "inputBleedHeight","inputBleedBlurRadius","inputBleedOpacity","inputShadowAmount",
 "inputShadowHeight","inputShadowRadius","inputShadowBlurRadius","inputShadowOpacity",
 "inputShadowVibrancyContribution","inputSDRShadowOpacity","inputRefractionDistance0",
 "inputRefractionDistance1","inputRefractionOpacity","inputSDRGradientDistance0",
 "inputSDRGradientDistance1","inputSDRHoldingToneEnabled","inputSDRHoldingToneWhite",
 "inputShadowDistanceOffset","inputFaceOpacity","inputBleedDistance0","inputBleedDistance1",
 "inputClampPreserveHue","inputMaxHeadroom","inputClamp",
 *["inputBlurDistance"+str(i) for i in range(5)],
 *["inputBlurOpacity"+str(i) for i in range(5)],
 "inputBleedDarkenBlend",
 "inputFaceColorMatrixWhite","inputFaceColorMatrixBlack","inputFaceColorMatrixSaturation",
 "inputShadowColorMatrixWhite","inputShadowColorMatrixBlack","inputShadowColorMatrixSaturation",
 "inputBleedColorMatrixWhite","inputBleedColorMatrixBlack","inputBleedColorMatrixSaturation"
]
def load(n):
    with gzip.open(Q/(n+".json.gz"),"rt") as f: return json.load(f)
def clip(x,a,b): return max(F(a),min(F(b),x))
def candidate(q,active,dark):
    light=q>=(29/32 if dark else 7/32)
    if active:
        white=clip(F(q+.45),.45,1.03 if light else .9)
        black=clip(F(q-F(.15)),.1,.85)
    else:
        white=clip(F(q+(.4 if light else .5)),.5,.97 if light else .9)
        black=clip(F(q-(F(.2) if light else F(F(.15)-F(.05)))),.1,.8)
    if light:
        t=F(q-.3)/.7
        alpha=clip(F(.25+F(F(1-t)*(F(.6)-.25))),.25,.6)
        lo,hi,a,b=map(F,[.4,.95,.3,.18])
        t=F(q-lo)/F(hi-lo)
        shadow=F(.05) if q>hi else clip(F(b+F((1-t)*(a-b))),.18,.3)
    else: alpha=clip(F(.25+F(q*5/14)),.25,.5);shadow=0.
    return white,black,alpha,shadow,light

def validate(rows,n):
    assert len(rows)==n*3+2
    h=rows[0]
    assert h["kind"]=="header" and h["device"]=="Apple M2" and h["scale"]==2 and "25F80" in h["os"]
    assert rows[-1]["kind"]=="done"
    for i,r in enumerate(rows[1:-1]):
        assert r["kind"]=="sample" and r["checkpoint"]==i%3
        assert r["status"]["active"] and r["status"]["visible"]
        assert r["status"]["key"]==r["status"]["main"]==(h["mode"]=="active")
        assert r["control"] in ("toggle","segmented") and r["wrapped"]
    return h["mode"]=="active"
def read_graph(r):
    [(l,g)]=[(l,g) for l in r["graph"] for g in l["filters"] if g["type"]=="glassBackground"]
    s=g["scalars"];c=g["colors"];fill=c["inputFaceColorMatrixFillColor"]
    assert fill["space"]=="kCGColorSpaceExtendedSRGB"
    assert set(s)==set(KEYS), (set(s)-set(KEYS),set(KEYS)-set(s))
    a=fill["components"]
    if "inputShadowColorMatrixFillColor" in c:
        sh=c["inputShadowColorMatrixFillColor"];assert sh["space"]=="kCGColorSpaceExtendedSRGB" and sh["components"][:3]==[0,0,0]
        shadow=sh["components"][3]
    else:shadow=0.
    return l["bounds"],s,a,shadow
def case(name,scope,i,rows,n,q,active):
    assert len(rows)==3
    assert all(r["dark"]==rows[0]["dark"] and r["control"]==rows[0]["control"] and r["rtl"]==rows[0]["rtl"] for r in rows)
    gs=[read_graph(r) for r in rows]
    assert gs[0]==gs[1]==gs[2],(name,i)
    bounds,s,fill,shadow=gs[0];w,h=bounds
    assert h in [16,20,24,28] and h<=w<=200
    dark=rows[0]["dark"]
    white,black,alpha,sh,light=candidate(q,active,dark)
    assert (s["inputFaceColorMatrixWhite"],s["inputFaceColorMatrixBlack"],fill[-1],shadow,fill[0]==1)==(white,black,alpha,sh,light),(name,i)
    assert fill[:3]==[int(light)]*3
    assert s["inputFaceColorMatrixSaturation"]==1
    assert s["inputShadowColorMatrixWhite"]==(1 if light else .5)
    assert s["inputShadowColorMatrixBlack"]==0
    assert s["inputShadowColorMatrixSaturation"]==F(1.8 if light else 1)
    assert s["inputBleedColorMatrixWhite"]==(1 if light else .5)
    assert s["inputBleedColorMatrixBlack"]==F(.9 if light else 0)
    assert s["inputBleedColorMatrixSaturation"]==F(1.2 if light else 1)
    assert s["inputBleedDarkenBlend"]==int(light)
    assert s["inputSDRShadowOpacity"]==(F(.08) if active else 0)
    metrics[scope+"Cases"]+=1;metrics[scope+"GraphCheckpoints"]+=3
    fixtures.append([scope,name,i,"glass-"+rows[0]["control"],int(dark),int(active),int(rows[0]["rtl"]),w,h,n,q,int(light),alpha,shadow,*[s[k] for k in KEYS]])
    return gs
metrics=Counter();fixtures=[]
causal=load("causal")
assert set(causal)=={"color-active-dark-toggle","color-active-light-segmented","color-inactive-dark-toggle","color-inactive-light-segmented"}
for name,run in causal.items():
    rows=run["graph"];active=validate(rows,8);tr=run["trace"]
    assert tr["modules"]==UUIDS and tr["errors"]==[]
    phase=-1;group=defaultdict(list)
    for row in tr["rows"]:
        if row["site"]=="marker":phase+=1
        assert row["phase"]==phase and 0<=phase<8
        group[phase].append(row)
    assert phase==7
    for i in range(8):
        a=group[i];r=rows[1+3*i:4+3*i]
        assert all(x["stage"]==i for x in r)
        assert a[0]["site"]=="marker" and sum(x["site"]=="marker" for x in a)==1
        obs=[x for x in a if x["site"]=="observer"];delegates=[x for x in a if x["site"]=="delegate"]
        assert len(obs)==1 and obs[0]["optionalTag"]==0 and delegates
        q=WORD(obs[0]["word"]);ns=[WORD(x["word"]) for x in delegates]
        assert len(set(ns))==1 and all(0<=n<=1 and int(n*64)==n*64 and int(n*32+.5)/32==q for n in ns)
        assert a.index(delegates[0])<a.index(obs[0])
        metrics["delegateNotifications"]+=len(ns);metrics["observerTargets"]+=1
        gs=case(name,"causal",i,r,ns[0],q,active)
        last=None;k=0;observer_seen=False
        for x in a:
            if x["site"]=="observer":observer_seen=True
            elif x["site"]=="descriptor":
                last=struct.unpack("<8fB",bytes.fromhex(x["descriptor"]))
                metrics["descriptorEvents"]+=1
            elif x["site"]=="checkpoint":
                assert observer_seen and k<3
                _,s,fill,_=gs[k]
                assert last==(1.,s["inputFaceColorMatrixBlack"],s["inputFaceColorMatrixWhite"],s["inputFaceColorMatrixSaturation"],*fill,0),(name,i,k)
                metrics["latestDescriptorGraphJoins"]+=1;k+=1
        assert k==3

sizes=load("size-holdout")
assert len(sizes)==8
for name,rows in sizes.items():
    active=validate(rows,9)
    for i,level in enumerate([0,4,7,11,16,20,29,31,32]):
        r=rows[1+3*i:4+3*i];q=level/32
        assert all(x["level"]==q for x in r)
        # This is an independent geometry/descriptor holdout, not a traced
        # notification. The requested neutral level is used only as candidate.
        case(name,"sizeHoldout",i,r,q,q,active)
assert metrics["delegateNotifications"]==156 and metrics["observerTargets"]==32
assert metrics["latestDescriptorGraphJoins"]==96 and metrics["causalGraphCheckpoints"]==96
assert metrics["sizeHoldoutCases"]==72 and metrics["sizeHoldoutGraphCheckpoints"]==216
assert len(fixtures)==104
header=["scope","run","stage","kind","dark","active","rtl","width","height","notification","target","lightBranch","faceAlpha","rawShadowAlpha",*KEYS]
tsv="".join("\t".join(map(str,row))+"\n" for row in [header,*fixtures])
if "--write-fixtures" in sys.argv:(Q/"appearance.tsv").write_text(tsv)
else:
    assert (Q/"appearance.tsv").read_text()==tsv
    manifest=json.loads((Q/"manifest.json").read_text())
    for p,h in manifest["files"].items():
        archived="benchmarks/baselines/turnkey-fidelity-successor/native-control-feedback-v3-verify.py.prior" if p=="native/control-feedback-v3/verify.py" else p
        assert hashlib.sha256((ROOT/archived).read_bytes()).hexdigest()==h,p
    gpu=json.loads((Q/"physical-gpu.json").read_text())
    assert gpu["native"] and gpu["adapter"]=={"vendor":"apple","architecture":"metal-3","isFallbackAdapter":False}
    assert gpu["frames"]==24 and gpu["channels"]==1152 and gpu["maxAbsoluteError"]<2e-7
    for p,h in gpu["sourceSHA256"].items():
        archived="benchmarks/baselines/control-feedback-successor/web-native-controls.mjs.reviewed" if p=="web/native-controls.mjs" else p
        if p=="web/control-gpu.mjs": archived="benchmarks/baselines/turnkey-fidelity-successor/web-control-gpu.mjs.prior"
        if p=="web/air-optics.mjs": archived="benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior"
        assert hashlib.sha256((ROOT/archived).read_bytes()).hexdigest()==h,p
print(json.dumps({**metrics,"settledCases":len(fixtures),"graphScalarFieldsPerCase":len(KEYS),"scope":"Observed notification/observer/descriptor joins and independent size holdouts; no native framebuffer or dynamic feedback clock qualification"},sort_keys=True))
