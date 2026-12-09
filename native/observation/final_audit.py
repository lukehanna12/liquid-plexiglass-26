"""Final independent structural/negative-evidence audit for the pinned LP26 revision.

This verifier never emits a positive equivalence certificate. A passing check
means that the non-certification report is accurate and source-bound.
"""
from collections import Counter, defaultdict
from fractions import Fraction
from pathlib import Path
import argparse
import hashlib
import heapq
import gzip
import json
import subprocess

ROOT = Path(__file__).resolve().parents[2]
E = ROOT / "evidence/qualification/native-final-audit-v1"
BASE = "063f31487e29deb4c53dda66dae3c747d2feb2e8"
PROGRAM = "936ababa373de668715eb2c0b51d098665565010"
BASE_DIGEST = "ed128827b40bbb0c833b05dbb9147bb3635e555be143d6d49464de5f7decddc9"
CLASSES = {"native-proof", "bounded-native", "instruction-derived", "portable", "open"}
REPLACED = {
    "README.md", "docs/PRODUCTION.md",
    ".github/workflows/quality.yml",
    "evidence/optimization/ci-execution-session/quality.unpacked.yml",
    "evidence/optimization/ci-execution-session/packed-plan.json",
    "scripts/check-ci-coverage.py",
}
ADDED = {
    "docs/PASS35_NON_CERTIFICATION.md",
    "native/observation/final_audit.py",
    "evidence/qualification/native-final-audit-v1/snapshot.json",
    "evidence/qualification/native-final-audit-v1/report.json",
    "evidence/qualification/native-final-audit-v1/cross-stage-physical.json",
    "evidence/qualification/native-final-audit-v1/drawable-physical.json",
    "evidence/qualification/native-final-audit-v1/general-physical.json",
    "evidence/qualification/native-final-audit-v1/local-replay.json",
}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def sha(b):
    return hashlib.sha256(b).hexdigest()

def digest(v):
    return sha(json.dumps(v, sort_keys=True, separators=(",", ":")).encode())

def git_object(kind, b):
    return hashlib.sha1(kind.encode()+b" "+str(len(b)).encode()+b"\0"+b).hexdigest()

def load(p):
    return json.loads((ROOT / p).read_bytes())

def git(*a):
    return subprocess.check_output(["git", "-C", str(ROOT), *a])

def tree_oid(rows):
    root = {}
    for r in rows:
        d = root
        parts = r["path"].split("/")
        for p in parts[:-1]:
            d = d.setdefault(p, {})
            require(isinstance(d, dict), "file/directory collision")
        require(parts[-1] not in d, "duplicate path")
        d[parts[-1]] = (r["mode"], r["gitBlob"])
    def build(d):
        entries = []
        for k, v in d.items():
            if isinstance(v, dict):
                mode, oid = "40000", build(v)
                sortkey = k.encode()+b"/"
            else:
                mode, oid = v
                sortkey = k.encode()
            entries.append((sortkey, mode.encode()+b" "+k.encode()+b"\0"+bytes.fromhex(oid)))
        return git_object("tree", b"".join(v for _,v in sorted(entries)))
    return build(root)

