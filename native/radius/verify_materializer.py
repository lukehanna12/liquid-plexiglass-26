"""Reconcile public owned-process shape controls with actual native register joins.

No data pointer dereference is added beyond the retained function-identity check.
A case with no completed materializer join is a negative observation, not proof
that no private draw or descriptor exists.
"""
import argparse, collections, hashlib, json, pathlib, struct, subprocess, tempfile
from materializer_cases import cases as mounted_cases
from default_cases import cases as default_cases
from verify import ROUTES
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/"evidence/qualification/native-public-radius-producer"
BODY=ROOT/"evidence/qualification/native-sdf-joins/emit_sdf_bounds_internal.bin"
SHA="69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42"
UUID="C57B87A6-283C-3588-87EF-145BBEE8E257"
# The actual retained instruction immediately preceding each read, where
# applicable, establishes the register's meaning. No source pointer assumed.
INSTRUCTIONS={0x2fc:0xf9400ecc,0x300:0xb9402d88,0x304:0x12000508,
              0x344:0xf940458b,0x350:0xb400012b,0x354:0xbd410164,
              0x358:0x1e242080,0x374:0x394096cb,0x378:0x3708074b,
              0x3e8:0x394096cc,0x3ec:0x370803ac,0x3f4:0xf940256a,
              0x3f8:0xb40005ca,0x38c:0x52affc0e,0x390:0x6b0e01bf,
              0x4b0:0x1e610852,0x4b8:0x1e221006,0x558:0x1e229006}
SOURCES=["native/radius/PublicMaterializer.swift","native/radius/PublicDefaultMaterializer.swift",
         "native/radius/PublicMaterializerTrace.py","native/radius/materializer_cases.py",
         "native/radius/default_cases.py","native/radius/verify_materializer.py"]
GROUPS=[("mounted",mounted_cases,"PublicMaterializer.swift"),("default",default_cases,"PublicDefaultMaterializer.swift")]
def digest(b):return hashlib.sha256(b).hexdigest()
def word64(x):return struct.pack(">d",x).hex()
def word32(x):return struct.pack(">f",x).hex()
def f32(x):return struct.unpack(">f",struct.pack(">f",x))[0]
def double(w):return struct.unpack(">d",bytes.fromhex(w))[0]
def scalar(w):return struct.unpack(">f",bytes.fromhex(w))[0]
def words(v,fn):return ",".join(map(fn,v))
def public_candidate(c,model,appkit):
    kind,requested,_,_,style,_,_,_=c
    if kind==14:route="capsule"
    elif kind in (15,16):
        route="continuous"
        # Public getter is independently retained; the default is 8 on target.
        requested=8 if kind==15 else requested
        assert appkit=={"cornerRadius":requested,"style":0 if style=="regular" else 1}
    else:route=ROUTES[kind]
    b=model["bounds"];d=min(b[2:])
    if route in ("uneven","triangle","equalUneven","circularUneven") or d==0:
        return route,requested,None
    r=0 if route=="rectangle" else d/2 if route in ("capsule","circle","circularCapsule") else min(requested,d/2)
    flags=1 if route=="capsule" or route=="continuous" and requested>0 else 0
    assert word64(r)==word64(model["radius"])
    assert model["curve"]==("continuous" if flags else "circular")
    assert not model["hasContents"] and model["contentsScale"]==1
    return route,requested,(word32(r),flags)
def materialize(r,flags,scale,h):
    k=double("3ff875696e58a32f");c=double("400721e8a7a4b61b");neg=double("bff721e8a7a4b61b")
    scaled=r*scale
    extent=scaled*k if flags else scaled
    blends=[f32(max(0,min(1,f32(v+v)*neg/extent+c))) if flags else 1 for v in h]
    return [*blends,f32(scaled),0],extent
def load(group):
    raw=(DATA/f"{group}.jsonl").read_bytes()
    return raw,[json.loads(x) for x in raw.splitlines()]
