"""Verify finite, token-bracketed SDF producer/upload/draw witnesses."""
from pathlib import Path
import hashlib
import json
import lzma
import struct

ROOT = Path(__file__).resolve().parent
PE = ROOT / 'primary_evidence/sdf_bridge'
BODY_SHA = '69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42'
UPLOAD_SHA = 'f8f785930cf52035e74dfc53d0b2291f7d61529ae0b95dd76d404816bf0c92db'
FRAGMENT = 'glass_background_sdf_no_bleed_lph'
TARGET = {'build':'25F80', 'device':'Apple M2', 'gpu':'G14G'}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def verify_witness(data, body):
    require(data['schema']=='liquid-plexiglass-sdf-live-mode-joins-v1', 'witness schema')
    require(data['target']==TARGET, 'target mismatch')
    require(len(body)==2932 and hashlib.sha256(body).hexdigest()==BODY_SHA, 'CPU body identity')
    require(struct.unpack_from('<I', body,1208)[0]==0x1e221006 and struct.unpack_from('<I', body,1368)[0]==0x1e229006, 'mode materializers')
    objects={h:bytes.fromhex(s) for h,s in data['objects'].items()}
    require(all(hashlib.sha256(b).hexdigest()==h for h,b in objects.items()), 'object digest')
    identity=next(r for r in data['body_identity'] if r['kind']=='sdf_body_validation')
    require(identity['actual_sha256']==identity['expected_sha256']==BODY_SHA and identity['uuid']=='C57B87A6-283C-3588-87EF-145BBEE8E257', 'live CPU identity')
    upload_id=next(r for r in data['body_identity'] if r['kind']=='upload_function_identity')
    require(upload_id['sha256']==UPLOAD_SHA and upload_id['bytes']==368 and upload_id['uuid']==identity['uuid'], 'upload body identity')
    upload_body=objects[UPLOAD_SHA]
    # Exact ARM64 argument flow: x2 source -> x22 -> memcpy x1; x3 size ->
    # x21 -> memcpy w2. The first 48 bytes are within every admitted upload.
    for offset,word in {36:0xaa0303f5,40:0xaa0203f6,200:0x2a1503e2,204:0xaa1603e1}.items():
        require(struct.unpack_from('<I', upload_body,offset)[0]==word, 'upload argument flow')
    creations={r['pso']:r for r in data['pipeline_creations']}
    coverage={};mode_counts={4:0,5:0};distinct5=set()
    for row in data['rows']:
        case,rep=row['parameter_case'],row['repeat']
        require(case in range(4) and rep in (0,1) and (case,rep) not in coverage, 'case/repeat identity')
        entry,u,end,ret,issue,draw,binding,pipeline,prop=(row[k] for k in ['entry','upload','upload_return','producer_return','binding_issue','draw','draw_binding','pipeline_bind','property'])
        events=[entry,u,end,ret,issue,draw,binding,pipeline,prop]+row['predicate']
        require(all(e['case_id']==case and e['repeat']==rep for e in events), 'same case')
        require(entry['thread']==u['thread']==end['thread']==ret['thread']==issue['thread'], 'same thread')
        require(entry['span']==u['sdf_span']==ret['span']==issue['sdf_span'], 'same producer invocation')
        require(u['upload_token']==end['upload_token']==issue['upload_token'], 'same upload invocation')
        require('GlassBackgroundFilter::render' in entry['stack'][2] and any('emit_sdf_bounds_internal' in s for s in u['stack']), 'active Glass producer')
        require(int(u['registers']['x2'],16)==int(u['source_pointer'],16) and int(u['registers']['x1'],16)==1 and int(u['registers']['x3'],16)>=48, 'source/upload argument binding')
        source=objects[u['source48_sha256']]
        require(len(source)==48 and source.hex()==u['source48_hex'], 'CPU logical span')
        destination=objects[issue['destination48_sha256']]
        snapshot=objects[binding['sha256']]
        require(source==destination==snapshot[:48] and len(snapshot)==4096, 'CPU/destination/live binding equality')
        mode=struct.unpack_from('<f',source,8)[0]
        require(mode in (4,5) and source[8:12].hex()==u['source_mode_hex'], 'live mode')
        require(issue['index']==binding['index']==1 and issue['readable'] and binding['readable'], 'live binding index/storage')
        require(issue['pass']==binding['pass']==draw['pass'], 'render pass')
        require(issue['encoder']==draw['encoder']==pipeline['encoder'], 'encoder lineage')
        require(issue['buffer']==binding['buffer'] and issue['offset']==binding['offset'] and binding['buffer_length']>=binding['offset']+4096, 'buffer/offset/span')
        require(draw['fragment']==binding['fragment']==pipeline['fragment']==FRAGMENT and creations[pipeline['pso']]['fragment']==FRAGMENT, 'actual pipeline route')
        require(draw['selector'].startswith('draw'), 'direct draw')
        require(pipeline['seq']<issue['seq']<draw['seq']<binding['seq'], 'Metal call order')
        transitions=row['binding_transitions']
        require(all(t['index']==1 and t['pass']==issue['pass'] and t['encoder']==issue['encoder'] for t in transitions), 'transition domain')
        require([t['seq'] for t in transitions]==sorted({t['seq'] for t in transitions}), 'transition order')
        require(sum(t==issue for t in transitions)==1 and not any(issue['seq']<t['seq']<=binding['seq'] for t in transitions), 'intervening rebind')
        require(prop['owner_class']=='CASDFElementLayer' and prop['abi_validated'] and prop['getter_matches_request'], 'typed private producer')
        require(prop['setter_called']==(case!=0), 'private property scope')
        if case:
            requested=objects[prop['requested64_sha256']];after=objects[prop['after64_sha256']]
            expected={1:[20,20,20,20],2:[20,3,20,36],3:[12,28,44,6]}[case]
            require(len(after)==64 and requested==after and list(struct.unpack('<8d',after))==[v for v in expected for _ in range(2)], 'property bytes')
            diagnostic=entry['indirect_lane_diagnostic']
            require(diagnostic['lane_payload']!='0x0' and [struct.unpack('<d',bytes.fromhex(h))[0] for h in diagnostic['source_f64_hex']]==expected, 'producer private lane source')
            gate=row['predicate'][0]
            require(gate['instruction_offset']==1100, 'indirect equality gate')
            lanes=[struct.unpack('<f',bytes.fromhex(gate['register_f32_hex'][s]))[0] for s in ['s2','s6','s4','s5']]
            require(lanes==expected and mode==(4 if all(x==lanes[0] for x in lanes) else 5), 'measured lane predicate')
        else:
            require(entry['indirect_lane_diagnostic']['lane_payload']=='0x0', 'unmodified control')
        branch=row['predicate'][-1]
        require(branch['instruction_offset']==(1208 if mode==4 else 1368), 'executed mode branch')
        require(all(p['span']==entry['span'] and p['thread']==entry['thread'] for p in row['predicate']), 'predicate invocation')
        ticks=[prop['ticks'],entry['host_mach_ticks']]+[p['host_mach_ticks'] for p in row['predicate']]+[u['host_mach_ticks'],issue['ticks'],end['host_mach_ticks'],draw['ticks'],binding['ticks'],ret['host_mach_ticks']]
        require(ticks==sorted(set(ticks)), 'causal order')
        coverage[(case,rep)]=mode;mode_counts[int(mode)]+=1
        if mode==5:distinct5.add(u['source48_sha256'])
    require(set(coverage)=={(c,r) for c in range(4) for r in (0,1)}, 'repeated distinct case coverage')
    require(mode_counts=={4:4,5:4} and len(distinct5)==2, 'both reachable modes and distinct mode5 bytes')
    require('finite' in data['scope'] and 'do not prove' in data['scope'], 'bounded scope')
    return {'exact_join_count':len(coverage),'mode4_join_count':4,'mode5_join_count':4,'mode5_parameter_case_count':2,'mode5_distinct_cpu48_count':2,'joined_modes':[4,5],'universal_input_relation_proven':False}

def verify_retained():
    return verify_witness(json.loads(lzma.decompress((PE/'live_mode_joins.json.xz').read_bytes())), (PE/'emit_sdf_bounds_internal.bin').read_bytes())