def snapshot(record=False):
    s = load(E.relative_to(ROOT)/"snapshot.json")
    require(s["base"] == BASE and s["programBaseline"] == PROGRAM, "audit target drift")
    old = {r["path"]:r for r in s["replacedFiles"]}
    require(set(old)==REPLACED and set(s["addedPaths"])==ADDED, "unexpected audit delta")
    rows = []
    seen = set()
    for line in git("ls-files","-s","-z").split(b"\0"):
        if not line:
            continue
        meta,p = line.split(b"\t",1)
        mode,oid,stage=meta.decode().split()
        p=p.decode()
        require(stage=="0" and mode in ("100644","100755") and p not in seen, "invalid index entry "+p)
        seen.add(p)
        b=(ROOT/p).read_bytes()
        calculated=git_object("blob",b)
        if not record or p not in REPLACED:
            require(calculated==oid, "working tree/index mismatch "+p)
        if p in ADDED:
            continue
        if p in old:
            rows.append(old[p])
        else:
            rows.append(dict(path=p,mode=mode,gitBlob=calculated,bytes=len(b),sha256=sha(b)))
    if not record:
        require(ADDED <= seen, "audit file not tracked")
    require(REPLACED <= seen and len(rows)==s["trackedFiles"]==6665, "base file inventory changed")
    require(sum(r["bytes"] for r in rows)==s["totalBytes"], "base byte count changed")
    require(digest(rows)==s["allFilesSHA256"], "base byte snapshot changed outside declared delta")
    require(tree_oid(rows)==s["baseTree"], "reconstructed base Git tree differs")
    by=defaultdict(list)
    for r in rows:
        by[r["path"].split("/")[0]].append(r)
    require({k:dict(files=len(v),bytes=sum(x["bytes"] for x in v),sha256=digest(v)) for k,v in sorted(by.items())}==s["directories"], "directory digest mismatch")
    index={r["path"]:r for r in rows}
    require(git("rev-parse","--is-shallow-repository").strip()==b"false", "final audit requires complete Git history")
    h=s["history"]
    require(len(h)==138 and h[0]["sha"]==BASE, "history count or tip mismatch")
    for i,r in enumerate(h):
        require(set(r)=={"sha"}, "historical commit metadata must not be duplicated")
        raw=git("cat-file","commit",r["sha"])
        require(git_object("commit",raw)==r["sha"], "commit object hash differs")
        header=raw.split(b"\n\n",1)[0].splitlines()
        parents=[x.split()[1].decode() for x in header if x.startswith(b"parent ")]
        require(parents and parents[0]==(h[i+1]["sha"] if i+1<len(h) else PROGRAM), "first-parent lineage differs")
        if i==0:
            require(header[0]==b"tree "+s["baseTree"].encode(), "tip tree differs")
    pre=s["preProgramLedgerHistory"]
    require(len(pre)==15 and pre[0]["sha"]==PROGRAM and pre[-1]["sha"]==s["immutableLedgerCommit"],"pre-program baseline ancestry differs")
    for i,r in enumerate(pre):
        require(set(r)=={"sha"}, "historical commit metadata must not be duplicated")
        raw=git("cat-file","commit",r["sha"])
        require(git_object("commit",raw)==r["sha"],"pre-program commit hash differs")
        parents=[x.split()[1].decode() for x in raw.split(b"\n\n",1)[0].splitlines() if x.startswith(b"parent ")]
        if i+1<len(pre):
            require(parents and parents[0]==pre[i+1]["sha"],"pre-program first-parent lineage differs")
    require(s["initialLedgerCommit"] in {r["sha"] for r in pre},"missing ledger introduction")
    history_ids={r["sha"] for r in h}
    require(s["programReconciliation"]["scopesMatched"]==s["programReconciliation"]["assignmentsMatched"]==35,"original program reconciliation differs")
    require(len(s["handoffs"])==30,"handoff inventory differs")
    for r in s["handoffs"]:
        require(r["path"] in index and index[r["path"]]["sha256"]==r["sha256"],"handoff digest mismatch")
        require(r["firstCommit"] in history_ids and r["lastCommit"] in history_ids and r["revisions"]>=1,"handoff lineage missing")
    return s,index

def graph(rows):
    ops={r["id"]:r for r in rows}
    require(len(ops)==len(rows), "duplicate operation")
    children=defaultdict(set)
    degree={}
    for i,r in ops.items():
        ds=r["dependencies"]
        require(len(ds)==len(set(ds)) and set(ds)<=set(ops), "missing or duplicate edge "+i)
        degree[i]=len(ds)
        for d in ds:
            children[d].add(i)
    q=[i for i,d in degree.items() if d==0]
    heapq.heapify(q)
    ordered=[]
    ancestors={}
    while q:
        i=heapq.heappop(q)
        a=set(ops[i]["dependencies"])
        for dep in ops[i]["dependencies"]:
            a.update(ancestors[dep])
        ancestors[i]=a
        ordered.append(i)
        for child in children[i]:
            degree[child]-=1
            if degree[child]==0:
                heapq.heappush(q,child)
    require(len(ordered)==len(ops), "dependency cycle")
    return ops,ordered,ancestors

def selftest():
    ops,order,anc=graph([dict(id="b",dependencies=["a"]),dict(id="a",dependencies=[])])
    require(order==["a","b"] and anc["b"]=={"a"}, "graph positive control failed")
    for bad in ([dict(id="a",dependencies=["a"])],
                [dict(id="a",dependencies=["missing"])],
                [dict(id="a",dependencies=[]),dict(id="a",dependencies=[])],
                [dict(id="a",dependencies=[]),dict(id="b",dependencies=["a","a"])]):
        try:
            graph(bad)
        except ValueError:
            pass
        else:
            raise ValueError("graph accepted invalid input")

