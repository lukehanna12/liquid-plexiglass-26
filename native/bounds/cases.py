import json,random,sys
def cases(seed,count):
    r=random.Random(seed)
    for i in range(count):
        x,y=(r.randrange(-4000,4001)/16 for _ in range(2))
        w,h=(r.randrange(1,1600)/16 for _ in range(2))
        a=[x,y,w,h]
        kind=i%16
        if kind==0: a[2]=0
        if kind==1: a[3]=0
        if kind==2: a[2]=-w
        if kind==3: a[3]=-h
        if kind==4: a[2:]=[0,0]
        if kind==5: b=[x+w,y,w,h]
        elif kind==6: b=[x+w,y+h,w,h]
        elif kind==7: b=[x+w+1/16,y,w,h]
        elif kind==8: b=[x,y,w,h]
        elif kind==9: b=[x+w/2,y+h/2,w/2,h/2]
        elif kind==10: b=[x,y,0,h]
        else: b=[x+r.randrange(-1600,1601)/16,y+r.randrange(-1600,1601)/16,r.randrange(1,1601)/16,r.randrange(1,1601)/16]
        if kind==11: b[2]=-b[2]
        if kind==12: b[3]=0
        off=[r.randrange(-800,801)/32 for _ in range(2)]
        ins=[r.randrange(-1600,1601)/32 for _ in range(2)]
        if kind==13: ins=[w/2,h/2]
        if kind==14: ins=[w/2+1/32,h/2]
        if kind==15: ins=[-w/2,-h/2]
        t=[r.randrange(-32,33)/16 for _ in range(4)]+[r.randrange(-8000,8001)/32 for _ in range(2)]
        if i%5==0:t=[1,0,0,1,*t[4:]]
        if i%5==1:t=[-1,0,0,1,*t[4:]]
        if i%5==2:t=[0,1,-1,0,*t[4:]]
        yield dict(id=i,a=a,b=b,offset=off,inset=ins,transform=t)
if __name__=='__main__':
    for c in cases(int(sys.argv[1]),int(sys.argv[2])): print(json.dumps(c,separators=(',',':')))

def boundary_cases():
    from itertools import product
    vals=[-.125,0.,.125]
    rects=[[x,y,z-x,t-y] for x,y,z,t in product(vals,repeat=4)]
    for i,(a,b) in enumerate(product(rects,repeat=2)):
        yield dict(id=i,a=a,b=b,offset=[-.125,.125],inset=[0.,0.],transform=[1.,.5,-.25,1.,-.125,.125])

def edge_cases(seed,count):
    r=random.Random(seed)
    for i in range(count):
        step=2.**r.randrange(-10,5)
        x=r.randrange(-4096,4097)*step
        y=r.randrange(-4096,4097)*step
        xvals=[x+j*step for j in [-2,-1,0,1,2]]
        yvals=[y+j*step for j in [-2,-1,0,1,2]]
        def rect():
            a,b=r.choices(xvals,k=2); c,d=r.choices(yvals,k=2)
            return [a,c,b-a,d-c]
        yield dict(id=i,a=rect(),b=rect(),offset=[-step,step],inset=[0.,0.],transform=[-1.25,.375,.625,1.5,3*step,-2*step])

def fractional_cases(seed,count):
    r=random.Random(seed)
    for i in range(count):
        a=[r.uniform(-300,300),r.uniform(-300,300),r.uniform(0.01,100),r.uniform(0.01,100)]
        b=[a[0]+r.uniform(-60,60),a[1]+r.uniform(-60,60),r.uniform(0.01,100),r.uniform(0.01,100)]
        if i%4==0:b=a[:]
        if i%4==1:b=[a[0]+a[2],a[1],b[2],b[3]]
        if i%4==2:a[2]=-a[2]
        yield dict(id=i,a=a,b=b,offset=[r.uniform(-3,3),r.uniform(-3,3)],inset=[r.uniform(-30,30),r.uniform(-30,30)],transform=[r.uniform(-2,2) for _ in range(6)])
