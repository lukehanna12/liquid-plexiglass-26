"""Verify retained static floor bytes; --live repeats reads in two owned processes."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
RECEIPT = ROOT / "evidence/qualification/native-sdf-floor/receipt.json"
BODY = ROOT / "evidence/qualification/native-sdf-joins/emit_sdf_bounds_internal.bin"
SHA = "69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42"
UUID = "C57B87A6-283C-3588-87EF-145BBEE8E257"
SPECS = [(840,1144,0x12c,4,10),(844,1064,0x350,8,9)]
LLDB = r'''
import lldb,hashlib,struct,json
T=lldb.debugger.GetSelectedTarget(); P=T.GetProcess()
C=T.FindFunctions('CA::OGL::emit_sdf_bounds_internal',lldb.eFunctionNameTypeAuto)
assert C.GetSize()==1
a=C.GetContextAtIndex(0).GetSymbol().GetStartAddress()
v=a.GetLoadAddress(T); e=lldb.SBError(); b=P.ReadMemory(v,2932,e)
assert e.Success() and hashlib.sha256(b).hexdigest()==SHA
rows=[]
for i,j,k,n,rd in SPECS:
 w=struct.unpack_from('<I',b,i)[0]; l=struct.unpack_from('<I',b,j)[0]
 assert w&0x9f000000==0x90000000 and w&31==rd
 assert (l>>5)&31==rd and ((l>>10)&4095)*n==k
 imm=((w>>5)&0x7ffff)<<2|((w>>29)&3)
 if imm&(1<<20): imm-=1<<21
 addr=((v+i)&~4095)+(imm<<12)+k
 data=P.ReadMemory(addr,n,e); assert e.Success() and len(data)==n
 rows.append(dict(adrp_offset=i,adrp_word=hex(w),load_offset=j,load_word=hex(l),
                  static_address_relative_to_function=addr-v,bytes_le=data.hex()))
print('RECEIPT '+json.dumps(dict(uuid=a.GetModule().GetUUIDString(),
      function_sha256=hashlib.sha256(b).hexdigest(),rows=rows),sort_keys=True))
'''
def verify(record):
    b = BODY.read_bytes()
    assert len(b)==2932 and hashlib.sha256(b).hexdigest()==SHA
    assert record["build"]=="25F80" and record["chip"]=="Apple M2"
    assert len(record["runs"])==2 and record["runs"][0]==record["runs"][1]
    for run in record["runs"]:
        assert run["uuid"]==UUID and run["function_sha256"]==SHA
        assert len(run["rows"])==2
        for row,(i,j,k,n,rd),expected in zip(run["rows"],SPECS,["0ad7233c","00000040e17a843f"]):
            w,l=struct.unpack_from("<I",b,i)[0],struct.unpack_from("<I",b,j)[0]
            assert row["adrp_offset"]==i and row["load_offset"]==j
            assert row["adrp_word"]==hex(w) and row["load_word"]==hex(l)
            assert w&0x9f000000==0x90000000 and w&31==rd
            assert (l>>5)&31==rd and ((l>>10)&4095)*n==k
            imm=((w>>5)&0x7ffff)<<2|((w>>29)&3)
            if imm&(1<<20): imm-=1<<21
            assert row["static_address_relative_to_function"]==((0xbd8+i)&~4095)+(imm<<12)+k-0xbd8
            assert row["bytes_le"]==expected
    assert struct.unpack("<f",bytes.fromhex("0ad7233c"))[0]==struct.unpack("<d",bytes.fromhex("00000040e17a843f"))[0]
def live():
    assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
    assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
    with tempfile.TemporaryDirectory(prefix="lp26-sdf-floor-") as tmp:
        p=Path(tmp)
        (p/"probe.c").write_text('#include <dlfcn.h>\n__attribute__((noinline)) void ready(void){__asm__ volatile("");}\nint main(void){if(!dlopen("/System/Library/Frameworks/QuartzCore.framework/QuartzCore",RTLD_NOW))return 1;ready();return 0;}\n')
        (p/"inspect.py").write_text(f"SHA={SHA!r}\nSPECS={SPECS!r}\n"+LLDB)
        subprocess.run(["clang","-g","probe.c","-o","probe"],cwd=p,check=True)
        runs=[]
        for _ in range(2):
            out=subprocess.check_output(["xcrun","lldb","-b","-o","breakpoint set -n ready","-o","run","-o",'script exec(open("inspect.py").read())',"./probe"],cwd=p,text=True,stderr=subprocess.STDOUT,timeout=30)
            rows=[line.removeprefix("RECEIPT ") for line in out.splitlines() if line.startswith("RECEIPT ")]
            assert len(rows)==1,out
            runs.append(json.loads(rows[0]))
        return {"build":"25F80","chip":"Apple M2","runs":runs}
if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--live",action="store_true")
    args=ap.parse_args()
    retained=json.loads(RECEIPT.read_text())
    verify(retained)
    if args.live:
        observed=live(); verify(observed); assert observed==retained
    print(json.dumps({"static_words":2,"independent_runs":2,"live":args.live,"floor_f32":"0x3c23d70a","floor_f64":"0x3f847ae140000000"}))
