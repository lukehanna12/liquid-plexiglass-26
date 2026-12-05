"""Rigorous rational enclosure of positive Float32 powers p/2**q.

Every sqrt and multiplication uses directed integer endpoints; no host
power, logarithm, sqrt, or floating intermediate is trusted. Precision
can be increased if the two endpoints straddle a Float32 rounding cell.
This is a verification reference, not a runtime libm replacement.
"""
from fractions import Fraction
from functools import lru_cache
from math import isqrt
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"numeric"))
from exact import pack,unpack,evaluate

def ceildiv(a,b):
 return -(-a//b)

def normalize(n,e,k,upper):
 # value n / 2**k * 2**e. Round outward when shifting right.
 b=n.bit_length()-k-1
 if b>0:n=ceildiv(n,1<<b) if upper else n>>b
 elif b<0:n <<= -b
 return n,e+b

def mul(a,b,k,upper):
 n=a[0]*b[0]
 n=ceildiv(n,1<<k) if upper else n>>k
 return normalize(n,a[1]+b[1],k,upper)

def root(a,k,upper):
 n,e=a
 q,r=divmod(e,2)
 v=n<<(k+r)
 s=isqrt(v)
 if upper and s*s!=v:s+=1
 return normalize(s,q,k,upper)

def val(a,k):
 return Fraction(a[0],1<<k)*Fraction(2)**a[1]

def endpoint(x,p,q,k,upper):
 # x is exactly a binary32 dyadic number and normalized mantissa
 # has at most 24 significant bits. k>=32 exactly represents it.
 z=x.numerator.bit_length()-x.denominator.bit_length()
 if x<Fraction(2)**z:z-=1
 n=x/Fraction(2)**z*(1<<k)
 assert n.denominator==1
 base=(int(n),z); one=(1<<k,0)
 out=one
 whole=p>>q
 for _ in range(whole):out=mul(out,base,k,upper)
 for bit in range(q-1,-1,-1):
  base=root(base,k,upper)
  if p>>bit&1:out=mul(out,base,k,upper)
 return val(out,k)

@lru_cache(maxsize=150000)
def rounded_power(word,exponent):
 x,s=unpack(word,32)
 assert not isinstance(x,str) and x>=0 and not s
 if x==0:return 0
 p,q={0x4019999a:(5033165,21),0x3eaaaaab:(11184811,25)}[exponent]
 for k in (64,96,160,256):
  lo=endpoint(x,p,q,k,False);hi=endpoint(x,p,q,k,True)
  assert lo<=hi
  a,b=pack(lo,32),pack(hi,32)
  if a==b:return a
 raise ArithmeticError("unresolved rounding cell")

def fadd(a,b):return evaluate(3,a,b,0)
def fmul(a,b):return evaluate(4,a,b,0)
def signed_power(word,exponent):
 return rounded_power(word&0x7fffffff,exponent)|(word&0x80000000)

def near(word,radius=1):
 # monotonic interval of finite words around an observed/rounded word,
 # retaining raw signed zero in the exact center. No assumption that
 # an arbitrary host satisfies this adjacent-word condition.
 sign=word&0x80000000;m=word&0x7fffffff
 if m==0:return [0,0x80000000,1,0x80000001] if radius else [word]
 return [sign|j for j in range(max(0,m-radius),min(0x7f7fffff,m+radius)+1)]
def key(word):
 return unpack(word,32)[0]
def interval(words):
 words=list(words);return min(words,key=key),max(words,key=key)
def product(a,b):
 return interval(fmul(x,y) for x in a for y in b)
def addition(a,b):
 return interval(fadd(x,y) for x in a for y in b)
def power_range(a,p):
 return interval(v for w in a for v in near(signed_power(w,p)))
P3=((0x3f9cc986,0xbe6617c2,0),(0xbd2c0831,0x3f855cfb,0),(0xbca161e5,0xbda0f909,0x3f8c87fd))
LMS=((0x3ed30eb1,0x3f094d17,0x3d52b909),(0x3e58fd3b,0x3f2e4253,0x3ddbf2f0),(0x3db4d7ec,0x3e903d74,0x3f214649))
def matrix_range(v,m):
 out=[]
 for r in m:
  a,b,c=[product(x,(y,y)) for x,y in zip(v,r)]
  out.append(addition(addition(a,b),c) if r[2]!=0 else addition(a,b))
 return out
def matrix_words(v,m):
 return [fadd(fadd(fmul(r[0],v[0]),fmul(r[1],v[1])),fmul(r[2],v[2])) if r[2]!=0 else fadd(fmul(r[0],v[0]),fmul(r[1],v[1])) for r in m]
def transfer_base(word):
 x=word&0x7fffffff
 return None if x<=0x3d25aee6 else fadd(fmul(x,0x3f72a76f),0x3d55891a)
def transfer_range(word):
 base=transfer_base(word)
 if base is None:
  v=fmul(word,0x3d9e8391);return (v,v)
 return interval(near(signed_power(base|(word&0x80000000),0x4019999a)))
def color_range(sp,rgba):
 rgb=[(v,v) for v in rgba[:3]] if sp==1 else [transfer_range(v) for v in rgba[:3]]
 return matrix_range(rgb,P3) if sp==2 else rgb
def hdr_range(rgb,alpha):
 v=matrix_range(rgb,LMS)
 return [product(product(power_range(x,0x3eaaaaab),(alpha,alpha)),(0x43000000,0x43000000)) for x in v]