def structural(index):
    ledger=load("evidence/native-render-state-ledger.json")
    matrix=load("evidence/native-closure-matrix.json")
    audit=load("evidence/native-cross-stage-audit.json")
    inv=load("evidence/native-operation-inventory.json")
    own=load("evidence/native-pass-ownership.json")
    oracle=load("evidence/oracle/model/OPEN_PROOFS.json")
    status=load("evidence/oracle/model/STATUS.json")
    baseline=ledger["baseline"]
    require(len(baseline)==116 and digest(baseline)==ledger["baselineSHA256"]==BASE_DIGEST,"immutable baseline mismatch")
    ops,order,anc=graph(ledger["operations"])
    require(len(ops)==153 and set(baseline)<=set(ops),"operation denominator differs")
    require(set(own["operationPasses"])==set(ops) and len(own["scopes"])==len(own["testDomains"])==35,"pass ownership differs")
    rows={r["id"]:r for r in matrix["operations"]}
    require(len(rows)==len(matrix["operations"])==153 and set(rows)==set(ops),"closure matrix differs")
    for i,r in ops.items():
        m=rows[i]
        require(r["status"] in CLASSES and m["status"]==r["status"] and m["baseline"]==(i in baseline),"classification mismatch "+i)
        require(m["prerequisites"]==r["dependencies"] and m["remainingOrProofScope"]==r["limitation"] and m["evidence"]==r["evidence"] and m["falsifier"],"scope mismatch "+i)
        require(r["evidence"] and set(r["evidence"])<=set(index),"missing evidence "+i)
    edges={(d,i) for i,r in ops.items() for d in r["dependencies"]}
    require(len(edges)==355 and edges=={(r["producer"],r["consumer"]) for r in audit["edges"]} and len(audit["edges"])==355,"edge inventory differs")
    require(len(audit["operations"])==153 and {r["id"] for r in audit["operations"]}==set(ops),"cross-stage nodes differ")
    for r in audit["operations"]:
        require(r["unclosedAncestors"]==sorted(i for i in anc[r["id"]] if ops[i]["status"]!="native-proof"),"ancestor inventory differs "+r["id"])
    referenced=set(p for r in ops.values() for p in r["evidence"])
    require(set(audit["evidenceSHA256"])==referenced,"cross-stage evidence inventory differs")
    for p,h in audit["evidenceSHA256"].items():
        require(index[p]["sha256"]==h,"cross-stage evidence hash differs "+p)
    require(audit["matrixSHA256"]==index["evidence/native-closure-matrix.json"]["sha256"],"matrix hash differs")
    for r in inv["operations"]:
        i="sdf."+r["id"]
        require(ops[i]["legacyOperation"]==r["id"] and ops[i]["status"]==r["status"] and set("sdf."+d for d in r["dependencies"])<=set(ops[i]["dependencies"]),"legacy operation differs")
    state=dict(baseline)
    admissions=ledger["inventoryAdmissions"]
    require(len(admissions)==37 and {r["operation"] for r in admissions}==set(ops)-set(baseline),"admissions differ")
    for r in admissions:
        require(r["status"] in CLASSES-{"native-proof"} and r["evidence"] in index and r["reason"],"invalid admission")
        state[r["operation"]]=r["status"]
    events=ledger["progressEvents"]+ledger["closureEvents"]
    require(len({r["id"] for r in events})==len(events)==64,"event inventory differs")
    proof=[]
    for r in events:
        i=r["operation"]
        require(state[i]==r["from"] and r["to"] in CLASSES and r["to"]!=r["from"],"invalid status transition "+i)
        require(index[r["evidence"]]["sha256"]==r["sha256"] and r["check"] in index,"event proof binding mismatch "+i)
        if r["to"]=="native-proof":
            require(r["kind"]=="closure" and r.get("proofScope") and r.get("independentVerification"),"missing proof scope "+i)
            proof.append(dict(operation=i,evidence=r["evidence"],sha256=r["sha256"],check=r["check"],scope=r["proofScope"],independentVerification=r["independentVerification"]))
        state[i]=r["to"]
    require(state=={i:r["status"] for i,r in ops.items()},"silent status change")
    require(len(proof)==11,"proof event count changed")
    prov=load("evidence/source-provenance.json")["modules"]
    cov={r["path"]:r for r in ledger["sourceCoverage"]}
    require(len(prov)==len(cov)==196 and {r["path"] for r in prov}==set(cov),"source registry differs")
    for r in prov:
        p=r["path"];c=cov[p]
        require(index[p]["gitBlob"]==r["gitBlob"]==c["gitBlob"] and r["classification"]==c["classification"],"runtime source binding differs "+p)
        require(set(c["operations"])<=set(ops),"unknown source operation")
    annotations=load("evidence/release-baseline.json")["annotations"]
    ann={digest(r):r for r in annotations}
    ac={r["annotationSHA256"]:r for r in ledger["assumptionCoverage"]}
    require(len(ann)==len(ac)==660 and set(ann)==set(ac),"assumption register differs")
    for k,r in ac.items():
        require(r["path"]==ann[k]["path"] and r["anchor"]==ann[k]["anchor"] and set(r["operations"])<=set(ops),"assumption mapping differs")
    cap={r["id"]:r for r in status["verified_capabilities"]}
    caplinks={r["id"]:r for r in ledger["oracleCoverage"]}
    require(len(cap)==len(caplinks)==86 and set(cap)==set(caplinks),"Oracle capability inventory differs")
    for i,r in caplinks.items():
        require(r["claimSHA256"]==digest(cap[i]) and set(r["operations"])<=set(ops),"Oracle capability binding differs")
    ob={r["id"]:r for r in oracle["obligations"]}
    mo={r["id"]:r for r in matrix["oracleObligations"]}
    require(set(ob)==set(mo)==set(ledger["oracleObligations"]) and len(ob)==3,"Oracle obligation inventory differs")
    require(oracle["open_obligation_count"]==3 and not oracle["renderer_pixel_equivalence_proven"],"Oracle completion drift")
    for i,r in ob.items():
        require(r["status"]==mo[i]["status"]=="OPEN" and mo[i]["prerequisites"]==ledger["oracleObligations"][i],"Oracle status mismatch")
    scope=load(ledger["inputProviderScope"])
    for p,h in scope["retainedEvidenceSHA256"].items():
        require(index[p]["sha256"]==h,"external input adverse evidence lost")
    require(scope["excludedProvider"]["id"]=="external-os-window-shadow" and not scope["qualificationPolicy"]["baselineDenominatorChanged"] and not scope["qualificationPolicy"]["strictGraphGateRelaxed"],"external input scope widened")
    unclosed={i for i in ops if state[i]!="native-proof"}
    require(len(unclosed)==141,"unclosed inventory changed")
    desc={i:sum(i in anc[j] for j in unclosed) for i in unclosed}
    roots=[dict(id=i,unclosedDescendants=desc[i],scope=ops[i]["limitation"]) for i in sorted(unclosed) if not (anc[i]&unclosed)]
    return dict(
        operations=len(ops),edges=len(edges),evidenceFiles=len(referenced),
        baselineOperations=len(baseline),admittedOperations=len(admissions),
        originalBaselineClasses=dict(Counter(baseline.values())),
        currentBaselineClasses=dict(Counter(state[i] for i in baseline)),
        currentClasses=dict(Counter(state.values())),
        baselineUncertaintiesEliminated=sum(baseline[i]!="native-proof" and state[i]=="native-proof" for i in baseline),
        admittedSuboperationsProven=sum(i not in baseline and state[i]=="native-proof" for i in ops),
        scopedProofs=[dict(id=i,scope=ops[i]["limitation"]) for i in sorted(ops) if state[i]=="native-proof"],
        proofEvents=proof,boundedEvidenceAdvances=len(ledger["progressEvents"]),
        registeredSources=len(prov),assumptionAnnotations=len(ann),oracleCapabilities=len(cap),
        unclosedOperations=len(unclosed),unclosedRoots=roots,
        explicitOpenOperations=[dict(id=i,scope=ops[i]["limitation"],falsifier=rows[i]["falsifier"]) for i in sorted(ops) if state[i]=="open"],
        proofNodesWithUnclosedAncestors=[i for i in sorted(ops) if state[i]=="native-proof" and anc[i]&unclosed],
        edgesIncidentToUnclosed=sum(d in unclosed or i in unclosed for d,i in edges),
        unrestrictedEdgeProofsNotEstablishedByInventory=True,
        oracleObligations=[dict(id=i,status=ob[i]["status"],required=mo[i]["remaining"],pinnedOracleRequired=ob[i]["required_evidence"],prerequisites=mo[i]["prerequisites"]) for i in sorted(ob)],
        inputProviderScope=ledger["inputProviderScope"],
    )

