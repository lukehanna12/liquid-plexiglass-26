"""Verify native style-key field layout and live sparse coefficient transport."""
import collections,hashlib,json,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-style-keys'
D=lambda w:struct.unpack('<d',bytes.fromhex(w))[0]
W=lambda v:struct.pack('>d',v).hex()
def native_bytes(k):
    # Canonical projection of captured named field words, NOT original padding.
    b=bytearray(49);b[:8]=k['baseCode'].to_bytes(8,'little');b[12]=k['baseTag'];b[13]=k['subvariant'];b[14]=k['frost']
    b[16:24]=bytes.fromhex(k['options']);b[24:32]=bytes.fromhex(k['flags'])
    b[32]=k['interaction'];b[33]=k['optimization'];b[34]=k['content'];b[40:48]=bytes.fromhex(k['layers']);b[48]=k['scheme']
    return b
def key(k):
    b=native_bytes(k);assert b[12]==192 and b[0] in (1,3)
    return (bytes([b[0],b[13],b[14]])+b[16:35]+b[40:49]).hex()
def fmt(m):return ','.join(k+':'+W(v) for k,v in sorted(m.items())) or '-'
def main():
    d=json.loads((P/'receipt.json').read_text());assert d['target']=='25F80 / Apple M2'
    for n,h in d['sources'].items():assert hashlib.sha256((P/n).read_bytes()).hexdigest()==h
    for n in ('descriptor','layouts','bodies','getterNegative'):assert d[n]['uuid']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
    k=d['keyLayoutJoin']
    assert k['uuid']==d['layouts']['uuid'] and k['site']=='0x2400278bc' and k['descriptor']=='0x240076e4c'
    assert k['size']==49 and k['stride']==56 and k['fieldOffsets']==[0,48]
    assert k['static'][0]['bytes']=='280c0071c3000054080000f91f0800b90818805208300039c0035fd6080040f9e90300aa2a8d40b82b11403908ed40922c645ad36c0160b3080000f92a0100b988fd60d328110039c0035fd6'
    assert k['static'][1]['bytes']=='310a2dd031620191300240f9110a1fd7310a2dd031820191300240f9110a1fd7'
    a,b=d['descriptor']['rows']
    assert a['name']=='Key' and [x['name'] for x in a['fields']]==['resolved','colorScheme'] and a['fields'][0]['target']==['0x240076e90','ResolvedConfiguration']
    layouts={x['type']:x for x in d['layouts']['rows']}
    assert layouts['ResolvedConfiguration']['size']==48 and layouts['ResolvedConfiguration']['offsets']==[0,13,14,16,24,32,33,34,40]
    assert [x['name'] for x in b['fields']]==layouts['ResolvedConfiguration']['fields']
    assert layouts['Base']['size']==13 and layouts['Base']['fields'][4]=='regular' and layouts['Base']['fields'][6]=='clear'
    assert layouts['InteractionState']['fields']==['idle','disabled','rollover','pressed','deeplyPressed']
    assert layouts['AnimatableData']['size']==40 and layouts['AnimatableData']['offsets']==[0,16,32] and layouts['AnimatableData']['fields']==['composite','focusOffset','tints']
    for n,h in BODY_HASHES.items():
        r=next(x for x in d['bodies']['rows'] if x['start']==n);assert hashlib.sha256(bytes.fromhex(r['bytes'])).hexdigest()==h
    assert d['pairDispatch'][0]['target']=='0x22d7eedf4' and d['pairDispatch'][1]['target']=='0x22d7eee08'
    assert not d['buttonNegative']['rows'] and not d['getterNegative']['rows']
    counts=collections.Counter();keys={};rows=[]
    for run in ('discovery','heldOut'):
        q=d[run];assert q['designUUID']==d['layouts']['uuid'] and not q['errors']
        for r in q['rows']:
            maps=[]
            for s in ('lhs','rhs','out'):
                values={}
                for _,k,v in r[s]['entries']:
                    kk=key(k);keys[kk]=native_bytes(k).hex();assert kk not in values
                    values[kk]=D(v)
                    counts['entries']+=1
                maps.append(values)
            a,b,z=maps;plus=r['dispatch'][1]=='0x19402da2c'
            result={k:(a.get(k,0.)+b.get(k,0.) if plus else a.get(k,0.)-b.get(k,0.)) for k in a.keys()|b.keys()}
            result={k:v for k,v in result.items() if v!=0.}
            assert fmt(result)==fmt(z)
            counts['joins']+=1;counts['multiKey']+=max(map(len,maps))>1;counts['cancellations']+=len(result)<len(a.keys()|b.keys())
            rows.append('A '+' '.join([str(int(not plus)),fmt(a),fmt(b),fmt(z)]))
    assert counts=={'joins':200,'entries':1168,'multiKey':200,'cancellations':11} and len(keys)==4
    assert {k[:2] for k in keys}=={'01','03'} and {k[-2:] for k in keys}=={'00','01'}
    out='\n'.join(['K '+v+' '+k for k,v in sorted(keys.items())]+rows)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(out)
    else:assert (P/'replay.tsv').read_text()==out
    print(json.dumps(dict(counts),sort_keys=True),len(keys))
BODY_HASHES={'0x2400208dc': 'cd786041db0996de844be57794f8e6f7f8e35dfdba4f122d932926063d102c5e', '0x240020a84': 'cc3af499c6124ef22179eba234c9b68ce9ea2b33c52115f457c72d7838e47579', '0x240027878': '3e31a162d49e97a4f4658ef8755c4917606bfddc652533b32a9455ca7d77bcbc', '0x2400250f8': '8f70a9e51f52270a4f3ff8486a1a173fb2557e83dc8f8c826b6d1c734cd7e842'}
if __name__=='__main__':main()
