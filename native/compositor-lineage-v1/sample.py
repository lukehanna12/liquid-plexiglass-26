"""Direct sampling of actual same-frame retained mip source words.
Reuse the Pass 12 signed half alignment, with independently chosen UV/LOD."""
import collections,gzip,hashlib,json,math,random,struct,sys
from pathlib import Path
from verify_descriptors import E,ROOT,CASES
sys.path.insert(0,str(ROOT/'native/source-v1'))
from arithmetic import axis,weights,f32,half
def sha(b):return hashlib.sha256(b).hexdigest()
def rows():
 result=[];rejected=[];raws={}
 for c in CASES:
  n=c['name'];d=json.loads(gzip.decompress((E/(n+'-descriptors.json.gz')).read_bytes()))
  idx=json.loads((E/(n+'-texture-index.json')).read_text());raw=gzip.decompress((E/(n+'-texture-words.bin.gz')).read_bytes())
  for mode in ('snap','repeat'):
   a=d[mode];groups={}
   for x in a['events']:
    if x['event']=='snapshot' and x['kind']=='compute-destination':groups.setdefault(x['enc'],[]).append(x)
   for enc,ls in groups.items():
    ls.sort(key=lambda x:x['level']);w,h=ls[0]['width'],ls[0]['height']
    name=f'{n}-{mode}-{enc}'
    hs=[a['snapshots'][x['file']] for x in ls]
    b=[raw[idx[k][0]:sum(idx[k])] for k in hs];assert all(sha(v)==k for v,k in zip(b,hs))
    ws=[list(struct.unpack('<'+str(len(v)//2)+'H',v)) for v in b]
    if not all(all((x&0x7c00)!=0x7c00 and (j%4!=3 or x<=0x3c00 or x==0x8000) for j,x in enumerate(t)) for t in ws):
     rejected.append(dict(name=name,reason='nonfinite or nonunit-alpha captured storage outside finite source contract'));continue
    rng=random.Random(int(sha(name.encode())[:16],16));points=[]
    for j in range(96):
     u=(rng.randrange(-256,1280))/1024;v=(rng.randrange(-256,1280))/1024;z=[0,1/64,63/64,1,1.5,len(ls)-1,len(ls),-1][j%8]
     points.append([u,v,z])
    paths=[k+'.bin' for k in hs]
    for path,x in zip(paths,b):raws[path]=x
    result.append(dict(name=name,width=w,height=h,levels=paths,points=points,scene=n,mode=mode,encoder=enc))
 return result,rejected,raws
def align(ls,u,v,level,r,c):
 w,h,src=ls[level];x,X,p=axis(u,w);y,Y,q=axis(v,h);terms=[]
 for xx,yy,k in zip([x,X,x,X],[y,y,Y,Y],weights(p,q,r)):
  word=src[(yy*w+xx)*4+c];e=(word>>10)&31;m=(word&1023)+(1024 if e else 0);s=e-25 if e else -24
  if m and k:terms.append((m*k,s,s+m.bit_length()+k.bit_length()-18,word&0x8000))
 if not terms:return 0,-128
 exp=max(t[2] for t in terms)
 return sum((-1 if sign else 1)*(v<<(s+1-exp) if s+1>=exp else v>>(exp-s-1)) for v,s,_,sign in terms),exp
def sample(ls,u,v,lod,c):
 q=math.floor(half(max(0,min(len(ls)-1,f32(lod))))*64);a,r=divmod(q,64);b=min(a+1,len(ls)-1)
 x,e=align(ls,u,v,a,64-r,c);y,z=align(ls,u,v,b,r,c);exp=max(e,z)
 def rebase(v,e):return (-1 if v<0 else 1)*(abs(v)>>(exp-e))
 s=rebase(x,e)+rebase(y,z)
 if not s:return 0
 sign=0x8000 if s<0 else 0;m=abs(s);e=m.bit_length()-1+exp-17
 sh=max(e,-14)-10-(exp-17);sig=(m+(1<<(sh-1)))>>sh if sh>0 else m<<(-sh)
 if not sig:return 0
 val=math.ldexp(sig,max(e,-14)-10)
 return struct.unpack('<H',struct.pack('<e',-val if sign else val))[0]
def run():
 cs,rejected,raws=rows()
 print('finite captured mip chains',len(cs),'rejected',len(rejected))
 if '--build' in sys.argv:
  p=Path(sys.argv[-1]);p.mkdir(exist_ok=True)
  for k,b in raws.items():(p/k).write_bytes(b)
  (E/'sample-cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n')
  return
 assert cs==json.loads((E/'sample-cases.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-2:]));native=[]
  for c in cs:
   a,b=[(p/(c['name']+'.bin')).read_bytes() for p in roots];assert a==b and len(a)==len(c['points'])*8
   native.append([c['name'],a.hex()])
  (E/'sample-readbacks.json.gz').write_bytes(gzip.compress(json.dumps(native,separators=(',',':')).encode(),mtime=0))
 native=json.loads(gzip.decompress((E/'sample-readbacks.json.gz').read_bytes()))
 stats=collections.Counter();res=[];lines=[]
 for c,(name,blob) in zip(cs,native,strict=True):
  assert name==c['name']
  ls=[(max(1,c['width']>>i),max(1,c['height']>>i),list(struct.unpack('<'+str(len(raws[k])//2)+'H',raws[k]))) for i,k in enumerate(c['levels'])]
  lines.append(['C',name,c['width'],c['height'],','.join(c['levels'])])
  for p,want in zip(c['points'],struct.iter_unpack('<4H',bytes.fromhex(blob)),strict=True):
   got=[sample(ls,*p,k) for k in range(4)];stats['words']+=4;stats['exact']+=sum(x==y for x,y in zip(got,want))
   if got!=list(want):res.append([name,p,got,want])
   lines.append(['P',*p,*want])
 data=''.join('\t'.join(map(str,x))+'\n' for x in lines).encode()
 r=dict(cases=len(cs),rejected=rejected,stats=dict(stats),residuals=res,fixtureSHA256=sha(data),scope='Fresh native Metal sample of actual captured mip words, explicit independent UV/LOD, linear/trilinear clamp. Not original draw interpolation or proof of bound sampler use.')
 if '--capture' in sys.argv:
  (E/'sample-receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n')
  if not res:(E/'sample-runtime.tsv').write_bytes(data)
 else:
  assert json.loads((E/'sample-receipt.json').read_text())==r
  if not res:assert (E/'sample-runtime.tsv').read_bytes()==data
 print(r['stats'],'residual points',len(res),res[:3])
if __name__=='__main__':run()
