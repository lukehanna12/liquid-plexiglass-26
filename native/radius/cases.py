import json,random,sys
def cases(seed, count):
    rng=random.Random(seed)
    for i in range(count):
        shape=i%14
        w,h=rng.choice([(24.375,51.25),(64.125,23.75),(48.,48.),(91.75,73.125),(.125,.25)])
        radius=rng.choice([0.,.125,1.75,min(w,h)/2, min(w,h)/2+1/32,100.])
        yield dict(id=i,shape=shape,width=w,height=h,radius=radius,scale=rng.choice([.625,1.,1.25,1.6,2.,3.]),clip=bool((i//14)%2),rtl=bool(rng.randrange(2)),style=rng.choice(['clear','regular']))
if __name__=='__main__':
    for c in cases(int(sys.argv[1]),int(sys.argv[2])):print(json.dumps(c,separators=(',',':')))

def matched():
    from itertools import product
    # Every family is paired at identical public parameters, with and without clip.
    settings=[(48.,24.,0.,1.),(48.,24.,12.,2.),(48.,24.,100.,1.25),
              (24.375,51.25,.125,.625),(.125,.25,0.,1.25),
              (.125,.25,1.75,2.),(.125,.25,100.,.625),
              (0.,24.,6.,2.),(48.,0.,6.,2.),(0.,0.,0.,1.)]
    for i,(shape,(w,h,r,s),clip) in enumerate(product(range(14),settings,(False,True))):
        yield dict(id=i,shape=shape,width=w,height=h,radius=r,scale=s,clip=clip,rtl=bool(i//28%2),style=['clear','regular'][i//2%2])
