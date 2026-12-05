import random,struct,math
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
SHAPES=['rectangle','circle','capsule','capsule-circular','continuous','circular','uneven-continuous','uneven-circular']
I=[1,0,0,1,0,0]
def cases():
    r=random.Random(48170239)
    threshold=F(1e-5)
    for i in range(3072):
        s=SHAPES[i%8]
        if i<1536:
            # Independently vary each component around the Float32 threshold.
            x,y,w,h=[threshold*r.uniform(-2,2) for _ in range(4)]
            if i%4==0:x=y=0
            if i%7==0:w=0
            if i%11==0:h=0
            if i%13==0:x=threshold
            if i%17==0:y=math.nextafter(threshold,math.inf)
            v=[abs(min(abs(w),abs(h)))*r.uniform(.1,2) for _ in range(4)]
            t=[1,.25,.5,1,3,4] if i%3 else I
        else:
            scale=2.**r.randrange(-10,11)
            w=scale*r.uniform(2,3.3);h=scale*r.uniform(2,3.3)
            x,y=scale*r.uniform(-2,2),scale*r.uniform(-2,2)
            v=[scale*r.uniform(.6,1.3) for _ in range(4)]
            t=I
            if i%2==0:s=['continuous','capsule','uneven-continuous'][(i//2)%3]
        yield dict(id=i,shape=s,rect=[x,y,w,h],radii=v,transform=t)
def triangles():
    r=random.Random(142871)
    for i in range(512):
        scale=2.**r.randrange(-8,13)
        x,y=[F(scale*r.uniform(-4,4)) for _ in range(2)]
        w,h=[F(scale*r.uniform(.25,16)) for _ in range(2)]
        yield dict(id=i,shape='triangle',rect=[x,y,w,h],radii=[0]*4,transform=I)
if __name__=='__main__':
    import sys,json
    for c in (triangles() if sys.argv[1]=='triangle' else cases()):print(json.dumps(c,separators=(',',':')))

def affine_shapes():
    r=random.Random(88539021)
    for i in range(2048):
        shape=SHAPES[i%8];scale=2.**r.randrange(-16,19)
        x,y,w,h=[scale*r.uniform(.25,90) for _ in range(4)]
        if i%5==0:x=-x
        if i%7==0:w=-w
        if i%11==0:h=-h
        if i%13==0:w=0
        v=[min(abs(w),abs(h))*r.uniform(.01,1.3) for _ in range(4)]
        t=[r.uniform(-2,2),r.uniform(-1,1),r.uniform(-1,1),r.uniform(-2,2),scale*r.uniform(-4,4),scale*r.uniform(-4,4)]
        yield dict(id=i,shape=shape,rect=[x,y,w,h],radii=v,transform=t)

def final_shapes():
    r=random.Random(271618393)
    for i in range(2048):
        shape=SHAPES[i%8];scale=2.**r.randrange(-16,19)
        x,y,w,h=[scale*r.uniform(.15,90) for _ in range(4)]
        if i%5==0:x=-x
        if i%7==0:w=-w
        if i%11==0:h=-h
        if i%13==0:w=0
        if i%19==0:h=0
        v=[min(abs(w),abs(h))*r.uniform(-.1,2.5) for _ in range(4)]
        t=[r.uniform(-2,2),r.uniform(-1,1),r.uniform(-1,1),r.uniform(-2,2),scale*r.uniform(-4,4),scale*r.uniform(-4,4)] if i%3 else I
        yield dict(id=i,shape=shape,rect=[x,y,w,h],radii=v,transform=t)
