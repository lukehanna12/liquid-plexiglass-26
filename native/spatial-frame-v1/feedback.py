"""Original source -> native optical attachment -> owned capture generation ->
additional optical/appearance/mask passes, all independently predicted.
The native GPU feeds its actual previous target to the compute capture.
The Python replay feeds ONLY its own preceding prediction."""
import collections,gzip,hashlib,json,math,random,struct,sys
from pathlib import Path
from spatial_replay import ROOT,raw,words,bg,fg,blend,predict
from sample import sample as sample_half
E=ROOT/'evidence/qualification/native-spatial-feedback-v1'
h,f,word,val,sat=bg.h,bg.f,bg.word,bg.val,bg.sat
def generate():
 cs=[];ms=[];src={}
 for split,seed,count in [('discovery',197827,12),('heldout',882394,8)]:
  rng=random.Random(seed)
  for i in range(count):
   name=f'{split}-feedback-{i}'
   def pixels(w,h):
    out=[]
    for y in range(h):
     for x in range(w):
      a=rng.choice([.25,.5,.75,1]);out.extend(map(word,[rng.randrange(1,25)/32*a,rng.randrange(1,25)/32*a,rng.randrange(1,25)/32*a,a]))
    return out
   source=f'{name}-src';src[source+'.bin']=raw(pixels(32,32))
   ms.append(dict(name=source,width=32,height=32,mipWidth=16,mipHeight=16,base=[0,0],limits=[0,0,31,31],noBase=False,source=source+'.bin'))
   def optical(k,typ,base=None):
    v=(i+k)%4
    if typ=='background':
     c=next(c for c in bg.cases() if c['name']==f'spatial-combined-1-0-{v}')
     b=bytearray.fromhex(c['uniform']);struct.pack_into('<e',b,48+206,(i+k)%2);c['uniform']=b.hex()
    else:c=next(c for c in fg.cases() if c['name']==f'edge{[0,1,2,4][v]}-2')
    s=dict(kind=typ,uniform=c['uniform'],vertices=c['vertices'],prefix=c['prefix'],edr=c['edr'],bleed=c.get('bleed',False),scissor=[[0,0,64,4],[4,0,56,4],[8,1,52,3],[0,0,64,3]][(i+k)%4],source=0)
    if base is not None:s['captureBase']=base
    return s
   first=optical(0,'background' if i%3 else 'foreground')
   second=optical(1,'foreground' if first['kind']=='background' else 'background',[i%7-3,(i%3)-1])
   u=[0]*128
   # Column-major independent matrix, ordinary or backdrop-aware. Unit
   # alpha lane from bias plus alpha input, separate nonzero RGB and clamp.
   mat=[.75,.125,0,0, .125,.75,.0625,0, 0,.125,.625,0, 0,0,0,.25, .0625,.03125,.125,.25]
   if i%2:mat[0]=.5;mat[10]=.875;mat[16]=.125
   u[48:70]=list(map(word,mat+[[0,.75,1][i%3],i%2]))
   appearance=dict(first,kind='vibrant' if i%2==0 else 'backdrop',uniform=raw(u).hex(),coverage=[.25,.5,.75,1][i%4],scissor=[0,0,64,4])
   hi=[0]*128
   hi[104:124]=list(map(word,[1.5,-.25,.5,.75,.5,2.25,-.25,.75,-.5,.875,.75,.125,.0625,.125,.1875,.25,.1875,.0625,.125,.25]))
   # Preserve quad-constant normal domain for composed highlight.
   highlight=dict(second,kind='highlight',uniform=raw(hi).hex(),coverage=1,scissor=[2,0,60,4]);highlight.pop('captureBase',None)
   mask=dict(first,kind='mask',uniform=raw([0]*128).hex(),coverage=[.5,.75,1][i%3],scissor=[16,0,36,4])
   stages=[first,appearance,second,highlight]
   if i%2==0:stages.insert(2,mask)
   if i%3==1:stages.append(optical(2,'background',[8-i%5,0]))
   cs.append(dict(name=name,initial=pixels(64,4),stages=stages,sources=[source]))
 return cs,ms,src
def sample(ls,uv,lod):
 levels=[(32>>i,32>>i,p) for i,p in enumerate(ls)]
 return [val(sample_half(levels,*uv,lod,k)) for k in range(4)]
def field(s,x,width=64):
 v=s['vertices'];d=bg.distance(f(v[4]+(v[12]-v[4])*(x+.5)/width-24))
 return d,h(s['prefix'][4]),h(s['prefix'][6])
