"""Fixed discovery/heldout public value inputs; no target outputs consulted."""
import random,struct,math
def f(x):return struct.unpack(">f",struct.pack(">f",x))[0]
def fw(x):return int.from_bytes(struct.pack(">f",x),"big")
def fv(x):return struct.unpack(">f",x.to_bytes(4,"big"))[0]
def dw(x):return int.from_bytes(struct.pack(">d",x),"big")
def dv(x):return struct.unpack(">d",x.to_bytes(8,"big"))[0]
def cases():
 for phase,seed in (("discovery",0x25f803),("heldout",0x25f813),("confirmation",0x25f823)):
  rng=random.Random(seed)
  edge=[]
  for center in [0x00000000,0x00000001,0x007fffff,0x00800000,fw(.04045),fw(1.),fw(2.)]:
   for delta in range(-3,4):
    v=center+delta
    if v>=0:
     edge.extend([fv(v),fv(v|0x80000000)])
  for i,x in enumerate(edge):
   for sp in range(3):
    yield phase,sp,[x,edge[(i+7)%len(edge)],edge[(i+19)%len(edge)],.5,.5,-.25,0.,-0.,0.]
  for i in range(512):
   # Shared Float32 values, with deliberate Double sub-ULP offsets.
   rgb=[f(rng.uniform(-2,3)) for _ in range(3)]
   a=f(rng.uniform(-.5,1.5));b=f(rng.uniform(-1,2));c=f(rng.uniform(-1,2))
   h=[-1.,-0.,0.,.25,1.,4.,16.]
   for sp in range(3):
    for offset in (0,1):
     values=[dv(dw(x)+offset) if x else x for x in rgb]
     yield phase,sp,values+[a,b,c,h[i%7],h[i//7%7],0.]
  # Deliberate signed LMS cancellation: construct b from independently
  # retained coefficient ratios, perturb adjacent Float32 words.
  for i in range(128):
   r=f(rng.uniform(-2,2));g=f(rng.uniform(-2,2))
   m=[(.4122214615345001,.5363325476646423,.05144599452614784),(.21190349757671356,.6806995272636414,.10739696025848389),(fv(0x3db4d7ec),fv(0x3e903d74),fv(0x3f214649))][i%3]
   b=f(-(f(r*m[0])+f(g*m[1]))/m[2])
   for delta in (-2,-1,0,1,2):
    yield phase,1,[r,g,fv(fw(b)+delta),.75,1.,1.,2.,.5,0.]
if __name__=="__main__":
 for _,sp,values in cases():print(str(sp)+" "+" ".join(f"{dw(x):016x}" for x in values))
