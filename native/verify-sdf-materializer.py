"""Verify exact native CPU lane materialization receipts and optionally re-observe them."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[1]
DIR=ROOT/"evidence/qualification/native-sdf-materializer"
SOURCE=ROOT/"native/sdf-materializer"
BODY=ROOT/"evidence/qualification/native-sdf-joins/emit_sdf_bounds_internal.bin"
SHA="69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42"
UUID="C57B87A6-283C-3588-87EF-145BBEE8E257"

def check(record):
    body=BODY.read_bytes()
    assert hashlib.sha256(body).hexdigest()==record["function_sha256"]==SHA
    assert record["build"]=="25F80" and record["chip"]=="Apple M2"
    assert record["sources"]=={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(SOURCE.iterdir())}
    assert len(record["static_runs"])==2 and record["static_runs"][0]==record["static_runs"][1]
    for run in record["static_runs"]:
        assert len(run)==2
        for row,(i,j) in zip(run,[(1220,1224),(1388,1392)]):
            w,l=struct.unpack_from("<I",body,i)[0],struct.unpack_from("<I",body,j)[0]
            assert row["adrp_offset"]==i and row["load_offset"]==j
            assert row["adrp_word"]==hex(w) and row["load_word"]==hex(l)
            assert w&0x9f000000==0x90000000 and w&31==8 and (l>>5)&31==8
            imm=((w>>5)&0x7ffff)<<2|((w>>29)&3)
            if imm&(1<<20):imm-=1<<21
            assert row["static_address_relative_to_function"]==((0xbd8+i)&~4095)+(imm<<12)+((l>>10)&4095)*8-0xbd8
            assert row["bytes_le"]=="2fa3586e6975f83f" and struct.unpack("<d",bytes.fromhex(row["bytes_le"]))[0]==row["value"]
    for i,expected in [(1240,0xbff721e8a7a4b61b),(1272,0x400721e8a7a4b61b)]:
        n=0
        for k in range(4):
            w=struct.unpack_from("<I",body,i+4*k)[0]
            assert w&31==8 and w&0xff800000==(0xd2800000 if k==0 else 0xf2800000)
            n|=((w>>5)&0xffff)<<(((w>>21)&3)*16)
        assert n==expected
    def h32(v):return struct.pack("<f",v).hex()
    def h64(v):return struct.pack("<d",v).hex()
    lines=[]
    assert set(record["runs"])=={"base","asymmetric"}
    for group,mode,n in [("base",4,4),("asymmetric",5,8)]:
        runs=record["runs"][group]
        assert len(runs)==2 and runs[0]==runs[1]
        for run in runs:
            assert run["uuid"]==UUID and run["state"]==10 and len(run["rows"])==n
            assert {r["shapeFlags"] for r in run["rows"]}=={0,1}
            for r in run["rows"]:
                assert r["mode"]==r["modeOut"]==mode
                raw=[r["radius"],0,0,0] if mode==4 else r["normalized"]
                lines.append(" ".join(map(str,[mode,r["shapeFlags"],h32(r["scale"]),*[h32(v) for v in r["halfExtents"]],*[h64(v) for v in raw],*[h32(v) for v in r["lanes"]],h64(r["extent"])])))
    assert len(lines)==24 and (DIR/"words.txt").read_text()=="\n".join(lines)+"\n"

def live(record):
    assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
    assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
    with tempfile.TemporaryDirectory(prefix="lp26-sdf-materializer-") as tmp:
        p=Path(tmp)
        for f in SOURCE.iterdir():shutil.copyfile(f,p/f.name)
        subprocess.run(["clang","-c","corners.m","-o","corners.o"],cwd=p,check=True)
        subprocess.run(["xcrun","swiftc","-g","-module-cache-path",str(p/"module-cache"),"-import-objc-header","corners.h","Probe.swift","corners.o","-o","probe","-framework","AppKit","-framework","SwiftUI","-framework","QuartzCore","-framework","Metal"],cwd=p,check=True,timeout=120)
        def run(script,marker,args):
            out=subprocess.check_output(["xcrun","lldb","-b","-o","breakpoint set -n ready","-o","run","-o",f'script exec(open("{script}").read())',"--","./probe",*args],cwd=p,text=True,stderr=subprocess.STDOUT,timeout=45)
            return [json.loads(line[len(marker):]) for line in out.splitlines() if line.startswith(marker)]
        for expected in record["static_runs"]:
            assert run("static.py","STATIC ",[])==expected
        for group,runs in record["runs"].items():
            for expected in runs:
                assert run("trace.py","TRACE ",["--asymmetric"] if group=="asymmetric" else [])==[expected]

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--live",action="store_true")
    args=p.parse_args();record=json.loads((DIR/"receipt.json").read_text())
    check(record)
    if args.live:live(record)
    print(json.dumps({"rows":24,"float32_lanes":96,"float64_extents":24,"static_words":1,"live":args.live}))
