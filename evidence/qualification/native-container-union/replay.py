"""Replay defined native packed SW blend arithmetic (not portable geometry)."""
import collections,gzip,math,struct
from pathlib import Path
ROOT=Path(__file__).parent
h=lambda x:struct.unpack('<e',struct.pack('<e',x))[0]
f=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def replay():
 counts=collections.Counter()
 for line in gzip.decompress((ROOT/'cases.tsv.gz').read_bytes()).decode().splitlines():
  s,*v=line.split();s=float(s);a,b,ax,ay,bx,by,d,nx,ny=map(int,v)
  q=h(1/127);a0=h(h(a)*q);b0=h(h(b)*q)
  na=[h(h(ax)*q),h(h(ay)*q)];nb=[h(h(bx)*q),h(h(by)*q)]
  dot=h(h(na[0]*nb[0])+h(na[1]*nb[1]))
  k=h(max(0,min(1,h(.5-.5*dot)))*h(s));delta=h(h(a)*q-b0)
  if k==0 and delta==0:
   counts['undefined']+=1;continue
  z=max(0,min(1,h(.5+h(h(delta*.5)/k)))) if k else int(delta>0)
  dist=h(f(f((b0-a0)*z+a0)+h(h(z*k)*h(z-1))))
  normal=[h(x+z*h(h(y)*q-x)) for x,y in zip(na,[bx,by])]
  pred=[int(h(dist*127)),*[max(-128,min(127,int(h(t*127)))) for t in normal]]
  assert pred==[d,nx,ny],(line,pred)
  counts['defined']+=1
 assert counts=={'defined':67704,'undefined':903},counts
 print(dict(counts))
if __name__=='__main__':replay()
