"""Replay actual owned-window synthetic input endpoints and resolved face transport.
No physical pointer, private vector, notification schedule or native pixel inference.
"""
import argparse
import collections
import gzip
import hashlib
import importlib.util
import json
import math
from pathlib import Path
import struct

ROOT=Path(__file__).resolve().parents[2]
E=ROOT/"evidence/qualification/native-interactive-v1"
REF=ROOT/"native/tint-v4/verify.py"
spec=importlib.util.spec_from_file_location("interactive_face_reference",REF)
ref=importlib.util.module_from_spec(spec)
spec.loader.exec_module(ref)
D=lambda w:struct.unpack(">d",bytes.fromhex(w))[0]
F=lambda x:struct.unpack("<f",struct.pack("<f",x))[0]
SAMPLES=(0,.024,.12)
CONFIGS=[
 ("discovery","regular","dark",False,False,False,False),
 ("held","clear","light",True,False,False,False),
 ("vary","regular","light",False,False,False,True),
 ("vary-control","regular","light",False,True,False,True),
 ("disabled","regular","dark",False,False,True,False),
 ("idle","regular","dark",False,True,False,False),
]
WINDOW={"active":False,"firstResponder":"NSWindow","key":False,"main":False,"scale":2,"visible":True}
FACE_KEYS=("inputFaceColorMatrixWhite","inputFaceColorMatrixBlack","inputFaceColorMatrixSaturation")
def expected_matrix(sign,alpha):
    return struct.pack("<20f",1,0,0,0,sign,0,1,0,0,sign,0,0,1,0,sign,0,0,0,alpha,0).hex()