def compute():
    b=BODY.read_bytes()
    assert len(b)==2932 and digest(b)==SHA
    for k,v in INSTRUCTIONS.items():assert struct.unpack_from("<I",b,k)[0]==v,(hex(k),hex(v),hex(struct.unpack_from("<I",b,k)[0]))
    rows=[];receipts={};total=collections.Counter()
    for group,generate,_ in GROUPS:
        raw,observations=load(group);cs=list(generate())
        assert len(observations)==2*len(cs)
        counts=collections.Counter()
        for i,c in enumerate(cs):
            a,z=observations[2*i:2*i+2]
            assert a["id"]==z["id"]==i and a["repeat"]==0 and z["repeat"]==1
            assert a["input"]==z["input"]==c
            assert {k:v for k,v in a.items() if k!="repeat"}=={k:v for k,v in z.items() if k!="repeat"}
            for r in (a,z):
                t=r["trace"]
                assert t["uuid"]==UUID and t["state"]==10 and len(r["model"])==1
                model=r["model"][0]
                route,requested,candidate=public_candidate(c,model,r.get("appkit"))
                counts["processes"]+=1
                if not t["rows"]:
                    assert candidate is None,(c,r)
                    counts["no_completed_materializer_join"]+=1
                    continue
                assert len(t["rows"])==1 and candidate is not None
                m=t["rows"][0];raw_word,flags=candidate
                # Each actual native load/branch and materialized result is read
                # within a same-thread occurrence, not reconstructed from model.
                assert m["selection"]==dict(maskedShapeWord=flags,radiusDescriptorPresent=True,
                        rawRadiusWord=raw_word,cacheFlagByte=0,indirectPresent=False),(c,m)
                assert m["shapeFlags"]==flags and m["mode"]==m["modeOut"]==4
                radius=max(scalar(raw_word),scalar("3c23d70a"))
                assert word64(m["radius"])==word64(radius)
                lanes,extent=materialize(radius,flags,m["scale"],m["halfExtents"])
                assert words(lanes,word32)==words(m["lanes"],word32),(c,m,lanes)
                assert word64(extent)==word64(m["extent"]),(c,m,extent)
                counts["mode4_joins"]+=1
                counts["continuous" if flags else "circular"]+=1
                if raw_word=="00000000":counts["zero_raw"]+=1
                if scalar(raw_word)<scalar("3c23d70a"):counts["floor_applied"]+=1
                if scalar(raw_word)>scalar("3c23d70a"):counts["above_floor"]+=1
                rows.append(" ".join([route,words(model["bounds"],word64),word64(requested),raw_word,str(flags),
                         word64(radius),word32(m["scale"]),words(m["halfExtents"],word32),
                         words(m["lanes"],word32),word64(m["extent"])]))
        receipts[group]=dict(cases=len(cs),sha256=digest(raw),counts=dict(counts))
        total.update(counts)
    replay=("\n".join(rows)+"\n").encode()
    receipt=dict(target="25F80 / Apple M2",scope="One public shape per owned inactive renderer process; same-thread executed register joins in observed no-cache explicit-scalar mode-4 route; no universal source or descriptor-writer proof",
                 function_sha256=SHA,uuid=UUID,checked_instructions={hex(k):hex(v) for k,v in INSTRUCTIONS.items()},
                 groups=receipts,counts=dict(total),replay_rows=len(rows),replay_sha256=digest(replay),
                 sources={p:digest((ROOT/p).read_bytes()) for p in SOURCES})
    return receipt,replay
def live(smoke):
    assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
    assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
    with tempfile.TemporaryDirectory(prefix="lp26-public-materializer-") as tmp:
        d=pathlib.Path(tmp)
        for group,generate,source in GROUPS:
            exe=d/group
            subprocess.run(["xcrun","swiftc","-g","-module-name","LP26"+group.title()+"Materializer",
                            "-module-cache-path",str(d/"swift"),"-Xcc","-fmodules-cache-path="+str(d/"clang"),
                            str(ROOT/"native/radius"/source),"-o",str(exe),
                            "-framework","AppKit","-framework","SwiftUI","-framework","QuartzCore","-framework","Metal"],check=True,timeout=90)
            _,retained=load(group)
            selected={"mounted":{0,5,18},"default":{0,6}}[group] if smoke else None
            for r in retained:
                if selected is not None and r["id"] not in selected:continue
                cmd=["xcrun","lldb","-b","-o","breakpoint set -n ready","-o","run","-o",
                     f'script exec(open("{ROOT/"native/radius/PublicMaterializerTrace.py"}").read())',"--",str(exe),*map(str,r["input"])]
                out=subprocess.check_output(cmd,cwd=d,text=True,stderr=subprocess.STDOUT,timeout=45)
                for key,marker in [("model","MODEL "),("trace","TRACE ")]:
                    rows=[json.loads(l[len(marker):]) for l in out.splitlines() if l.startswith(marker)]
                    assert rows==[r[key]],(group,r["id"],key,rows)
                if group=="default":
                    app=[json.loads(l[7:]) for l in out.splitlines() if l.startswith("APPKIT ")]
                    assert app==([] if r["appkit"] is None else [r["appkit"]])
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--write",action="store_true");ap.add_argument("--live",action="store_true");ap.add_argument("--live-smoke",action="store_true");args=ap.parse_args()
    receipt,replay=compute()
    if args.write:
        (DATA/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
        (DATA/"replay.tsv").write_bytes(replay)
    else:
        assert receipt==json.loads((DATA/"receipt.json").read_text())
        assert replay==(DATA/"replay.tsv").read_bytes()
    if args.live or args.live_smoke:live(args.live_smoke and not args.live)
    print(json.dumps(receipt))
if __name__=="__main__":main()
