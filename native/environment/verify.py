"""Pinned owned environment and RGB/HDR replay; never infer unobserved state."""
import argparse,collections,gzip,hashlib,json,os,struct,subprocess,tempfile
from pathlib import Path
from color_cases import cases as color_cases,fw,dw
from mounted_cases import cases as mounted_cases
from retained_cases import cases as retained_cases
from power_interval import *
import recapture
from settled_sources import source as settled_source
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
DATA=ROOT/"evidence/qualification/native-environment"
FIELDS=("inputInnerRefractionAmount","inputInnerRefractionHeight","inputBleedAmount","inputBleedHeight","inputShadowAmount","inputShadowHeight","inputBlurRadius","inputRefractionDistance0","inputRefractionDistance1")
def sha(b):return hashlib.sha256(b).hexdigest()
def fmt(x):return f"{x:08x}"
def csv(x):return ",".join(map(fmt,x))
def d64(x):return struct.pack(">d",x).hex()
def words(s):return [int(x,16) for x in s]
def contains(v,r):return key(r[0])<=key(v)<=key(r[1])
def flat(rs):return csv([x for r in rs for x in r])
def filter_inputs(q):
 fs=[f["inputs"] for g in q["graph"] for f in g["filters"] if f["type"]=="glassBackground"]
 assert len(fs)==1
 return fs[0]
