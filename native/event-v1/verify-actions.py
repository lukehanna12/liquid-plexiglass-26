"""Programmatic public control-action / binding joins; not physical input."""
import argparse
import collections
import gzip
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
E=ROOT/"evidence/qualification/native-control-action-v1"
SUITES=("discovery-a","discovery-b","held-a","held-b")


def rows(suite):
    with gzip.open(E/(suite+".jsonl.gz"),"rt") as stream:
        return [json.loads(line) for line in stream]


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--write",action="store_true")
    args=parser.parse_args()
    counts=collections.Counter()
    replay=[]
    for suite in SUITES:
        raw=rows(suite)
        if suite.endswith("-b"):
            assert raw==rows(suite[:-1]+"a"),suite+" repeat"
        held=suite.startswith("held")
        s1,s2,p1=(.625,.125,2) if held else (.75,.5,1)
        stimuli=[("switch",1,False),("slider",s1,False),("picker",p1,False),
                 ("button",1,False),("switch",0,False),("slider",s2,False),
                 ("picker",0,False),("button",1,False),("slider",s2,False),
                 ("picker",0,False),("switch",0,False),("button",1,True),
                 ("button",1,False)]
        state=[0,.25,0,0,0]
        assert len(raw)==len(stimuli)
        for i,(r,(control,requested,disabled)) in enumerate(zip(raw,stimuli)):
            assert r["kind"]=="programmatic-control-action" and r["id"]==i and r["held"]==held
            assert (r["control"],r["requested"],r["disabled"])==(control,requested,disabled)
            assert r["key"] is False and r["active"] is False
            assert r["visible"] is True and r["firstResponder"]=="not-view"
            assert r["before"]==state
            counts["attempts"]+=1
            if control=="button":
                assert r["nativeClass"]=="missing" and r["nativeEnabled"] is None
                assert not r["sent"] and not r["records"] and r["after"]==state
                counts["unavailableSwiftUIButtonActions"]+=1
                continue
            assert r["nativeClass"]=={"switch":"PlatformSwitch","slider":"CustomMarkedSlider","picker":"SwiftUISegmentedControl"}[control]
            assert r["nativeEnabled"] is True and r["sent"] is True
            counts["sent"]+=1
            lane={"slider":1,"picker":2,"switch":3}[control]
            previous=state[lane]
            prior_phase=state[0]
            delivered=control!="slider" or previous!=requested
            first=second="-"
            if delivered:
                state=state.copy()
                state[0]+=1
                state[lane]=requested
                first="explicit" if state[0]%2 else "implicit"
                second="explicit" if state[0]%2 else "nil"
                expected=[(control+"-binding","nil"),("override",first),("leaf",first),
                          ("override",second),("leaf",second)]
                assert len(r["records"])==len(expected)
                for j,(record,(stage,animation)) in enumerate(zip(r["records"],expected)):
                    assert record=={"id":i,"ordinal":j,"stage":stage,"animation":animation,"disabled":False},(suite,i,record)
                counts["bindingJoins"]+=1
                counts["modifierCheckpoints"]+=4
                if previous==requested: counts["sameValueBindingJoins"]+=1
            else:
                assert not r["records"]
                counts["sameValueSliderSuppressions"]+=1
            assert r["after"]==state
            counts["stateWords"]+=10
            if not suite.endswith("-b"):
                replay.append([suite,i,control,previous,requested,prior_phase,state[0],int(delivered),first,second])
    data="".join("\t".join(map(str,r))+"\n" for r in replay)
    source={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(E.iterdir())
            if p.is_file() and p.name not in {"receipt.json","replay.tsv"}}
    source["replay.tsv"]=hashlib.sha256(data.encode()).hexdigest()
    receipt={"target":"25F80 / Apple M2","scope":"Sequential enabled public NSControl target-action from an owned non-key inactive SwiftUI host, explicit authored implicit/override path; no hardware event, no inferred root checkpoint or scheduler",
             "counts":dict(counts),"residuals":[],"sourceSHA256":source}
    if args.write:
        (E/"replay.tsv").write_text(data)
        (E/"receipt.json").write_text(json.dumps(receipt,sort_keys=True,indent=2)+"\n")
    else:
        assert (E/"replay.tsv").read_text()==data
        assert json.loads((E/"receipt.json").read_text())==receipt
    print(json.dumps(receipt,indent=2))


if __name__=="__main__":
    main()
