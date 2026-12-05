"""Separate retained executed program observations, AIR SSA and candidate ISA inventory."""
import collections,gzip,hashlib,json,lzma,pathlib,re,sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'evidence/qualification/native-gpu-numeric-v1'
O=DATA/'oracle'
def read(n):
    b=(O/n).read_bytes()
    return json.loads(lzma.decompress(b) if n.endswith('.xz') else b)
def call_group(name):
    if not name.startswith('air.'):return 'defined-helper'
    n=name.split('.')[1].removeprefix('fast_')
    if n in ('fma','fmin','fmax','fabs','saturate','sqrt','rsqrt','log2','convert','abs'):return 'scalar-family-sampled-not-native-lowering'
    if n in ('dot','mix','clamp'):return 'composite-order-and-lowering-open'
    if n=='sample_texture_2d':return 'sampling-resource-and-footprint-open'
    if n=='fwidth':return 'quad-derivative-open'
    if n=='discard_fragment':return 'fragment-control-and-coverage-open'

    raise ValueError('unclassified AIR target '+name)
def build():
    prov=json.loads((DATA/'oracle-provenance.json').read_text())
    assert prov['commit']=='db696c3a43f0d1284103e4059c1cfe01ef7ca484'
    for f in prov['files']:
        b=(O/pathlib.Path(f['path']).name).read_bytes()
        assert len(b)==f['size'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==f['blob']
    direct=read('direct_execution.json.xz')
    assert len(direct['rows'])==direct['row_count']==348
    completed=[r for r in direct['rows'] if r.get('command_status')==4]
    paired=collections.Counter(r['vertex']+'|'+r['fragment'] for r in completed)
    assert len(completed)==190
    registry=[json.loads(x) for x in lzma.decompress((O/'G14G_FUNCTION_REGISTRY.jsonl.xz').read_bytes()).splitlines()]
    progress=read('native_semantic_progress.json'); census=read('native_candidate_opcode_census.json')
    assert len(registry)==44 and sum(r['native_variant_count'] for r in registry)==15
    assert progress['class_count']==len(census['classes'])==11 and not progress['closure_criteria_met']
    assert census['authority']=='UNVALIDATED_G14G_CANDIDATE_ONLY'
    classes={r['text_sha256']:r for r in progress['classes']}
    assert {r['text_sha256'] for r in census['classes']}==set(classes)
    assert all(r['entrypoint']==classes[r['text_sha256']]['entrypoint'] for r in census['classes'])
    ssas=[];ops=collections.Counter();calls=collections.Counter()
    for p in sorted((ROOT/'evidence/oracle').rglob('*.ssa.json.gz')):
        d=json.loads(gzip.decompress(p.read_bytes()));local=collections.Counter();target=collections.Counter()
        for f in d['functions']:
            for block in f['blocks']:
                for ins in block['instructions']:
                    op=ins['opcode'];local[op]+=1
                    if op in ('call','tail'):
                        m=re.search(r'@([^ (]+)\(',ins['ir']);assert m,ins
                        target[m[1]]+=1
        assert sum(local.values())==d['counts']['instructions']
        ops.update(local);calls.update(target)
        ssas.append({'path':str(p.relative_to(ROOT)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'entrypoint':d['entrypoint'],'opcodes':dict(local),'calls':dict(target)})
    audit=read('AIR_PRIMITIVE_CONTRACT_AUDIT.json.xz')
    fg=json.loads((DATA/'foreground/receipt.json').read_text())
    return {'schema':'lp26-native-gpu-program-inventory-v1','target':progress['target'],
        'scope':'Available retained execution evidence only; not a complete census of all real-time compositor programs or authoritative ISA decode.',
        'direct_execution':{'attempts':348,'completed':len(completed),'completed_apple_fragment':sum(r['apple_fragment'] for r in completed),'completed_apple_vertex':sum(r['apple_vertex'] for r in completed),'completed_pairs':dict(paired),'foreground_fresh_draws':len(fg['runs']),'foreground_distinct_hashes':fg['distinct_output_count']},
        'registry':{'named_records':len(registry),'variants':sum(r['native_variant_count'] for r in registry),'names_and_variant_counts':{r['name']:r['native_variant_count'] for r in registry}},
        'candidate_isa':{'authority':census['authority'],'class_count':11,'class_inventory':census['classes'],'mnemonic_forms':census['candidate_mnemonic_totals'],'descriptor_families':census['candidate_descriptor_totals'],'candidate_instruction_count':sum(r['candidate_instruction_count'] for r in census['classes']),'semantic_proofs':0},
        'air':{'scope':'Six retained LPH SSA graphs independently counted; full twelve-module audit separately pinned. AIR source operations are not executed ISA instructions.','modules':ssas,'opcodes':dict(ops),'call_targets':{k:{'count':v,'domain':call_group(k)} for k,v in sorted(calls.items())},'full_audit':audit['audit_basis'],'full_audit_opcode_count':audit['independently_observed_distinct_opcode_count']},
        'blockers':['No authoritative instruction or executed dispatch-region semantics for all 11 body classes','No nonvacuous independently evaluated AIR/native foreground pair','No complete automatic producer-to-program/branch/operand/FP-mode causal join','Unknown vector reduction and contraction order, derivative quad/interpolation and sample precision for actual native paths','No global transcendental error proof or exhaustive exceptional payload semantics']}
if __name__=='__main__':
    p=DATA/'program-inventory.json';d=build()
    if '--write' in sys.argv:p.write_text(json.dumps(d,indent=2)+'\n')
    else:assert json.loads(p.read_text())==d
    print(json.dumps({'direct':d['direct_execution'],'classes':11,'candidate_instructions':d['candidate_isa']['candidate_instruction_count'],'lph_instructions':sum(d['air']['opcodes'].values()),'air_targets':len(d['air']['call_targets'])}))