def vibrant(s,source,dest):
 u=list(map(val,words(bytes.fromhex(s['uniform']))[48:70]))
 a=val(source[3]);d=list(map(val,dest));src=list(map(val,source))
 v=[h(x/max(a,bg.EPS)) for x in src[:3]]+[a,1]
 m=[]
 for r in range(4):
  z=u[16+r]
  for k in (1,0,2,3):z=h(z+v[k]*u[k*4+r])
  m.append(z)
 alpha=h(sat(m[3])*s['coverage'])
 rgb=[h(x*alpha) for x in m[:3]]
 if u[20]>0:
  rgb=[h(x/max(alpha,bg.EPS)) for x in rgb];peak=max(rgb)
  if u[21]>0:
   if peak>u[20]:rgb=[h(x*h(u[20]/peak)) for x in rgb]
  else:rgb=[max(-.75,min(x,u[20])) for x in rgb]
  rgb=[h(x*alpha) for x in rgb]
 out=[h(x+y*h(1-alpha)) for x,y in zip(rgb+[alpha],d)];out[3]=sat(out[3])
 return list(map(word,out))
def highlight(s,x,width=64):
 u=list(map(val,words(bytes.fromhex(s['uniform']))[104:124]))
 def normalized(x):
  d,nx,ny=field(s,x,width);inv=h(1/math.sqrt(h(h(nx*nx)+h(ny*ny))))
  return f(-h(d+u[11])*inv),h(nx*inv),h(ny*inv)
 d,nx,ny=normalized(x);fw=max(f(abs(normalized(x^1)[0]-d)),f(.0001))
 def weight(width,threshold,vx,vy):
  t=sat(f(d/width));gate=f((1 if t<1 else 0)*(1-u[10])+f(1-t)*u[10])
  lo=sat(f(f(d/fw)+.5));hi=sat(f(f(f(width-d)/fw)+.5))
  dot=h(h(vx*nx)+vy*ny)
  direction=sat(f(f(dot-threshold)/max(h(1-threshold),bg.EPS)))
  return h(f(f(f(lo*gate)*hi)*direction)) if d>=-5 else 0
 a=weight(u[0],u[1],u[3],u[4]);b=weight(u[5],u[6],u[8],u[9])
 if h(a+b)<bg.EPS:return None
 a=h(a/max(h(f(1+f(f(1-a)*u[2]))),bg.EPS));b=h(b/max(h(f(1+f(f(1-b)*u[7]))),bg.EPS))
 return list(map(word,[h(h(x*a)+y*b) for x,y in zip(u[12:16],u[16:20])]))
def expected(c,mips,src):
 original=predict(mips[c['sources'][0]],src[mips[c['sources'][0]]['source']])
 dest=c['initial'][:];results=[];captures={};W=c.get('width',64);H=c.get('height',4)
 for i,s in enumerate(c['stages']):
  if 'captureBase' in s:
   levels=predict(dict(width=W,height=H,mipWidth=16,mipHeight=16,base=s['captureBase'],limits=[0,0,W-1,H-1],noBase=False),raw(dest))
   captures[i]=levels
  else:levels=original
  a,b,w,ht=s['scissor']
  for y in range(b,b+ht):
   for x in range(a,a+w):
    j=(y*W+x)*4;dst=dest[j:j+4]
    if s['kind'] in ('vibrant','backdrop'):
     src_color=dst if s['kind']=='vibrant' else c['initial'][j:j+4];dest[j:j+4]=vibrant(s,src_color,dst);continue
    if s['kind']=='highlight':
     color=highlight(s,x,W)
     if color is None:continue
    elif s['kind']=='mask':
     d,_,_=field(s,x,W);fw=h(abs(field(s,x^1,W)[0]-d))
     cov=h(sat(f(.5+h(-d/max(fw,bg.EPS)))))
     color=[word(h(cov*s['coverage']))]*4
    elif s['kind']=='background':
     v=s['vertices'];rawx=f(v[4]+(v[12]-v[4])*(x+.5)/W-24);d,nx,ny=field(s,x,W);fw=h(abs(field(s,x^1,W)[0]-d));cov=h(sat(f(.5+h(-d/max(fw,bg.EPS)))))
     n=[nx,ny]
     if s['prefix'][2]<0:d,cov,n=0,0,[0,0]
     sd=bg.distance(f(rawx+bg.decoded(s)[0](64)))
     p=[[.375+(x+.5)/(4*W),.4375+(y+.5)/(8*H)],n,d,cov,sd];color=list(map(word,bg.evaluate(s,levels,p,'float','fused','fused','alpha-first',sampler=sample)))
    else:
     d,nx,ny=field(s,x,W);fw=f(abs(field(s,x^1,W)[0]-d));p=[.375+(x+.5)/(4*W),.4375+(y+.5)/(8*H),nx,ny,d,fw,1.0];color=list(map(word,fg.evaluate(s,levels[0],p,sampler=lambda src,uv:sample([src],uv,0))))
    dest[j:j+4]=blend(color,dst,'in' if s['kind']=='mask' else 'over','resolved')
  results.append(dest[:])
 return results,captures