def steps(held,vary):
    x,y=(173.25,103.5) if held else (150,100)
    return [
        ("approach",5,40,100,0,0,None,False),
        ("enter",5,x,y,0,0,None,True),
        ("move-inside",5,x-18,y+2,0,0,None,True),
        ("down",1,x,y,1,1,None,True),
        ("hold",None,x,y,0,0,.125 if vary else None,True),
        ("drag-out",6,10,10,.75,1,None,False),
        ("drag-in",6,x-12,y,.75,1,.875 if vary else None,True),
        ("up-out",2,10,10,0,1,None,False),
        ("reenter",5,x,y,0,0,None,True),
        ("down-2",1,x-8,y,1,2,None,True),
        ("up-2",2,x-8,y,0,2,None,True),
        ("move-release",5,x+12,y-2,0,0,.25 if vary else None,True),
        ("down-3",1,x,y,1,1,None,True),
        ("up-3",2,x,y,0,1,None,True),
        ("exit",5,20,20,0,0,None,False),
    ]

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--write",action="store_true")
    args=parser.parse_args()
    counts=collections.Counter()
    varying={}
    residuals=[]
    replay=[]
    for name,style,scheme,held,no_events,disabled,vary in CONFIGS:
        for suffix in ("a","b"):
            suite=name+"-"+suffix
            rows=[json.loads(line) for line in gzip.decompress((E/(suite+".jsonl.gz")).read_bytes()).splitlines()]
            assert len(rows)==46
            base=rows[0]
            assert [base[k] for k in ("kind","style","scheme","held","noEvents","disabled","vary")]==["baseline",style,scheme,held,no_events,disabled,vary]
            gray=.5
            tracking=pressed=False
            actions=[]
            last_timestamp=-1
            base_back=base["snapshot"]["backdrops"][0]
            changed_keys=set()
            changed_rows=fill_changes=0
            for i,r in enumerate(rows):
                if i==0:
                    event="tick";inside=False;id=999;sample=0;activate=False
                else:
                    index,sample=divmod(i-1,3)
                    stage,kind,x,y,pressure,click_count,g,inside=steps(held,vary)[index]
                    id=1000+index
                    assert (r["kind"],r["stage"],r["id"],r["sample"],r["delay"],r["point"])==("sample",stage,id,sample,SAMPLES[sample],[x,y])
                    assert r["beforeWindow"]==WINDOW
                    assert math.isfinite(r["elapsed"]) and r["elapsed"]>=0
                    event={None:"tick",1:"down",2:"up",5:"move",6:"move"}[None if no_events else kind]
                    activate=False
                    if sample==0:
                        if g is not None:gray=g
                        if kind is not None and not no_events:
                            counts["directEventIdentities"]+=1
                            e=r["event"]
                            assert [e[k] for k in ("id","type","point","pressure","clickCount")]==[id,kind,[x,y],pressure,click_count]
                            assert e["timestamp"]>last_timestamp
                            last_timestamp=e["timestamp"]
                            if kind==5:counts["mouseMovedIdentities"]+=1
                        else:assert r["event"] is None
                        if not disabled:
                            if event=="down":tracking=pressed=inside
                            elif event=="move":pressed=tracking and inside
                            elif event=="up":
                                activate=tracking and inside
                                tracking=pressed=False
                                if activate:actions.append(id)
                    else:
                        assert r["event"]==rows[i-sample]["event"]
                        event="tick"
                s=r["snapshot"]
                assert s["window"]==WINDOW
                assert s["gray"]==gray and s["actions"]==actions and s["clicks"]==len(actions),(suite,id,sample,s["actions"],actions)
                counts["actionJoins"]+=int(activate)
                counts["snapshots"]+=1
                counts["actionStateChecks"]+=2
                counts["pressedSnapshots"]+=int(pressed)
                text=[m for m in s["matrices"] if m["class"].endswith("CGDrawingLayer")]
                overlay=[m for m in s["matrices"] if m["class"]=="CALayer"]
                assert len(text)==1 and len(overlay)==int(pressed),(suite,id,sample)
                actual=struct.unpack("<20f",bytes.fromhex(text[0]["model"]))
                sign,alpha=actual[4],actual[18]
                assert -1<=sign<=1 and 0<=alpha<=1
                fixed_sign=1 if scheme=="dark" else -1
                a=(.15 if disabled else (.95 if scheme=="dark" else 1.) if pressed else (.28 if scheme=="dark" else .3))
                if not vary:
                    assert (sign,alpha)==(fixed_sign,F(a))
                    counts["fixedAppearanceEndpoints"]+=1
                if pressed:
                    # From the independent light/dark endpoints 1 and .95:
                    # resolved signed offset parameter only, not its producer.
                    predicted=F(1-.025*(sign+1))
                    assert alpha==predicted,(suite,id,sample,sign,alpha,predicted)
                    counts["pressedAlphaJoins"]+=1
                else:
                    predicted=F(F(.3)+F(F(F(.28)-F(.3))*F(F(sign+1)*.5)))
                    if vary:
                        counts["idleInterpolationCandidates"]+=1
                        if alpha!=predicted:
                            residuals.append({"suite":suite,"id":id,"sample":sample,"bias":sign,"actualAlpha":alpha,"candidateAlpha":predicted})
                    # The measured separate alpha is retained for all idle
                    # rows; do not treat the interpolation as a native law.
                    predicted=alpha
                assert text[0]["model"]==expected_matrix(sign,predicted),(suite,id,sample)
                assert not overlay or overlay[0]["model"]==expected_matrix(sign,.08)
                if sign!=fixed_sign:counts["intermediateAppearanceBias"]+=1
                for m in text+overlay:
                    assert m["opacity"]==m["presentationOpacity"]==1
                    assert m["model"]==m["presentation"] and m["animations"]==[]
                    counts["matrixWords"]+=40
                assert s["layers"]==17+int(pressed)-int(disabled)
                if disabled:counts["inactiveDisabledMatrixChecks"]+=1
                assert len(s["backdrops"])==1
                b=s["backdrops"][0]
                assert b["bounds"]==[0,0,124,38] and b["focusFields"]=={} and b["animations"]==[]
                assert set(b["scalars"])==set(base_back["scalars"])
                assert all(math.isfinite(D(v)) for v in b["scalars"].values())
                counts["scalarWords"]+=len(b["scalars"])
                assert len(b["fill"])==1 and len(b["fill"][0])==4
                raw=list(map(D,b["fill"][0]))
                white,black,sat=(D(b["scalars"][k]) for k in FACE_KEYS)
                assert 0<=white<=1 and 0<=black<=1 and 0<=sat<=2 and all(0<=v<=1 for v in raw)
                counts["faceScalarInputs"]+=7
                # Independently evaluate the previously retained constructor
                # with actual explicit raw fill components, not a native encoder
                # capture. The background changes beyond face remain separate.
                mat=ref.matrix(white,black,sat,raw)
                half=struct.pack("<12e",*(mat[5*j+k] for j in range(3) for k in (0,1,2,4))).hex()
                counts["derivedFaceHalfWords"]+=12
                diff=[k for k,v in b["scalars"].items() if v!=base_back["scalars"][k]]
                changed_keys.update(diff)
                if diff or b["fill"]!=base_back["fill"]:changed_rows+=1
                if b["fill"]!=base_back["fill"]:fill_changes+=1
                replay.append([suite,style,scheme,int(not disabled),id,sample,event,int(inside),int(pressed),int(activate),len(actions),gray,white,black,sat,*raw,half,sign,alpha,text[0]["model"],overlay[0]["model"] if overlay else "-"])
            counts["scenes"]+=1
            assert actions==([] if no_events or disabled else [1010,1013])
            if vary:
                assert changed_rows>0 and fill_changes>0
                varying[suite]={"changedSnapshots":changed_rows,"changedFillSnapshots":fill_changes,"changedScalarKeys":sorted(changed_keys)}
            else:
                # These negative controls are finite observations, not a
                # universal invariance claim.
                assert not changed_rows
    data="".join("\t".join(map(str,r))+"\n" for r in replay)
    source={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(E.iterdir()) if p.is_file() and p.name not in {"receipt.json","replay.tsv","physical-gpu.json"}}
    source["replay.tsv"]=hashlib.sha256(data.encode()).hexdigest()
    receipt={"target":"25F80 / Apple M2","scope":"Visible owned inactive non-key SwiftUI button: direct public NSWindow NSEvent delivery and matrix endpoints, explicit measured face-to-derived half rows; no physical pointer, native hover/focus vector, notification-to-spring clock or same-draw native output join.","counts":dict(counts),"backgroundInterventions":varying,"idleAlphaCandidateResiduals":residuals,"sourceSHA256":source,"faceReferenceSHA256":hashlib.sha256(REF.read_bytes()).hexdigest()}
    if args.write:
        (E/"replay.tsv").write_text(data)
        (E/"receipt.json").write_text(json.dumps(receipt,sort_keys=True,indent=2)+"\n")
    else:
        assert (E/"replay.tsv").read_text()==data
        assert json.loads((E/"receipt.json").read_text())==receipt
    print(json.dumps({**receipt,"idleAlphaCandidateResiduals":len(residuals)},indent=2))
if __name__=="__main__":main()
