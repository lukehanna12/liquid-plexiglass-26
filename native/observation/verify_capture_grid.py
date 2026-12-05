"""Retained instruction windows and independent dyadic replay of local grid snap.
No target execution, private inspection, or source texture identity claim.
"""
import argparse
import base64
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import random
import struct

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / "evidence/qualification/native-capture-grid"
WINDOWS = [
    (0x18a6812a8, 0x18a6812b0, "df538b73aedac0b3c26ed00cf198040a66153eab4b96433aa959055faa63da08"),
    (0x18a681404, 0x18a681424, "e2dd38ab388da9300a12268ee713fc3b5838f574178eb0649020451a7b15db09"),
    (0x18a681564, 0x18a681578, "373b5d6d4e083ed1062a667b8d4370adb1ff37a5b9fb6a5ce9eaef3593b1c681"),
    (0x18a681618, 0x18a681638, "4bbd4f729a1d363c05f4a1b97694e91daf2f76c769f21a063b2820eacbf9c2dd"),
    (0x18a681814, 0x18a681838, "d8d353b9e8e1667a8fbeb9ed9b710076ebf425dab60df6e5ba0729d506ec6bb4"),
    (0x18a681dbc, 0x18a681de0, "15ebdbe8125c945c7e434253a975bfae46672ad6467a725e158f4b5d4759df06"),
    (0x18a681e8c, 0x18a681e94, "78377c5cef58a26e982cb84b359a925b480d8545faa1e5dafa9d630ba2f701c6"),
    (0x18a681ea4, 0x18a681fc4, "60a1737720906efade62d6b955d3f41d898082a0530adaec461ded19e12cc7e0"),
]
def sha(b):
    return hashlib.sha256(b).hexdigest()

def word(x):
    return struct.pack(">d", x).hex()

def neg(x):
    return math.copysign(1, x) < 0

def r(q, negative_zero=False):
    return -0.0 if q == 0 and negative_zero else float(q)

def mul(a,b):
    return r(Fraction(a)*Fraction(b), neg(a)!=neg(b))

def add(a,b):
    return r(Fraction(a)+Fraction(b), neg(a) and neg(b))

def integral(x, upper):
    v = math.ceil(x) if upper else math.floor(x)
    return r(Fraction(v), neg(x))

def evaluate(rect, step, bypass, direct_division=False, rescale_ends=False):
    if bypass or step == 1:
        return list(rect)
    inv = r(1/Fraction(step))
    a = [r(Fraction(v)/Fraction(step),neg(v)) if direct_division else mul(v,inv) for v in rect]
    x,y,w,h = a
    assert w>0 and h>0
    x0,y0 = integral(x,False),integral(y,False)
    x1,y1 = integral(add(x,w),True),integral(add(y,h),True)
    if rescale_ends:
        return [mul(x0,step),mul(y0,step),add(mul(x1,step),-mul(x0,step)),add(mul(y1,step),-mul(y0,step))]
    return [mul(x0,step),mul(y0,step),mul(add(x1,-x0),step),mul(add(y1,-y0),step)]

def cases():
    # Discriminating discovery, then separate deterministic held-out sequence.
    yield "discovery", [13.25,-7.125,85.4,31.01], 2.5, False
    yield "discovery", [13.25,-7.125,85.4,31.01], 1.0, False
    yield "discovery", [13.25,-7.125,85.4,31.01], 2.5, True
    yield "discovery", [-0.0,-0.0,0.15,0.25], .1, False
    yield "discovery", [100000.0,-100000.0,.00001,.00002], .3, False
    for split,seed,count in (("discovery",932721,256),("held-out",772591,512)):
        gen=random.Random(seed)
        for i in range(count):
            step=gen.choice([.1,.3,.7,1.,1.3,2.5,3.,7.3,16.,2**-16,2**16])
            n,m=gen.randint(-10000,10000),gen.randint(-10000,10000)
            x,y=n*step,m*step
            x=math.nextafter(x,gen.choice([-math.inf,math.inf]))
            y=math.nextafter(y,gen.choice([-math.inf,math.inf]))
            w=gen.randint(1,400)*step
            h=gen.randint(1,400)*step
            yield split,[x,y,w,h],step,i%13==0

