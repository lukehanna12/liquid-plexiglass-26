from pathlib import Path
import json,gzip,struct,collections,itertools,math
from fractions import Fraction as Q
W=Path(__file__).resolve().parents[2]/'evidence/qualification/native-residual-discriminator-v1-supplement';rows=json.loads(gzip.decompress((W/'p3-controls.json.gz').read_bytes()))
def f(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def fw(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def f32(x):return f(fw(x))
def hw(v):return struct.unpack('<H',struct.pack('<e',v))[0]
def h(v):return struct.unpack('<e',struct.pack('<H',hw(v)))[0]
def inv(a):
 m=[list(row)+[Q(int(i==j)) for j in range(3)] for i,row in enumerate(a)]
 for i in range(3):
  assert m[i][i]
  p=m[i][i];m[i]=[x/p for x in m[i]]
  for j in range(3):
   if j==i:continue
   p=m[j][i];m[j]=[x-p*y for x,y in zip(m[j],m[i])]
 return [row[3:] for row in m]
def matmul(a,b):return [[sum(x*y for x,y in zip(row,col)) for col in zip(*b)] for row in a]
def prim(ps):
 a=list(zip(*[(Q(x)/Q(y),Q(1),(1-Q(x)-Q(y))/Q(y)) for x,y in ps]))
 x,y=Q('0.3127'),Q('0.3290');white=[[x/y],[Q(1)],[(1-x-y)/y]]
 s=matmul(inv(a),white);return [[v*s[i][0] for i,v in enumerate(row)] for row in a]
sr=prim([('0.64','0.33'),('0.30','0.60'),('0.15','0.06')]);p3=prim([('0.68','0.32'),('0.265','0.69'),('0.15','0.06')])
standard=[[float(v) for v in row] for row in matmul(inv(p3),sr)]
icc=[list(map(f,r)) for r in [(0x3f528a84,0x3e35d181,0x378db2b2),(0x3d081184,0x3f778017,0xb797943a),(0x3c8bdf25,0x3d94393b,0x3f6919e0)]]
counts=collections.defaultdict(collections.Counter)
for row in rows:
 if row['mode']!=0:continue
 seed=row['seed'];group='historical' if seed<2 else 'heldout'
 for r,w in zip(row['operands'],row['frames'][1]):
  v=list(map(f,r['srgbBitmap']));a=v[3]
  for name,m in [('standard',standard),('icc',icc)]:
   for coeff,src,acc,post in itertools.product(['float','half'],['float','half'],['fused','separate','half','full'],['pm','straight']):
    c=[[f32(x) if coeff=='float' else h(x) for x in r] for r in m]
    x=v[:3] if post=='pm' else [q/a if a else 0 for q in v[:3]]
    if src=='half':x=list(map(h,x))
    out=[]
    for line in c:
     if acc=='full':t=sum(x*y for x,y in zip(line,x))
     else:
      t=f32(line[1]*x[1]) if acc!='half' else h(line[1]*x[1])
      for i in (0,2):
       t=f32(t+line[i]*x[i]) if acc=='fused' else f32(t+f32(line[i]*x[i])) if acc=='separate' else h(t+line[i]*x[i])
     out.append(hw(t*(a if post=='straight' else 1)))
    got=out+[hw(a)];counts[str((name,coeff,src,acc,post))][group]+=sum(i!=j for i,j in zip(got,w))
out=sorted([(k,v['historical'],v['heldout']) for k,v in counts.items()],key=lambda x:x[1]+x[2])
result=dict(standardMatrix=standard,iccMatrix=icc,ranked=out,scope='Analytic D65 primaries matrix versus retained ICC Float32 matrix; no coefficients fitted to native colors.')
assert json.loads((W/'p3-matrices.json').read_text())==json.loads(json.dumps(result))
print(json.dumps(dict(standard=standard,best=out[:12])))
