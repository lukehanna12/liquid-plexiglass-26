import gzip,json,hashlib,struct,sys,math,random,collections
from pathlib import Path
from verify_descriptors import E,ROOT,CASES
from sample import sample
def sha(b):return hashlib.sha256(b).hexdigest()
def h(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def word(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def val(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
G=[[(0,-2),(-2,0),(2,0),(0,2)],[(-1,-1),(1,-1),(-1,1),(1,1)],[(0,-1),(-1,0),(1,0),(0,1)],[(0,0)]]
W=list(map(val,[0x2b36,0x2cef,0x2dc6,0x2ec0]))
EPS=val(0x68e)
def diamond(tap):
 a=[]
 for g in G:
  z=tap(*g[0])
  for p in g[1:]:z=h(z+tap(*p))
  a.append(z)
 z=h(a[3]*W[3])
 for i in (1,2,0):z=h(z+a[i]*W[i])
 return z
def generate():
 rows=[];data={}
 for c in CASES:
  if c['style']==2:continue
  n=c['name'];desc=json.loads(gzip.decompress((E/(n+'-descriptors.json.gz')).read_bytes()))['snap']
  index=json.loads((E/(n+'-texture-index.json')).read_text());raw=gzip.decompress((E/(n+'-texture-words.bin.gz')).read_bytes())
  caps=[x for x in desc['events'] if x['event']=='snapshot' and x['texture']['label'].endswith('ImageCaptureBackdrop')]
  assert caps
  for j,x in enumerate(caps[:2]):
   w,ht=x['width'],x['height'];key=desc['snapshots'][x['file']];o,size=index[key];b=raw[o:o+size]
   assert sha(b)==key
   ws=struct.unpack('<'+str(len(b)//2)+'H',b)
   sc=[z['rect'] for z in desc['events'] if z.get('enc')==x['enc'] and z['event']=='scissor'][-1]
   sx,sy,sw,sh=sc
   assert sw>=4 and sh>=4
   data[key+'.bin']=b
   rng=random.Random(int(sha((n+str(j)).encode())[:16],16))
   dw,dh=[16,16] if j==0 else [32,16]
   l,t=sx+rng.randrange(0,3),sy+rng.randrange(0,3);r,bottom=min(sx+sw-1,l+2*dw-2),min(sy+sh-1,t+2*dh-2)
   assert all((ws[(y*w+x)*4+k]&0x7c00)!=0x7c00 for y in range(t,bottom+1) for x in range(l,r+1) for k in range(4)),(n,j,sc)
   rows.append(dict(name=f'{n}-capture-{j}',width=w,height=ht,mipWidth=dw,mipHeight=dh,base=[rng.randrange(-7,5),rng.randrange(-7,5)],limits=[l,t,r,bottom],noBase=bool(j),source=key+'.bin',scene=n,encoder=x['enc'],texture=x['texture']['id'],snapshot=key,observedScissor=sc,nonfiniteOutsideCrop=sum((v&0x7c00)==0x7c00 for v in ws)))
 return rows,data
def predict(c,raw):
 src=list(struct.unpack('<'+str(len(raw)//2)+'H',raw));w,ht=c['width'],c['height'];dw,dh=c['mipWidth'],c['mipHeight'];bx,by=c['base'];l,t,r,b=c['limits']
 def get(x,y,k):return val(src[(min(b,max(t,y))*w+min(r,max(l,x)))*4+k])
 levels=[]
 if not c['noBase']:
  levels.append([word(get(bx+x,by+y,k)) for y in range(2*dh) for x in range(2*dw) for k in range(4)])
 out=[]
 for y in range(dh):
  for x in range(dw):
   for k in range(4):
    def tap(a,b):
     X,Y=bx+2*(x+a),by+2*(y+b)
     z=h(get(X+1,Y,k)+get(X,Y,k));z=h(z+get(X,Y+1,k));z=h(z+get(X+1,Y+1,k))
     return h(z*.25)
    z=diamond(tap)
    if k<3 and abs(z)<EPS:z=0
    out.append(word(z))
 levels.append(out)
 ls=[(dw,dh,out)]
 nw,nh=max(1,dw>>1),max(1,dh>>1)
 levels.append([word(diamond(lambda a,b:val(sample(ls,f(f(x+a+.5)*f(1/nw)),f(f(y+b+.5)*f(1/nh)),0,k)))) for y in range(nh) for x in range(nw) for k in range(4)])
 return levels
def run():
 cs,raws=generate()
 if '--build' in sys.argv:
  p=Path(sys.argv[-1]);p.mkdir(exist_ok=True)
  for k,b in raws.items():(p/k).write_bytes(b)
  (E/'mip-stage-cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n');return
 assert cs==json.loads((E/'mip-stage-cases.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-2:]));rows=[]
  for c in cs:
   vals=[]
   for i in range(2 if c['noBase'] else 3):
    a,b=[(p/c['name']/f'level-{i}.bin').read_bytes() for p in roots];assert a==b;vals.append(a.hex())
   rows.append([c['name'],vals])
  (E/'mip-stage-readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
 raw=json.loads(gzip.decompress((E/'mip-stage-readbacks.json.gz').read_bytes()));stats=collections.Counter();res=[]
 for c,(name,rs) in zip(cs,raw,strict=True):
  assert name==c['name'];got=predict(c,raws[c['source']])
  for i,(g,r) in enumerate(zip(got,rs,strict=True)):
   want=struct.unpack('<'+str(len(bytes.fromhex(r))//2)+'H',bytes.fromhex(r));assert len(g)==len(want)
   stage='down' if i==len(got)-1 else 'copy-mip' if i==len(got)-2 else 'copy-base'
   stats[stage,'words']+=len(g);stats[stage,'exact']+=sum(a==b for a,b in zip(g,want))
   bad=[(j,a,b) for j,(a,b) in enumerate(zip(g,want)) if a!=b]
   if bad:res.append(dict(name=name,stage=stage,residuals=bad))
 report=dict(cases=len(cs),stats={f'{k[0]}-{k[1]}':v for k,v in stats.items()},residuals=res,scope='Direct target copy/downsample kernels with independently selected crop and captured source words. Not actual mounted copy uniform producer.')
 if '--capture' in sys.argv:(E/'mip-stage-receipt.json').write_text(json.dumps(report,separators=(',',':'))+'\n')
 else:assert json.loads((E/'mip-stage-receipt.json').read_text())==report
 print(report['stats'],'residual groups',len(res),[(r['name'],r['stage'],len(r['residuals']),r['residuals'][:2]) for r in res[:5]])
if __name__=='__main__':run()