def build():
    raw=(P/"oracle-census.json").read_bytes()
    assert hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()=="8dec488775af6f69f2a6d8a0565da9d1f43038d7"
    witness=json.loads(raw)
    f=witness["functions"]["capture_backdrop"]
    body=base64.b64decode(f["body_base64"],validate=True)
    start=int(f["unslid_start"],16)
    assert start==0x18a681218 and len(body)==16772
    assert sha(body)==f["sha256"]=="6a8a8d9b2a2d93ba2e056e9c4a8588d8177884c6871730025bd300f8055cd7c6"
    assert witness["quartzcore_uuid"]=="C57B87A6-283C-3588-87EF-145BBEE8E257"
    for lo,hi,digest in WINDOWS:
        assert sha(body[lo-start:hi-start])==digest
    # Exact direct machine words for the critical pointer provenance and snap.
    op=lambda a:struct.unpack_from("<I",body,a-start)[0]
    assert op(0x18a681570)==0x9108a28c and op(0x18a681574)==0xf90123ec
    assert op(0x18a681624)==0xf94123ea and op(0x18a681630)==0x3d800540
    assert op(0x18a681830)==0xf94123e8 and op(0x18a681834)==0xad001103
    rows=[]
    counts={"discovery":0,"held-out":0,"directDivisionDiffers":0,"rescaledEndsDiffers":0}
    for split,rect,step,bypass in cases():
        expected=evaluate(rect,step,bypass)
        bits=[word(v) for v in expected]
        counts[split]+=1
        counts["directDivisionDiffers"]+=bits!=[word(v) for v in evaluate(rect,step,bypass,direct_division=True)]
        counts["rescaledEndsDiffers"]+=bits!=[word(v) for v in evaluate(rect,step,bypass,rescale_ends=True)]
        rows.append("\t".join([split,*[word(v) for v in rect],word(step),str(int(bypass)),*bits]))
    assert counts["directDivisionDiffers"]>0 and counts["rescaledEndsDiffers"]>0
    data=("\n".join(rows)+"\n").encode()
    receipt={
        "target":"25F80 / Apple M2 / G14G",
        "oracleCommit":"db696c3a43f0d1284103e4059c1cfe01ef7ca484",
        "oraclePath":"model/derived_evidence/backdrop_scale_store_census.json",
        "oracleBlob":"8dec488775af6f69f2a6d8a0565da9d1f43038d7",
        "oracleSHA256":sha(raw),
        "captureBodySHA256":sha(body),
        "windows":[{"start":hex(lo),"endExclusive":hex(hi),"sha256":digest} for lo,hi,digest in WINDOWS],
        "cases":counts,
        "vectorsSHA256":sha(data),
        "authority":"Retained instruction-derived local rectangle snap with explicit resolved operands; independent dyadic arithmetic, no fresh native execution.",
        "pointerScope":"Within the selected rectangle accumulation branch, sp+0x240 is assigned x20+0x228, then read at the two earlier unresolved field sites. The stores target a group-owned rectangle, not a direct BackdropBuffer scale slot in this branch. No unrestricted alias/callee proof.",
        "actualNativeSourceResourceJoins":0,
        "statusChanges":0,
    }
    return data,receipt

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--write",action="store_true")
    args=parser.parse_args()
    data,receipt=build()
    if args.write:
        (P/"vectors.tsv").write_bytes(data)
        (P/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
    else:
        assert (P/"vectors.tsv").read_bytes()==data
        assert json.loads((P/"receipt.json").read_text())==receipt
    print(json.dumps(receipt["cases"]))
if __name__=="__main__":
    main()
