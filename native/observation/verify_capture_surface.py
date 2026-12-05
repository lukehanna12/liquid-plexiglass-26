"""Verify exact retained Surface-to-mipmap ABI and actual helper input words.
No claim of the unretained origin, Surface allocation or Metal resource.
"""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / "evidence/qualification/native-capture-grid"
SOURCE = ROOT / "evidence/oracle/model/derived_evidence/public_blur_caller_inputs_80_case.json"
CALLER_SHA = "8c34adba7c990324ea0bdbf018998e4b707913c5643f891a6c123ea31a05d1ea"
WINDOWS = [
    (0x18a8ef9dc,0x18a8efa1c,"6124f746cb0851e03d890c4df16c5d6bd291dd5e32e53ccf9e2665a7d6fce5ce"),
    (0x18a8efab4,0x18a8efad0,"ae84ec2e0b12eab177b5be1721d26f6e211576e24154ba1ac4df6c89a9a5c13a"),
    (0x18a8efae4,0x18a8efb78,"326b1cf44421fc8f09256f6ad61bb203c1821edb9ef64d6b8cd382d878e7312c"),
]
def sha(b):
    return hashlib.sha256(b).hexdigest()

def build():
    raw=SOURCE.read_bytes()
    assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()=="bbfa62c892378487e4c03fe631b119ad1970b653"
    w=json.loads(raw)
    assert w["target"]=={"build":"25F80","device":"Apple M2","gpu":"G14G"}
    assert w["quartzcore_uuid"]=="C57B87A6-283C-3588-87EF-145BBEE8E257"
    code=bytes.fromhex(w["caller_full_500_byte_hex"])
    assert len(code)==500 and sha(code)==w["caller_full_500_byte_sha256"]==CALLER_SHA
    census=json.loads((P/"oracle-census.json").read_text())
    assert base64.b64decode(census["functions"]["prepare_blur_mipmap"]["body_base64"],validate=True)==code
    start=0x18a8ef9b4
    for lo,hi,digest in WINDOWS:
        assert sha(code[lo-start:hi-start])==digest
    # Null Surface, gate words at +0x28/+0x2c and exact Float32 zero skip.
    # Load w2 separately from +0x3c; load q2 at +0x30, move width lane 2
    # to w1, store q2 to x29-0x40, pass that address in x3.
    op=lambda a:struct.unpack_from("<I",code,a-start)[0]
    for off,word in [(0x28,0xf9401855),(0x30,0xb9402aa8),(0x38,0xb9402ea8),
                     (0x40,0xbd42d021),(0x58,0xb9403ea2),(0x5c,0x3dc00ea2),
                     (0x60,0x0e143c41),(0x64,0x3c9c03a2),(0x114,0xd10103a3)]:
        assert op(start+off)==word,hex(off)
    rows=[]
    group_count={}
    for g in w["groups"]:
        semantic=[]
        n=g["case_count"];group_count[g["id"]]=n
        assert len(g["runs"])==2
        for i,run in enumerate(g["runs"]):
            raw_trace=gzip.decompress(base64.b64decode(run["raw_trace_gzip_b64"],validate=True))
            assert sha(raw_trace)==run["raw_trace_sha256"]
            trace=json.loads(raw_trace)
            assert not trace["errors"] and trace["end_state"]==10
            assert trace["caller_full_500_byte_sha256"]==CALLER_SHA
            events=trace["events"]
            assert [e["seq"] for e in events]==list(range(len(events)))
            vals=[]
            for case in range(n):
                es=[e for e in events if e["case"]==case]
                assert len({e["thread"] for e in es})==1
                assert len({e["stage"] for e in es})==len(es)
                by={e["stage"]:e for e in es}
                a,b,c,d,e=[by[k] for k in ("helper_entry","helper_level","creator_boolean","creator_flag","mipmap_consumer")]
                assert a["seq"]<b["seq"]<c["seq"]<d["seq"]<e["seq"]
                assert a["helper_result_ptr"]==b["helper_result_ptr"]
                assert d["surface_ptr"]==e["surface_ptr"] and int(d["surface_ptr"],16)>0
                assert b["selected_level_u32"]==c["helper_level_to_w4"]
                flags=int.from_bytes(bytes.fromhex(e["surface_flags_u16_le"]),"little")
                assert flags==d["surface_first_flag_u16"]|2
                assert flags in (2,130)
                width,height=a["input_w1"],a["input_w2"]
                assert width>0 and height>0
                values=[width,height,a["helper_s0_f32_le"],a["helper_s1_f32_le"],b["available_levels"],b["selected_level_u32"],flags]
                vals.append(values)
                rows.append("\t".join(map(str,[g["id"],i,case,*values])))
            semantic.append(vals)
        assert semantic[0]==semantic[1]
    assert group_count=={"width34":34,"near22":22,"fine24":24} and len(rows)==160
    data=("\n".join(rows)+"\n").encode()
    receipt={
        "target":"25F80 / Apple M2 / G14G",
        "sourcePath":str(SOURCE.relative_to(ROOT)),
        "sourceBlob":"bbfa62c892378487e4c03fe631b119ad1970b653",
        "callerSHA256":CALLER_SHA,
        "windows":[{"start":hex(lo),"endExclusive":hex(hi),"sha256":s} for lo,hi,s in WINDOWS],
        "sourceToHelperJoins":160,
        "repeatedNativeProcesses":6,
        "vectorsSHA256":sha(data),
        "scope":"Retained exact local Surface field and ABI transport; actual helper dimension words and scale operands replayed, origin/bounds memory and gate values not retained. No new native observation.",
        "actualSourceResourceJoins":0,
    }
    return data,receipt

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--write",action="store_true")
    args=parser.parse_args()
    data,receipt=build()
    if args.write:
        (P/"surface-helper-words.tsv").write_bytes(data)
        (P/"surface-receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
    else:
        assert (P/"surface-helper-words.tsv").read_bytes()==data
        assert json.loads((P/"surface-receipt.json").read_text())==receipt
    print("160 exact retained helper input dimensions and same-Surface flag joins; 0 actual source resource joins")
if __name__=="__main__":
    main()