def adverse():
    q="evidence/qualification/"
    density=load(q+"native-spatial-density-v1/receipt.json")
    edr=load(q+"native-display-edr-v1/receipt.json")
    a=load(q+"native-residual-discriminator-v1/receipt.json")
    b=load(q+"native-residual-discriminator-v1-supplement/receipt.json")
    p=load(q+"native-display-present-v1/receipt.json")
    c=load(q+"native-cross-stage-v1/receipt.json")
    terminal=load(q+"native-animation-strengthening-v1/residual-study.json")
    dc=density["stats"];n=sum(len(row[2]) for row in density["residuals"])
    require(n==dc["words"]-dc["exact"]==a["density"]["unconditionalResiduals"]==29,"density falsifier changed")
    require(a["density"]["counts"]["fragmentResiduals"]==b["density"]["counts"]["unblendedResiduals"]==20,"fragment residual mismatch")
    require(a["density"]["counts"]["blendResiduals"]==b["density"]["counts"]["rawReblendResiduals"]==0,"conditional blend differs")
    require(edr["counts"]["taggedP3Residuals"]==p["p3"]["historical"]["nearestResiduals"]==16*a["p3"]["counts"]["mode0"]["historicalToOwnBitmap"]==240,"P3 falsifier changed")
    require(edr["counts"]["taggedP3Words"]==2048 and c["counts"]["zero"]==c["counts"]["callbacks"]==112,"display boundary mismatch")
    require(terminal["counts"]["guarded"]==10758 and len(terminal["terminalResiduals"])==37,"terminal falsifier changed")
    return dict(
        density=dict(residuals=n,words=dc["words"],recaptureWords=dc["capture-words"],fragmentResiduals=20,fragmentWords=a["density"]["counts"]["fragmentWords"],conditionalBlendResiduals=0,conditionalBlendWords=a["density"]["counts"]["blendWords"],firstOpticalResiduals=a["density"]["counts"]["conditionalResiduals"],downstreamPropagatedResiduals=29-11,scope="conditional observed operand substitution is not unconditional prediction"),
        taggedP3=dict(residuals=240,words=2048,distinct=15,mainHeldoutResiduals=a["p3"]["counts"]["mode0"]["heldoutToOwnBitmap"],supplementHeldoutResiduals=b["p3"]["counts"]["1/1"]["heldoutResiduals"],impossibleCommonScale=a["p3"]["intervalCounts"]["p3Empty"],commonScaleCases=a["p3"]["intervalCounts"]["nonzeroAlpha"]),
        analyticTerminal=dict(guarded=terminal["counts"]["guarded"],residuals=len(terminal["terminalResiduals"]),scope=terminal["scope"]),
        externalInputScope="Four retained graph operand residuals, not waived; causal external-window attribution unproved.",
        composition=dict(cases=c["cases"],repeatRuns=c["repeatRuns"],counts=c["counts"],scope=c["scope"]),
        presentation=dict(observedWords=p["observedOutputWords"],uniqueWords=p["uniqueOutputWords"],positiveCallbacks=p["displayLink"]["positive"]+p["manual"]["counts"]["positivePresentation"],zeroCallbacks=p["displayLink"]["zero"]+p["manual"]["counts"]["zeroPresentation"],scope=p["scope"]),
        additionalHistoricalFalsifiers="See retained operation limitations, prior handoffs, raw receipts and falsifiers; no historical adverse result is erased or counted as a new error.",
    )

