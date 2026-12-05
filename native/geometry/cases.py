"""Deterministic owned public shape controls; heldout seed independent of discovery."""
import random
SHAPES=['rectangle','circle','capsule','capsule-circular','continuous','circular','uneven-continuous','uneven-circular']
IDENTITY=[1,0,0,1,0,0]
def cases(phase):
    r=random.Random({'heldout':823451,'confirmation':921137}[phase])
    for i in range(2048):
        shape=SHAPES[i%8];s=2.**r.randrange(-20,21)
        w=s*r.uniform(.25,128);h=s*r.uniform(.25,128)
        if i%7==0:h=w/1024
        if i%11==0:w=h/1024
        if i%13==0:w=0
        if i%17==0:h=0
        if i%19==0:w=-w
        if i%23==0:h=-h
        v=[min(abs(w),abs(h))*r.uniform(-.4,2.3) for _ in range(4)]
        if i%5==0:v=[s*r.uniform(.0001,1)]*4
        if i%9==0:v=[0,0,0,0]
        if i%6==0:v[1]=0
        origin=[s*r.uniform(-64,64),s*r.uniform(-64,64)]
        t=IDENTITY if i%3 else [r.uniform(-2,2),r.uniform(-1,1),r.uniform(-1,1),r.uniform(-2,2),s*r.uniform(-8,8),s*r.uniform(-8,8)]
        yield dict(id=i,shape=shape,rect=origin+[w,h],radii=v,transform=t)
if __name__=='__main__':
    import sys,json
    for c in cases(sys.argv[1]):print(json.dumps(c,separators=(',',':')))
