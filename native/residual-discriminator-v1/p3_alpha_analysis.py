import sys
from pathlib import Path
import json,gzip,struct,collections
from fractions import Fraction as Q
W=Path(sys.argv[1]).resolve()
d=json.loads(gzip.decompress((W/'p3-routing.json.gz').read_bytes()))
v=lambda w:struct.unpack('<e',struct.pack('<H',w))[0]
f=lambda w:struct.unpack('<f',struct.pack('<I',w))[0]
h=lambda x:struct.unpack('<H',struct.pack('<e',x))[0]
hf=lambda x:v(h(x))
ff=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def cell(w):
 c=Q(v(w));p=Q(v(w-1)) if w&0x7fff else -Q(v(1));n=Q(v(w+1))
 return sorted(((c+p)/2,(c+n)/2))
counts=collections.defaultdict(collections.Counter)
for r in d['rows']:
 k=str(r['mode'])
 a,b=r['frames'][1:]
 for i,(s,t) in enumerate(zip(a,b)):
  m=r['metadata'][i];alpha=v(s[3])
  for name,x in [('halfFactor', [h(ff(ff(v(c)*hf(1-alpha))+v(c))) for c in s]),('floatFactor',[h(ff(ff(v(c)*(1-alpha))+v(c))) for c in s])]:
   counts[k][name]+=sum(u!=z for u,z in zip(x,t))
  if r['mode'] in (0,1,2,3):
   raw=list(map(f,m['p3Bitmap']))
   for name,x in [('prePremulHalf',[h(hf(c/alpha)*alpha) for c in raw[:3]]+[s[3]] if alpha else [0]*4),('prePremulFloat',[h(ff(c/alpha)*alpha) for c in raw[:3]]+[s[3]] if alpha else [0]*4)]:
    counts[k][name]+=sum(u!=z for u,z in zip(x,s))
  if r['seed']>=2:
   start=i//4*4;ref=a[start];ar=v(ref[3]);assert ar==1
   counts[k]['alphaOneHalf']+=sum(h(v(x)*alpha)!=y for x,y in zip(ref[:3],s[:3]))
 for group in (0,4):
  if r['seed']<2:continue
  for channel in range(3):
   intervals=[]
   for i in range(group,group+4):
    lo,hi=cell(a[i][channel]);alpha=Q(v(a[i][3]));intervals.append((lo/alpha,hi/alpha))
   lower=max(x[0] for x in intervals);upper=min(x[1] for x in intervals)
   counts[k]['alphaSweepChannels']+=1;counts[k]['emptyStraightIntervals']+=lower>upper
print(json.dumps(counts,separators=(',',':')))
(W/'p3-alpha-analysis.json').write_text(json.dumps(counts,separators=(',',':')))
