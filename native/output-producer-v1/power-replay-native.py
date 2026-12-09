"""Transcription of target positive-normal powf path, not a table of fitted output words."""
import math,struct,gzip,subprocess,random
from pathlib import Path
P=Path(__file__).parent
def u(x):return struct.unpack('<Q',struct.pack('<d',x))[0]
def d(x):return struct.unpack('<d',struct.pack('<Q',x&0xffffffffffffffff))[0]
def f(x):return struct.unpack('<f',struct.pack('<I',x))[0]
def w(x):
 try:return struct.unpack('<I',struct.pack('<f',x))[0]
 except OverflowError:return 0x7f800000 if x>0 else 0xff800000
def i32(x):return (x&0xffffffff)-((x&0x80000000)<<1)
T={k:[int(x,16) for x in r] for k,*r in [a.split() for a in (P/'coeff1.txt').read_text().splitlines()]}
assert T['guard']==[0x7f7fffff,0x3f338000] and len(T['logTable'])==256 and len(T['expTable'])==128
L=list(map(d,T['logTable']));p=list(map(d,T['logPolynomial']));q=list(map(d,T['expPolynomial']))
def power(x,y):
 assert 0x00800000<=x<=0x7f7fffff and 0<y&0x7fffffff<0x7f800000
 if x==0x3f800000:return x
 if y==0x3f800000:return x
 t=(x-0x3f338000)&0xffffffff
 i=(t>>16)&127
 k=i32(t&0xff800000)
 z=f((x-k)&0xffffffff)
 r=math.fma(z,L[i*2],-1.)
 a=L[i*2+1]+(k>>16)
 s=r*r
 poly=math.fma(math.fma(r,p[0],p[1]),s,math.fma(r,p[2],p[3]))
 l=math.fma(poly,r,a)
 v=min(d(T['clamp'][0]),max(d(T['clamp'][1]),f(y)*l))
 n=math.floor(v+.5) if v>=0 else math.ceil(v-.5)
 t=v-n
 s=d(T['expTable'][n&127]+(n<<45))
 return w(math.fma(math.fma(q[0],t,q[1])*t,s,s))
def main():
 r=P.parent/'repo/evidence/qualification/native-output-boundary-v1'
 historical=list(struct.iter_unpack('<II',gzip.decompress((r/'powf.bin.gz').read_bytes())))
 print('historical',len(historical),'residuals',sum(power(x,0x4019999a)!=y for x,y in historical))
 rng=random.Random(1037619)
 keys=set()
 for x,y in historical:
  if w(f(x)**f(0x4019999a))!=y:
   for offset in range(-32,33):keys.add((x+offset,0x4019999a))
 for _ in range(32768):
  x=rng.randrange(0x00800000,0x7f800000)
  keys.add((x,0x4019999a));keys.add((x,0x3ed55555))
 for _ in range(32768):
  x=rng.randrange(0x3c000000,0x42000000);y=rng.randrange(0x3d000000,0x41000000)
  keys.add((x,y))
 keys=sorted(keys)
 inp=''.join(f'{x:08x} {y:08x}\n' for x,y in keys)
 (P/'cases.txt').write_text(inp)
 out=[subprocess.run([str(P/'owned-pow')],input=inp,text=True,capture_output=True,check=True).stdout for _ in range(2)]
 assert out[0]==out[1]
 (P/'native.txt').write_text(out[0])
 expected=[int(x,16) for x in out[0].split()]
 residuals=[]
 for (x,y),v in zip(keys,expected,strict=True):
  a=power(x,y)
  if a!=v:residuals.append([f'{x:08x}',f'{y:08x}',f'{v:08x}',f'{a:08x}'])
 print('fresh',len(keys),'residuals',len(residuals),residuals[:10])
if __name__=='__main__':main()
