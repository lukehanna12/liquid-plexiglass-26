"""Independent finite candidate replay of owned background operators.
Keep residuals. No coefficients or geometry fitted to observations.
"""
import collections,gzip,itertools,json,math,pathlib,struct,sys
from cases import DATA,build_cases,source,COLORS
def h(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def word(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def val(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def sat(x):return min(1,max(0,x))
EPS=val(0x068e)
POLY=[val(v) for v in (0x1a0d,0xa869,0x3162,0xb87c,0x3800)]
LUMA=[val(v) for v in (0x32cd,0x39b9,0x2c9d)]
def distance(d):
 k=f(4*1.5286649465560913)
 n=max(0,f(f(d+k)/k));q=max(0,f(f(n*1.5286649465560913)-.5286650061607361))
 norm=h(f(f(f(q*.6541655659675598)+.3458344340324402)-1))
 return h(h(min(0,f(d+4)))+h(f(k*norm)))
def capture(a,b):
 rows=[]
 for c in build_cases():
  x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
  assert len(x)==2048 and x==y,c['name']
  rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
 (DATA/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def point(c,x):
 v=c['vertices']
 def raw(i):return f(v[4]+(v[12]-v[4])*(i+.5)/64-24)
 sd=distance(raw(x))
 w=h(abs(distance(raw(x//2*2+1))-distance(raw(x//2*2))))
 cov=h(sat(f(.5+h(-sd/max(w,EPS)))))
 if c['prefix'][2]<0:sd,cov=0,0
 return raw(x),sd,cov
def decoded(c):
 b=bytes.fromhex(c['uniform'])
 return (lambda k:struct.unpack_from('<f',b,48+k)[0]),(lambda k:struct.unpack_from('<e',b,48+k)[0])
def evaluate(c,x,dot_order='full',mix_order='known',holding_order='literal',shadow_order='literal',bleed_order='literal'):
 ff,hh=decoded(c)
 raw,d,cov=point(c,x);wide=hh(206)==1
 src=COLORS[c['seed']]
 def dot(a,b):
  p=[x*y for x,y in zip(a,b)]
  if dot_order=='full':return h(sum(p))
  if dot_order=='f32':return h(f(f(f(p[0])+f(p[1]))+f(p[2])))
  if dot_order=='fused':return h(h(h(p[0])+p[1])+p[2])
  if dot_order=='reverse':return h(p[0]+h(p[1]+h(p[2])))
  return h(h(h(p[0])+h(p[1]))+h(p[2]))
 def mix(a,b,t):
  if wide:return h(a+(b-a)*t)
  if mix_order=='known':return h(h(a*(1-t))+b*t)
  if mix_order=='difference':return h(a+h(b-a)*t)
  return h(h(a*h(1-t))+h(b*t))
 def mat(base,rgb,scale=1):
  return [h(h(dot([hh(base+8*i+2*j) for j in range(3)],rgb)*scale)+hh(base+8*i+6)) for i in range(3)]
 def snap(v):return 0 if abs(v)<EPS else v
 rgb=[h(snap(v)/max(src[3],EPS)) for v in src[:3]]
 face=[0.]*4;shadow=[0.]*4
 if cov<1:
  sd=distance(f(raw+ff(64)))
  t=h(h(4*sat(h(h(.25*h(f(ff(76)*sd)))+.5)))-2);z=h(t*t)
  p=h(POLY[0]*z+POLY[1]);p=h(p*z+POLY[2]);p=h(p*z+POLY[3]);p=h(p*t+POLY[4])
  w=h(p*hh(190))
  if w<EPS and cov==0:return [0.]*4
  if ff(152)>EPS:
   r=mat(128,[snap(h(v/max(src[3],EPS))) for v in src[:3]],h(ff(152)))
   alpha=mix(h(ff(156)),1,h(ff(152)))
  else:r=[hh(i) for i in (134,142,150)];alpha=h(ff(156))
  shadow=[h(v*w) for v in r+[alpha]]
 if cov>0:
  m=mat(80,rgb)
  face=[mix(v,z,hh(182)) for v,z in zip(rgb,m)]+[1.]
  if c['bleed'] and hh(180)>0:
   mapped=mat(104,[snap(h(v/max(src[3],EPS))) for v in src[:3]])
   t=h(sat(f(d*f(1/f(hh(178)-hh(176)))+f(-hh(176)/f(hh(178)-hh(176))))))
   lum=sat(dot(face[:3],LUMA))
   dark=h(h(hh(184)*lum)+hh(186))
   w=h(h(dark*dark)*t)
   w=h(h(w*w)*hh(180))
   face=[mix(v,z,w) for v,z in zip(face[:3],mapped)]+[1.]
 m=[mix(a,b,cov) for a,b in zip(shadow,face)]
 if hh(194)>0:
  start,end=hh(196),hh(198)
  ramp=1 if d<start else 0 if d>=end else mix(1,0,h(h(d-start)/h(end-start)))
  alpha=h(sat(m[3]));den=max(m[3],EPS)
  if holding_order=='literal':cand=[h(h(h(hh(204)*v)*alpha)/den) for v in m[:3]]+[alpha]
  else:cand=[h(hh(204)*v*alpha/den) for v in m[:3]]+[alpha]
  m=[mix(v,z,h(ramp*hh(194))) for v,z in zip(m,cand)]
 if hh(200)>0:
  a=m[3];rgb=[h(v/max(a,EPS)) for v in m[:3]]
  if hh(202)>0:
   if max(rgb)>hh(200):rgb=[h(v*h(hh(200)/max(rgb))) for v in rgb]
  else:rgb=[max(-.75,min(hh(200),v)) for v in rgb]
  m=[h(v*a) for v in rgb]+[a]
 return [h(v*h(c['edr'])) for v in m[:3]]+[m[3]]
def analyze():
 cs=build_cases();assert cs==json.loads((DATA/'cases.json').read_text())
 rs=json.loads(gzip.decompress((DATA/'readbacks.json.gz').read_bytes()));assert len(rs)==len(cs)
 for i in range(len(COLORS)):assert (DATA/f'source-{i}.bin').read_bytes()==source(i)
 candidates={};residuals=[];stats={}
 for c,r in zip(cs,rs):
  assert c['name']==r['name'] and r['first']==r['repeat']
  want=struct.unpack('<1024H',bytes.fromhex(r['first']))
  family=c['name'].split('-')[0];partition='heldout' if c['seed']>=6 else 'discovery'
  # Each y row should be identical because all textures and the field are invariant along y.
  assert all(want[:256]==want[256*i:256*(i+1)] for i in range(1,4)),c['name']
  for key in itertools.product(('full','f32','fused','reverse','separate'),('known','difference','separate'),('literal','wide')):
   count=candidates.setdefault(family+'/'+partition+'/'+ '/'.join(key),[0,0])
   for x in range(64):
    got=[word(v) for v in evaluate(c,x,*key)];target=want[x*4:x*4+4]
    count[0]+=sum(a==b for a,b in zip(got,target));count[1]+=4
  for x in range(64):
   got=[word(v) for v in evaluate(c,x)];target=want[x*4:x*4+4]
   s=stats.setdefault(family+'/'+partition,[0,0]);s[0]+=sum(a==b for a,b in zip(got,target));s[1]+=4
   if got!=list(target):residuals.append([c['name'],x,got,list(target)])
 return dict(cases=len(cs),repeatedWords=len(cs)*1024,stats=stats,candidates=candidates,residuals=residuals,scope='Constant-source straight mode4 background optical candidate; retained residuals; no full branch or source lineage claim.')
if __name__=='__main__':
 if sys.argv[1:2]==['--capture']:capture(*sys.argv[2:])
 else:
  r=analyze();p=DATA/'receipt.json'
  if '--write' in sys.argv:p.write_text(json.dumps(r,separators=(',',':'))+'\n')
  else:assert r==json.loads(p.read_text())
  print(r['stats']);print('residual points',len(r['residuals']))
  for family in ('face','clamp','shadow','bleed','combined'):
   for group in ('discovery','heldout'):
    print(family,group,sorted(((k,v) for k,v in r['candidates'].items() if k.startswith(family+'/'+group+'/')),key=lambda a:-a[1][0])[:3])