def physical():
    c=load(E.relative_to(ROOT)/"cross-stage-physical.json")
    p=load(E.relative_to(ROOT)/"drawable-physical.json")
    g=load(E.relative_to(ROOT)/"general-physical.json")
    for r in (c["adapter"],p["toneAdapter"],p["encoderAdapter"],g["adapter"]):
        require(r["vendor"]=="apple" and not r["isFallbackAdapter"],"physical adapter not qualified")
    require(c["native"] and c["stats"]["frames"]==56 and c["stats"]["words"]==229376 and c["colorWords"]==1536 and c["outputWords"]==57344 and c["residuals"]==[],"cross-stage physical replay differs")
    require(p["native"] and p["toneWords"]==48 and p["uniqueWords"]==40960 and p["observedWords"]==983040,"drawable physical replay differs")
    require(g["native"] and g["queries"]==270 and g["fieldMaxAbsoluteError"]<.005 and g["colorMaxAbsoluteError"]<.005 and "1e6x" in g["deepZoom"],"general physical smoke differs")
    for r,script in [(c,"scripts/native-cross-stage-v1-gpu-check.mjs"),(p,"scripts/native-display-present-v1-gpu-check.mjs")]:
        require(r["scriptSHA256"]==sha((ROOT/script).read_bytes()),"physical script binding differs")
    require(c["fixtureSHA256"]==sha(gzip.decompress((ROOT/"evidence/qualification/native-cross-stage-v1/fixture.json.gz").read_bytes())),"cross-stage fixture binding differs")
    require(p["fixtureSHA256"]==sha((ROOT/"evidence/qualification/native-display-present-v1/fixture.bin").read_bytes()),"drawable fixture binding differs")
    for key,path in [("consumerSHA256","evidence/qualification/native-display-edr-v1/consumer.bin"),("toneShaderSHA256","web/reference-white-tone-map.wgsl"),("encoderShaderSHA256","web/output-encoding.wgsl")]:
        require(p[key]==sha((ROOT/path).read_bytes()),"drawable physical input binding differs")
    return dict(crossStage=c,drawable=p,general=g,scope="Fresh replay of unchanged finite implementation on Apple Metal; no new native capture or physical display pixel witness.")

