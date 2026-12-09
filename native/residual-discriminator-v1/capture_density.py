"""Reproduce density discriminator in a fresh explicit output directory."""
import pathlib,subprocess,os,json,gzip,hashlib,sys,collections,shutil,argparse
from pathlib import Path
R=Path(__file__).resolve().parents[2]
BASE='b60af6dceeb1721bf04e7f02b5d3e310928e86a5'
def check(args):
 r=subprocess.run(args,capture_output=True,text=True,env=dict(os.environ,PYTHONDONTWRITEBYTECODE='1'))
 print(str(args)[:200],r.returncode,r.stdout[-700:],r.stderr[-2000:],flush=True)
 assert r.returncode==0
def run(W):
 W.mkdir(parents=True,exist_ok=False)
 sys.path.insert(0,str(R/'native/spatial-frame-v1'))
 import density as D,feedback as F
 cs,ms,src=D.cases();assert cs==json.loads((D.E/'cases.json').read_text())
 root=W/'input';root.mkdir()
 for c in cs:
  n=c['sources'][0];p=root/n;p.mkdir(exist_ok=True)
  for i,v in enumerate(F.predict(ms[n],src[n+'.bin'])):(p/f'level-{i}.bin').write_bytes(F.raw(v))
 (W/'cases.json').write_text(json.dumps(cs,separators=(',',':')))
 cap=R/'native/spatial-frame-v1'
 shutil.copyfile(Path(__file__).with_name('Discriminator.swift'),W/'main.swift')
 check(['clang','-O2','-fobjc-arc','-c',str(cap/'Capture.m'),'-o',str(W/'capture.o')])
 check(['swiftc','-O','-module-cache-path',str(W/'swift-cache'),'-import-objc-header',str(cap/'Capture.h'),str(W/'main.swift'),str(W/'capture.o'),'-framework','Metal','-o',str(W/'probe')])
 for rep in ('a','b'):check([str(W/'probe'),str(W/'cases.json'),str(root),str(W/rep)])
 historical=json.loads(gzip.decompress((D.E/'readbacks.json.gz').read_bytes()))
 counts=collections.Counter();detail=[];blobs={};records=[]
 def stash(b):h=hashlib.sha256(b).hexdigest();blobs[h]=b.hex();return h
 for c,(name,stages,captures) in zip(cs,historical,strict=True):
  assert name==c['name'];width,height=c['width'],c['height'];prev=c['initial'];pred,pcap=F.expected(c,ms,src);source=c['sources'][0];original=F.predict(ms[source],src[source+'.bin']);row=dict(name=name,stages=[])
  for i,st in enumerate(c['stages']):
   def get(n):
    a,b=[(W/rep/name/n).read_bytes() for rep in ('a','b')];assert a==b,(name,n);return a
   b=get(f'stage-{i}.bin');assert b.hex()==stages[i],(name,i)
   actual=F.words(b);rr=dict(stage=i,output=stash(b));row['stages'].append(rr)
   if 'captureBase' in st:
    vals=[get(f'capture-{i}-{k}.bin') for k in range(3)]
    assert [x.hex() for x in vals]==captures[str(i)]
    rr['capture']=[stash(x) for x in vals]
    levels=[F.words(x) for x in vals]
   else:levels=original
   if st['kind'] in ('background','foreground'):
    raw=get(f'fragment-{i}.bin');rr['fragment']=stash(raw);fr=F.words(raw)
    a,b,w,h=st['scissor']
    for y in range(b,b+h):
     for x in range(a,a+w):
      j=(y*width+x)*4;dst=prev[j:j+4];observed=fr[j:j+4]
      d,nx,ny=F.field(st,x,width);fw=F.h(abs(F.field(st,x^1,width)[0]-d))
      if st['kind']=='foreground':
       p=[.375+(x+.5)/(4*width),.4375+(y+.5)/(8*height),nx,ny,d,F.f(abs(F.field(st,x^1,width)[0]-d)),1.]
       calc=list(map(F.word,F.fg.evaluate(st,levels[0],p,sampler=lambda src,uv:F.sample([src],uv,0))))
      else:
       v=st['vertices'];rawx=F.f(v[4]+(v[12]-v[4])*(x+.5)/width-24);cov=F.h(F.sat(F.f(.5+F.h(-d/max(fw,F.bg.EPS)))));n=[nx,ny]
       if st['prefix'][2]<0:d,cov,n=0,0,[0,0]
       p=[[.375+(x+.5)/(4*width),.4375+(y+.5)/(8*height)],n,d,cov,F.bg.distance(F.f(rawx+F.bg.decoded(st)[0](64)))]
       calc=list(map(F.word,F.bg.evaluate(st,levels,p,'float','fused','fused','alpha-first',sampler=F.sample)))
      rebuilt=F.blend(observed,dst,'over','resolved');conditional=F.blend(calc,dst,'over','resolved');out=actual[j:j+4]
      counts['fragmentWords']+=4;counts['blendWords']+=4
      counts['fragmentResiduals']+=sum(u!=v for u,v in zip(observed,calc));counts['blendResiduals']+=sum(u!=v for u,v in zip(out,rebuilt))
      counts['conditionalResiduals']+=sum(u!=v for u,v in zip(out,conditional))
      if observed!=calc or rebuilt!=out:
       detail.append(dict(name=name,stage=i,x=x,y=y,kind=st['kind'],point=p,fragment=observed,predicted=calc,destination=dst,native=out,blendFromNative=rebuilt,blendFromPredicted=conditional))
   prev=actual
  records.append(row)
 result=dict(base=BASE,counts=dict(counts),detail=detail,records=records,blobs=blobs,scope='Two repeat-exact owned draws, identical historical original blended outputs and recaptures, separate disabled-blend target using the same explicit source and geometry; conditional blend replay is diagnostic, not unconditional prediction.')
 (W/'density-discriminator.json.gz').write_bytes(gzip.compress(json.dumps(result,separators=(',',':'),sort_keys=True).encode(),mtime=0))
 print(json.dumps(dict(counts=counts,detail=detail[:35],detailCount=len(detail),blobs=len(blobs)),separators=(',',':')),flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('output',type=Path);a=p.parse_args();run(a.output.resolve())