def verify():
 receipt=json.loads((DATA/"receipt.json").read_text())
 assert receipt["target"]=="25F80 / Apple M2 / arm64"
 assert receipt["scope"]=="owned inactive model-layer and public value controls; not private selection, GPU execution or display lineage"
 for p,h in receipt["sources"].items():assert sha((ROOT/p).read_bytes())==h,p
 assert sha((ROOT/"evidence/qualification/native-color-resolution/receipt.json").read_bytes())==receipt["retainedColorReceiptSHA256"]
 color_input="".join(str(sp)+" "+" ".join(f"{dw(x):016x}" for x in v)+"\n" for _,sp,v in color_cases()).encode()
 mounted_input="".join(" ".join(map(str,[i,p,*v]))+"\n" for i,p,v in mounted_cases()).encode()
 retained_input="".join(f"{fw(x):08x} 4019999a\n" for x,_,_ in retained_cases()).encode()
 assert {k:sha(v) for k,v in (("colors",color_input),("mounted",mounted_input),("retained",retained_input))}==receipt["inputs"]
 batches={}
 for name,r in receipt["batches"].items():
  b=gzip.decompress((DATA/r["path"]).read_bytes())
  assert sha(b)==r["rawSHA256"] and len(b.splitlines())==r["lines"],name
  assert r["replicates"]==2
  batches[name]=b
 recapture.verify(batches)
 counts=collections.Counter();powers={};replay=[]
 def pow_check(w,e,n):
  c=rounded_power(w,e)
  assert abs(c-n)<=1,(fmt(w),fmt(e),fmt(c),fmt(n))
  k=(w,e)
  assert k not in powers or powers[k]==(c,n)
  powers[k]=(c,n)
  counts["powerResults"]+=1;counts["mathematicalNearestEven"]+=c==n
 retained=list(retained_cases());raw=batches["retained"].decode().splitlines()
 assert len(retained)==len(raw)==23751
 for (x,a,b),w in zip(retained,raw):
  n=int(w,16);assert n|(a&0x80000000)==b;pow_check(fw(x),0x4019999a,n)
 cases=list(color_cases());raw=batches["colors"].decode().splitlines()
 assert len(cases)==len(raw)==11928
 for (phase,sp,v),line in zip(cases,raw):
  o=line.split();assert len(o)==28
  rgba=list(map(fw,v[:4]));a=rgba[3];correct=words(o[14:17])
  for x,y in zip(rgba[:3],correct):
   base=transfer_base(x)
   if base is not None:
    pow_check(base,0x4019999a,y&0x7fffffff)
    assert (x^y)&0x80000000==0
   else:assert fmul(x,0x3d9e8391)==y
  rgb=words(o[:3])
  expected=rgba[:3] if sp==1 else correct if sp==0 else matrix_words(correct,P3)
  assert rgb==expected,(phase,sp,rgba,rgb,expected)
  assert o[4]=="nil" and int(o[3],16)==a
  h=words(o[5:10])
  alpha=fmul(fmul(a,fw(v[4])),fw(v[5]))
  assert h[:3]==rgb and h[3]==alpha and h[4]==fw(v[7])
  lms=words(o[17:20]);roots=words(o[20:23])
  assert matrix_words(rgb,LMS)==lms
  for x,y in zip(lms,roots):
   pow_check(x&0x7fffffff,0x3eaaaaab,y&0x7fffffff)
   assert (x^y)&0x80000000==0
  enc=[fmul(fmul(w,alpha),0x43000000) for w in roots]+[fmul(alpha,0x43000000),h[4]]
  assert enc==words(o[23:28])==list(struct.unpack("<5I",bytes.fromhex(o[10])))
  cr=color_range(sp,rgba)
  direct=hdr_range([(w,w) for w in rgb],alpha)
  composed=hdr_range(cr,alpha)
  assert all(contains(w,r) for w,r in zip(rgb,cr))
  assert all(contains(w,r) for w,r in zip(enc,direct))
  assert all(contains(w,r) for w,r in zip(enc,composed))
  replay.append("C "+" ".join([str(sp),csv(rgba),csv([fw(v[4]),fw(v[5])]),fmt(h[4]),csv(h[:4]),csv(enc),flat(cr),flat(direct),flat(composed),csv(correct)]))
  counts["colorContexts"]+=1;counts["phase:"+phase]+=1
  counts["nativeHDRFields"]+=5;counts["modifierFields"]+=5
  if sp==2:counts["matrixFields"]+=3
 for (w,e),(c,n) in sorted(powers.items()):
  replay.append("P "+" ".join(map(fmt,[w,e,c,n])))
 counts["uniquePowerArguments"]=len(powers)
 # Full paired context identity: retain observed effective values, not merely requests.
 mounted=list(map(json.loads,batches["mounted"].splitlines()))
 expected=mounted_cases()
 assert len(mounted)==len(expected)==192
 for (i,phase,v),q in zip(expected,mounted):
  assert q["id"]==i and q["phase"]==phase
  e=q["environment"];actual=q["actual"]
  assert not actual["appActive"] and not actual["key"] and not actual["main"] and actual["visible"]
  assert not e["focused"] and not e["appearsActive"]
  assert (e["scheme"],e["rtl"],e["enabled"],e["scale"],e["legibility"],e["scene"],e["accessibility"])==(v[2],bool(v[3]),bool(v[4]),v[5],"Optional(SwiftUI.LegibilityWeight."+("bold" if v[6] else "regular")+")","inactive" if v[8] else "background",bool(v[9]))
  assert e["pixelLength"]==1/e["scale"]
  # The named high-contrast request did not actually produce high contrast.
  assert e["contrast"]=="standard"
  assert actual["appearance"]==("NSAppearanceNameDarkAqua" if v[0] in ("dark","highDark") else "NSAppearanceNameAqua")
  assert e["colors"]["explicit"]==["3e800000","3f000000","3f400000","3f000000","nil"]
  fs=filter_inputs(q);assert len(fs)==55
  style=v[1];s=e["scale"];rect=[80.,56.,120.,48.]
  # Reuse independent retained arithmetic, do not infer scale from backingScale.
  regular=style=="regular"
  d=48.;values=[max(-60,(-.8 if regular else -1)*d),min(20,(.25 if regular else .36)*d),.35*d if regular else 0.,.35*d if regular else 0.,min(75,.625*d),.4*d,2. if regular else 5.,-1.,1/s-1]
  assert [d64(fs[k]) for k in FIELDS]==list(map(d64,values))
  bounds=next(g["model"]["bounds"] for g in q["graph"] if g["class"]=="CABackdropLayer")
  assert bounds==[0,0,120,48]
  replay.append("G "+" ".join([style,d64(s),",".join(map(d64,rect)),",".join(map(d64,values)),",".join(map(d64,bounds[2:]))]))
  counts["mountedContexts"]+=1;counts["mountedFilterFields"]+=len(FIELDS)
 for j,name in enumerate(("rtl","enabled","scale","bold","interactive","scene","accessibility"),1):
  pairs=[(mounted[i],mounted[i+j]) for i in range(0,128,8)]
  n=sum(a["graph"]==b["graph"] for a,b in pairs)
  assert n==(0 if name=="scale" else 16),(name,n)
  counts["singleVariablePairs:"+name]=len(pairs)
  for a,b in pairs:
   x,y=filter_inputs(a),filter_inputs(b)
   assert [k for k in x if x[k]!=y[k]]==(["inputRefractionDistance1"] if name=="scale" else [])
 # AppKit public descriptor readback, explicit scoped drawing appearance and graph.
 appkit=list(map(json.loads,batches["appkit"].splitlines()))
 assert len(appkit)==64
 for i,q in enumerate(appkit):
  assert q["id"]==i
  scheme,style,j=i//32,(i//16)%2,i%16
  assert (q["scheme"],q["style"],q["i"])==(scheme,style,j)
  d=q["descriptor"];a=q["actual"]
  assert not a["appActive"] and not a["key"] and not a["main"] and a["visible"]
  assert d=={"style":style,"radius":21 if j&4 else 8,"rtl":bool(j&1),"enabled":not bool(j&2),"contentIdentity":True,"tintPresent":bool(j&8)}
  assert a["contrastMatch"]==a["viewAppearance"]==q["palette"]["drawingAppearance"]==("NSAppearanceNameDarkAqua" if scheme else "NSAppearanceNameAqua")
  assert q["availability"]==["NSAppearanceNameAqua","NSAppearanceNameDarkAqua","NSAppearanceNameAqua","NSAppearanceNameDarkAqua"]
  fs=filter_inputs(q);regular=style==0;s=a["backingScale"]
  assert s==2
  values=[max(-60,(-.8 if regular else -1)*48),min(20,(.25 if regular else .36)*48),.35*48 if regular else 0.,.35*48 if regular else 0.,min(75,.625*48),.4*48,2. if regular else 5.,-1.,1/s-1]
  assert [d64(fs[k]) for k in FIELDS]==list(map(d64,values))
  assert (q["palette"]["tint"] is not None)==bool(j&8)
  # Tint adds an actual filter node; actual tint matrix hue is not inferred.
  filters=[f for g in q["graph"] for f in g["filters"]]
  assert len(filters)==(6 if j&8 else 5)
  replay.append("G "+" ".join(["regular" if regular else "clear",d64(s),",".join(map(d64,[80.,56.,120.,48.])),",".join(map(d64,values)),",".join(map(d64,[120.,48.]))]))
  counts["appkitContexts"]+=1;counts["appkitFilterFields"]+=len(FIELDS)
 assert dict(counts)==receipt["counts"],(dict(counts),receipt["counts"])
 return batches,replay,counts

