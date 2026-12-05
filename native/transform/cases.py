"""Deterministic owned public affine cases."""
import random,math
I=[1,0,0,1,0,0]
def fma(a,b,c):
    if hasattr(math,'fma'):return math.fma(a,b,c)
    from fractions import Fraction
    if (a==0 or b==0) and c==0:return a*b+c
    return float(Fraction(a)*Fraction(b)+Fraction(c))
def mul(a,b):
    # apply a then b
    x,y,z,w,u,v=a;A,B,C,D,U,V=b
    return [fma(A,x,C*y),fma(B,x,D*y),fma(A,z,C*w),fma(B,z,D*w),fma(A,u,C*v)+U,fma(B,u,D*v)+V]
def cases(seed,count,legacy=False):
    r=random.Random(seed)
    for j in range(count):
        kind=j%12
        t=r.uniform(-2,2)
        inner=[I,[1,0,0,1,3.25,-7.5],[-1,0,0,1,3,0],[1,.25,-.5,1,0,0],[0,1,-1,0,2,-3],[1.5,0,0,.625,0,0],[.5,.25,.125,2,7.5,-2.25],[math.cos(t),math.sin(t),-math.sin(t),math.cos(t),0,0],[1,0,0,0,0,0],[1,2,2,4,1,2],[1,0,0,2**-24,0,0],[1,0,0,1,0,0]][kind]
        outer=[.75,-.125,.25,1.5,-2.75,5.125] if j%4 else [-1,0,0,.5,3,2]
        if kind==11:outer=I
        if j>=12:
            if kind in (3,6,7,10):
                inner=[r.uniform(-2,2) for _ in range(4)]+[r.uniform(-8,8) for _ in range(2)]
            if kind==8:
                inner=[1,0,0,2.**(-10-(j%6)*10),1,2]
            if kind==9:
                inner=[1,1,1,math.nextafter(1.,math.inf),1,2]
            if kind==11:
                inner=[1,1,1,1,1,2]
            outer=[r.uniform(-1.5,1.5) for _ in range(4)]+[r.uniform(-5,5) for _ in range(2)]
            if kind==0:outer=I
        base=dict(rtl=bool(j%2),scale=[1,1.25,1.5,2,2.75,3.5][(j//2)%6],style='clear' if j%3 else 'regular',size=[r.uniform(45,95),r.uniform(25,55)],center=[r.uniform(90,190),r.uniform(50,110)])
        # Matched layout, exact same public transforms; direct vs nested.
        x,y,z,w,u,v=inner;A,B,C,D,U,V=outer
        combined=[A*x+C*y,B*x+D*y,A*z+C*w,B*z+D*w,A*u+C*v+U,B*u+D*v+V] if legacy else mul(inner,outer)
        for k,(a,b,nested,clip) in enumerate([(I,I,False,False),(inner,I,False,False),(combined,I,False,False),(inner,outer,True,False),(inner,outer,True,True)]):
            yield dict(id=5*j+k,**base,inner=a,outer=b,nested=nested,clip=clip)
if __name__=='__main__':
    import sys,json
    for c in cases(int(sys.argv[1]),int(sys.argv[2])):print(json.dumps(c,separators=(',',':')))

def public_cases(seed,count):
    r=random.Random(seed)
    for i in range(count):
        s=2.**r.randrange(-30,31)
        a=[r.uniform(-2,2) for _ in range(4)]+[s*r.uniform(-2,2) for _ in range(2)]
        b=[r.uniform(-2,2) for _ in range(4)]+[s*r.uniform(-2,2) for _ in range(2)]
        p=[s*r.uniform(-2,2) for _ in range(2)]
        if i%11==0:a=[1,0,0,0,a[4],a[5]]
        if i%13==0:b=I
        if i%17==0:a=I
        if i%19==0:a=[1,2,2,4,a[4],a[5]]
        if i%23==0:a=[1,0,0,2.**-45,a[4],a[5]]
        yield dict(id=i,a=a,b=b,p=p)