def generate(record=False):
    selftest()
    s,idx=snapshot(record)
    st=structural(idx)
    bad=adverse()
    phys=physical()
    replay=load(E.relative_to(ROOT)/"local-replay.json")
    require(len(replay["checks"])==8 and all(r["exitCode"]==0 for r in replay["checks"]),"local replay missing")
    require(st["unclosedOperations"]>0 and all(r["status"]=="OPEN" for r in st["oracleObligations"]) and bad["density"]["residuals"]>0 and bad["taggedP3"]["residuals"]>0,"non-certification assumptions changed; new independent audit required")
    return dict(schema=1,decision="NOT_CERTIFIED",completeNativeEquivalence=False,target="25F80 / Apple M2 / G14G",
        auditedCommit=BASE,auditedTree=s["baseTree"],programBaseline=PROGRAM,
        objective="Complete native render-state equivalence across space, time and interaction, excluding authored extensions.",
        structural=st,adverseEvidence=bad,physicalReplay=phys,
        snapshot=dict(trackedFiles=s["trackedFiles"],totalBytes=s["totalBytes"],allFilesSHA256=s["allFilesSHA256"],handoffs=len(s["handoffs"]),historyCommits=len(s["history"]),scope=s["scope"]),
        localReplay=replay,
        priorQualifiedRelease=dict(commit=BASE,qualityRun=48250102412,qualityJobs=40,privateArtifactFiles=31,registryRun=48250842598,registryVersion="0.1.0-rc.6.q.358.g063f31487e29.r2",artifactManifestSHA256="7d5b7eb881f0ce992ea944baddcecb0ba1f86bcfaaba48b939260619e0393fe4"),
        finalReleaseGate="This report is not a receipt for its containing commit. Exact final commit CI, private artifact manifest and registry qualification must be independently verified after publication.",
        reportLimit="The complete tracked base byte inventory and history are verified; not a line-by-line semantic proof of every source/old claim, exhaustive rerun of each historical revision, every public input, each causal edge or unrestricted native operation. No access controls bypassed. No runtime source, ledger status, tolerance, baseline denominator or Oracle obligation changed. A passing CI run verifies this negative audit, not native closure.",
        globalFidelityPercentage=None,
        inputs={p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!="report.json"},
        sourceSHA256=sha(Path(__file__).read_bytes()))

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--record",action="store_true")
    a=p.parse_args()
    r=generate(a.record)
    path=E/"report.json"
    if a.record:
        path.write_text(json.dumps(r,sort_keys=True,indent=2)+"\n")
    else:
        require(json.loads(path.read_bytes())==r,"non-certification report differs")
    s=r["structural"]
    print(json.dumps(dict(decision=r["decision"],operations=s["operations"],edges=s["edges"],evidenceFiles=s["evidenceFiles"],baselineUncertaintiesEliminated=s["baselineUncertaintiesEliminated"],unclosedOperations=s["unclosedOperations"],unclosedRoots=[x["id"] for x in s["unclosedRoots"]],edgesIncidentToUnclosed=s["edgesIncidentToUnclosed"],proofNodesWithUnclosedAncestors=s["proofNodesWithUnclosedAncestors"],sourceFiles=s["registeredSources"],density=r["adverseEvidence"]["density"],taggedP3=r["adverseEvidence"]["taggedP3"],oracleObligations=len(s["oracleObligations"])),sort_keys=True))
if __name__=="__main__":
    main()