def main():
 p=argparse.ArgumentParser();p.add_argument("--live",action="store_true");p.add_argument("--strict-full-graph",action="store_true");p.add_argument("--reference-only",action="store_true")
 args=p.parse_args()
 assert not args.strict_full_graph or args.live
 batches,replay,counts=verify()
 with tempfile.TemporaryDirectory(prefix="lp26-env-") as temp:
  path=Path(temp);table=path/"replay.tsv";table.write_text("\n".join(replay)+"\n")
  if args.live:
   assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
   assert subprocess.check_output(["sw_vers","-productVersion"],text=True).strip()=="26.5.1"
   assert subprocess.check_output(["uname","-m"],text=True).strip()=="arm64"
   assert "Apple M2" in subprocess.check_output(["system_profiler","SPHardwareDataType"],text=True)
   color_input="".join(str(sp)+" "+" ".join(f"{dw(x):016x}" for x in v)+"\n" for _,sp,v in color_cases()).encode()
   mounted_input="".join(" ".join(map(str,[i,p,*v]))+"\n" for i,p,v in mounted_cases()).encode()
   retained_input="".join(f"{fw(x):08x} 4019999a\n" for x,_,_ in retained_cases()).encode()
   for name,source,inputs in (("colors","ColorBoundary.swift",color_input),("mounted","MountedEnvironment.swift",mounted_input),("appkit","AppKitEnvironment.swift",b""),("retained","OwnedPow.c",retained_input)):
    exe=path/name
    if source.endswith(".swift"):
     src=HERE/source
     if name in ("mounted","appkit"):
      src=path/(name+".swift");src.write_text(settled_source(source))
     cmd=["swiftc","-O","-module-name",name,"-module-cache-path",str(path/"swift-cache"),str(src),"-o",str(exe)]
    else:cmd=["clang","-O2","-ffp-contract=off","-fno-fast-math",str(HERE/source),"-o",str(exe)]
    subprocess.run(cmd,check=True)
    for replicate in range(2):
     r=subprocess.run([str(exe)],input=inputs,capture_output=True,check=True)
     if name in ("mounted","appkit"):
      stats=recapture.compare(name,batches[name],r.stdout,strict=args.strict_full_graph)
      print(json.dumps({"liveRepeat":name,"replicate":replicate+1,"scope":"exact admitted fields; named automatic material residuals not qualified",**stats},sort_keys=True),flush=True)
     else:assert r.stdout==batches[name],name
  if not args.reference_only:
   env=dict(os.environ,LP_ENVIRONMENT_CASES=str(table),LP_ENVIRONMENT_NATIVE="1" if args.live else "0")
   subprocess.run(["node","--test","tests/native-environment.test.mjs"],cwd=ROOT,env=env,check=True)
   subprocess.run(["cargo","test","--test","native_environment"],cwd=ROOT,env=env,check=True)
 print(json.dumps(dict(counts),sort_keys=True))
if __name__=="__main__":main()