def run():
 cs,ms,src=generate();mips={c['name']:c for c in ms}
 if '--build' in sys.argv:
  for k,b in src.items():(Path(sys.argv[-1])/k).write_bytes(b)
  (E/'cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n');(E/'mip-cases.json').write_text(json.dumps(ms,separators=(',',':'))+'\n');return
 assert cs==json.loads((E/'cases.json').read_text());assert ms==json.loads((E/'mip-cases.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-4:]));rows=[];original=[]
  for m in ms:
   ls=[]
   for i,g in enumerate(predict(m,src[m['source']])):
    a,b=[(p/m['name']/f'level-{i}.bin').read_bytes() for p in roots[:2]];assert a==b==raw(g);ls.append(a.hex())
   original.append([m['name'],ls])
  for c in cs:
   stages=[];captures={}
   for i,s in enumerate(c['stages']):
    a,b=[(p/c['name']/f'stage-{i}.bin').read_bytes() for p in roots[2:]]
    assert a==b and len(a)==2048;stages.append(a.hex())
    if 'captureBase' in s:
     ls=[]
     for level in range(3):
      a,b=[(p/c['name']/f'capture-{i}-{level}.bin').read_bytes() for p in roots[2:]]
      assert a==b;ls.append(a.hex())
     captures[str(i)]=ls
   rows.append([c['name'],stages,captures])
  (E/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0));(E/'original-mips.json.gz').write_bytes(gzip.compress(json.dumps(original,separators=(',',':')).encode(),mtime=0))
 data=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()));orig=json.loads(gzip.decompress((E/'original-mips.json.gz').read_bytes()))
 for m,(n,ls) in zip(ms,orig,strict=True):assert m['name']==n and ls==[raw(v).hex() for v in predict(m,src[m['source']])]
 stats=collections.Counter();res=[];final=0;fixture=[]
 for c,(n,stages,captures) in zip(cs,data,strict=True):
  assert c['name']==n;exp,cap=expected(c,mips,src)
  fixture.append(['C',n,raw(c['initial']).hex(),src[c['sources'][0]+'.bin'].hex()])
  for i,(g,b,s) in enumerate(zip(exp,stages,c['stages'],strict=True)):
   want=words(bytes.fromhex(b));bad=[(j,a,b) for j,(a,b) in enumerate(zip(g,want)) if a!=b]
   stats['words']+=len(g);stats['exact']+=len(g)-len(bad);stats[s['kind']+'-words']+=len(g);stats[s['kind']+'-exact']+=len(g)-len(bad)
   if bad:res.append([n,i,s['kind'],bad])
   if i==len(stages)-1:final+=not bad
   v=s['vertices']
   fixture.append(['S',s['kind'],s['uniform'],s['edr'],int(s['bleed']),v[4],v[5],v[12],v[21],*s['scissor'],s.get('coverage',1),s['prefix'][4],s['prefix'][6],*(s.get('captureBase',['-','-'])),b])
  for i,ls in cap.items():
   for j,(g,b) in enumerate(zip(ls,captures[str(i)],strict=True)):
    want=words(bytes.fromhex(b));bad=[(k,a,b) for k,(a,b) in enumerate(zip(g,want,strict=True)) if a!=b]
    stats['capture-words']+=len(g);stats['capture-exact']+=len(g)-len(bad)
    if bad:res.append([n,i,'capture-level-'+str(j),bad])
 text=''.join('\t'.join(map(str,r))+'\n' for r in fixture).encode()
 receipt=dict(cases=len(cs),nativeDraws=2*sum(len(c['stages']) for c in cs),originalMipWords=len(ms)*5376,stats=dict(stats),exactFinalFrames=final,residuals=res,fixtureSHA256=hashlib.sha256(text).hexdigest(),scope='Owned direct target optical shader draws, live native compute recapture of previous target, owned explicit straight field for highlight/mask, actual native fixed-fragment appearance, independent original-source prediction. No automatic mounted producer inference.')
 if '--capture' in sys.argv:
  (E/'receipt.json').write_text(json.dumps(receipt,separators=(',',':'))+'\n')
  if not res:(E/'runtime.tsv').write_bytes(text)
 else:
  assert json.loads((E/'receipt.json').read_text())==receipt
  if not res:assert (E/'runtime.tsv').read_bytes()==text
 print({k:v for k,v in receipt.items() if k!='residuals'});print('residuals',[(a,b,c,len(d),d[:3]) for a,b,c,d in res[:12]])
if __name__=='__main__':run()
