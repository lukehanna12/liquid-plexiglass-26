"""Predeclared owned inputs. Discovery/held-out seeded independently."""
import json,random,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-appearance-finite-v1'
def h(v):return struct.unpack('<H',struct.pack('<e',v))[0]
def words(v):return list(map(h,v))
def pixel(v):return words(v)*128
def generate():
    cases=[]
    for split,seed,count in [('discovery',19437,72),('heldout',29153,48)]:
        rng=random.Random(seed)
        for i in range(count):
            mat=[rng.randrange(-24,49)/32 for _ in range(20)]
            if i%8==0:mat=[int(c==r) if c<4 else 0 for c in range(5) for r in range(4)]
            if i%8==1:mat=[0]*16+[.375,-.625,1.5,.75]
            if i%8==2:mat=[0]*20
            clamp=[0,0,.5,1,2,-1][i%6];hue=[0,1][i%2]
            u=[0]*128;u[48:70]=words(mat+[clamp,hue])
            for kind in ('vibrant','backdrop'):
                src=[];dst=[]
                for y in range(8):
                    for x in range(16):
                        a=rng.choice([0,1/16384,1/4096,.125,.375,.6875,1])
                        b=rng.choice([0,.125,.375,.75,1])
                        src+=words([rng.randrange(-24,65)/32*a for _ in range(3)]+[a])
                        dst+=words([rng.randrange(-24,65)/32*b for _ in range(3)]+[b])
                cov=[0,.125,.375,.6875,1][i%5]
                cases.append(dict(name=f'{split}-{kind}-{i}',kind=kind,uniform=u,color=words([0,0,0,cov]),sampled=src,destination=dst))
        for i in range(count):
            normal=[(1,0),(0,1),(-1,0),(0,-1),(.75,.5),(.375,-.875),(1.5,.5)][i%7]
            width=[.125,.375,.75,1.5,3,6][i%6]
            dirs=[(1,0),(0,1),(.75,.5),(-.5,.75),(0,-1)]
            kdir=dirs[i%5];fdir=dirs[(i+2)%5]
            key=[width,[-.5,0,.25,.75][i%4],[0,.25,1,2][i%4],kdir[0]]
            fill=[kdir[1],width*1.5,[-.25,0,.5,.75][(i+1)%4],[0,.125,.75,1.5][i%4]]
            shape=[*fdir,[0,.25,.75,1][i%4],[-.5,0,.125,.375][i%4]]
            colors=[[rng.randrange(0,25)/32 for _ in range(3)]+[.375],[rng.randrange(0,17)/32 for _ in range(3)]+[.5]]
            u=[0]*128;u[104:124]=words(key+fill+shape+colors[0]+colors[1])
            tex=[]
            for y in range(8):
                for x in range(16):
                    # Exact dyadic sloped fields; independently varied magnitude and direction.
                    dist=(x-7)*[.125,.25,.5,1][i%4]+(y-3)*[0,.125,-.25][i%3]
                    nx,ny=normal
                    if i%9==0:
                        nx,ny=(normal[0]*(1+(x//2)%3/4),normal[1]*(1+(x//2)%3/4))
                    tex+=words([dist,nx,ny,rng.randrange(0,9)/8])
            cases.append(dict(name=f'{split}-highlight-{i}',kind='highlight',uniform=u,color=words([0,0,0,1]),sampled=tex,destination=[0]*512))
            if i%12==0:cases.append(dict(cases[-1],name=f'{split}-field-{i}',kind='field'))
    # Prospective second holdout, created only after the arithmetic was selected.
    rng=random.Random(983140)
    for i in range(48):
        normal=[(1,0),(0,1),(.375,-.875),(.75,.5),(1.5,.5)][i%5]
        width=[.25,.75,1.5,3][i%4]
        u=[0]*128
        u[104:124]=words([width,[-.5,0,.25][i%3],[0,.25,1][i%3],.75,.5,width*1.5,0,.5,-.5,.875,[0,.25,.75,1][i%4],[-.25,0,.125][i%3],.125,.25,.375,.5,.375,.125,.25,.5])
        tex=[]
        for y in range(8):
            for x in range(16):
                # Curved distance and independently varying normals sampled on owned quads.
                d=((x-7)**2+(y-3)**2)/32-1.5 if i%2 else (x-7)/4+(y-3)**2/32
                nx,ny=normal
                if i%3==0:
                    nx=nx+(y-3)/16
                    ny=ny+(x-7)/16
                    if nx==ny==0:nx=1
                tex+=words([d,nx,ny,rng.randrange(0,9)/8])
        cases.append(dict(name=f'prospective-highlight-{i}',kind='highlight',uniform=u,color=words([0,0,0,1]),sampled=tex,destination=[0]*512))
    # Interventions isolate directional weights from gain and color accumulation.
    for c in [c for c in cases if c['name'].startswith('prospective') and int(c['name'].split('-')[-1])%3==0]:
        for component in (0,1):
            u=c['uniform'][:];u[106]=u[111]=0
            u[116:124]=words(([1]*4+[0]*4) if component==0 else ([0]*4+[1]*4))
            cases.append(dict(c,name=c['name'].replace('prospective','isolate')+'-'+str(component),uniform=u))
    return cases
if __name__=='__main__':
    E.mkdir(parents=True,exist_ok=True)
    (E/'cases.json').write_text(json.dumps(generate(),separators=(',',':'))+'\n')
