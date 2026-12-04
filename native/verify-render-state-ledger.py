"""Validate the stable baseline, dependency DAG, evidence coverage and progress ledger."""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):
    return json.loads((ROOT/p).read_text())
def digest(v):
    return hashlib.sha256(json.dumps(v,sort_keys=True,separators=(',',':')).encode()).hexdigest()
def filehash(p):
    return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
def check(condition,message):
    if not condition:
        raise ValueError(message)
def unique(rows,key):
    result={r[key]:r for r in rows}
    check(len(result)==len(rows),'duplicate '+key)
    return result
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--json',action='store_true')
    args=parser.parse_args()
    inventory=read('evidence/native-operation-inventory.json')
    d=read(inventory['libraryLedger'])
    check(d['schema']==1 and d['target']=='25F80 / Apple M2 / G14G','ledger schema/target')
    ops=unique(d['operations'],'id')
    base=d['baseline']
    check(digest(base)==d['baselineSHA256']=='ed128827b40bbb0c833b05dbb9147bb3635e555be143d6d49464de5f7decddc9','immutable baseline changed')
    check(set(base)<=set(ops),'baseline operations removed')
    allowed={'open','portable','bounded-native','instruction-derived','native-proof'}
    visiting=set()
    descendants={i:set() for i in ops}
    ancestors={}
    def visit(i):
        check(i in ops and i not in visiting,'unknown dependency or cycle: '+i)
        if i in ancestors:return ancestors[i]
        visiting.add(i)
        r=ops[i]
        check(r['status'] in allowed and len(r['limitation'])>20,'missing scope: '+i)
        check(len(set(r['dependencies']))==len(r['dependencies']),'duplicate edge: '+i)
        check(r['evidence'] and all((ROOT/p).is_file() for p in r['evidence']),'missing evidence: '+i)
        a=set()
        for dep in r['dependencies']:
            a.add(dep)
            a.update(visit(dep))
        visiting.remove(i)
        ancestors[i]=a
        return a
    for i in ops:visit(i)
    for i,a in ancestors.items():
        for dep in a:descendants[dep].add(i)
    for r in inventory['operations']:
        o=ops['sdf.'+r['id']]
        check(o['legacyOperation']==r['id'] and o['status']==r['status'],'legacy SDF mismatch')
        check(set('sdf.'+x for x in r['dependencies'])<=set(o['dependencies']),'legacy SDF dependency lost')
    def links(r):
        check(r['operations'] and set(r['operations'])<=set(ops),'invalid operation crosswalk')
    prov=unique(read('evidence/source-provenance.json')['modules'],'path')
    coverage=unique(d['sourceCoverage'],'path')
    check(set(prov)==set(coverage),'source coverage changed; explicit review required')
    for p,r in coverage.items():
        check(r['gitBlob']==prov[p]['gitBlob'] and r['classification']==prov[p]['classification'],'source provenance mismatch: '+p)
        if r['exclusion']:
            check(r['exclusion'] in {'maintenance','diagnostic','authored-extension'} and r['exclusion']==r['classification'] and not r['operations'],'invalid source exclusion')
        else:links(r)
    annotations=read('evidence/release-baseline.json')['annotations']
    a={digest(r):r for r in annotations}
    cross=unique(d['assumptionCoverage'],'annotationSHA256')
    check(len(a)==len(annotations) and set(a)==set(cross),'assumption crosswalk changed; explicit review required')
    for k,r in cross.items():
        check(r['path']==a[k]['path'] and r['anchor']==a[k]['anchor'],'annotation mismatch')
        links(r)
    oracle=unique(read('evidence/oracle/model/STATUS.json')['verified_capabilities'],'id')
    oc=unique(d['oracleCoverage'],'id')
    check(set(oracle)==set(oc),'Oracle capability coverage changed')
    for i,r in oc.items():
        check(r['claimSHA256']==digest(oracle[i]),'Oracle evidence changed')
        links(r)
    obligations=unique(read('evidence/oracle/model/OPEN_PROOFS.json')['obligations'],'id')
    check(set(obligations)==set(d['oracleObligations']),'Oracle proof obligations changed')
    for i,values in d['oracleObligations'].items():
        check(values and set(values)<=set(ops),'missing Oracle obligation link')
    # Replay explicit status changes; no silently promoted result or denominator shift.
    state=dict(base)
    admissions=unique(d.get('inventoryAdmissions',[]),'operation')
    check(set(admissions)==set(ops)-set(base),'new operations require explicit admissions')
    for i,e in admissions.items():
        check(e['status'] in allowed-{'native-proof'} and e.get('reason') and e.get('evidence'),'invalid admission')
        check((ROOT/e['evidence']).is_file(),'admission evidence missing')
        state[i]=e['status']
    all_events=d.get('progressEvents',[])+d['closureEvents']
    unique(all_events,'id')
    for e in all_events:
        i=e['operation']
        check(i in state and e['from']==state[i] and e['to'] in allowed,'invalid status transition')
        check(e['from']!=e['to'],'empty status transition')
        check(filehash(e['evidence'])==e['sha256'] and (ROOT/e['check']).is_file(),'unverified progress evidence')
        check(bool(e.get('remaining')) or e['to']=='native-proof','missing remaining domain')
        if e['to']=='native-proof':
            check(e in d['closureEvents'] and e['kind']=='closure' and e.get('proofScope') and e.get('independentVerification'),'closure needs scope and independent verification')
        state[i]=e['to']
    for i,v in state.items():check(ops[i]['status']==v,'unrecorded status change: '+i)
    unresolved={i for i,r in ops.items() if r['status']!='native-proof'}
    frontier=sorted(({'id':i,'unresolvedDescendants':len(descendants[i]&unresolved),'unresolvedPrerequisites':len(ancestors[i]&unresolved)} for i in unresolved),key=lambda r:(r['unresolvedPrerequisites']>0,-r['unresolvedDescendants'],r['unresolvedPrerequisites'],r['id']))
    report={'target':d['target'],'baselineOperations':len(base),'currentOperations':len(ops),'dependencyEdges':sum(len(r['dependencies']) for r in ops.values()),'baselineClasses':dict(Counter(base.values())),'currentClasses':dict(Counter(r['status'] for r in ops.values())),'baselineUncertaintiesEliminated':sum(base[i]!='native-proof' and state[i]=='native-proof' for i in base),'admittedSuboperationsProven':sum(i not in base and state[i]=='native-proof' for i in ops),'boundedEvidenceAdvances':sum(e['kind']=='bounded-evidence' for e in d.get('progressEvents',[])),'registeredSources':len(coverage),'assumptionAnnotations':len(cross),'oracleCapabilities':len(oc),'priorityFrontier':frontier[:15],'globalFidelityPercentage':None}
    print(json.dumps(report,indent=2 if args.json else None))
if __name__=='__main__':main()
