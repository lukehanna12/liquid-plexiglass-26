"""Predeclared direct owned background optical controls.

Constant/straight field and owned texture isolate arithmetic; no automatic
native material producer or private resource selection is inferred.
"""
import json, pathlib, struct
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'evidence/qualification/native-background-v1'
# Independent signed, HDR, zero-alpha and fractional-alpha source controls.
# Positive RGB and alpha only for spatial sampler; signed constants have
# an exact uniform sample at all coordinates.
COLORS=[(.125,.25,.5,1),(.1875,.375,.0625,.5),(.625,.125,.25,.375),(.75,.5,.875,1),(1.5,.25,.375,.75),(.03125,.0625,.125,.125),(.0,.0,.0,0),(.375,.625,.25,.875)]
FACE=[.5,.125,-.25,.0625,-.125,.75,.25,.125,.25,-.125,.5,.1875]
SHADOW=[.25,.125,.0625,.03125,-.125,.5,.125,.0625,.125,.25,.375,.09375]
BLEED=[.75,.125,0,.03125,.125,.5,.125,.0625,.125,0,.75,.09375]
def build_cases():
 rows=[]
 for seed in range(len(COLORS)):
  # All fixed inputs selected before draw; last two sources held out.
  for family in ('face','clamp','shadow','bleed','combined'):
   for wide in (0,1):
    for variant in range(4):
     p=[24,32,4,0,1,0,0,1,1,1,4,0]
     u=bytearray(272)
     struct.pack_into('<12f',u,0,*p)
     def f(i,x):struct.pack_into('<f',u,48+i,x)
     def h(i,x):struct.pack_into('<e',u,48+i,x)
     for i,x in zip(range(0,80,4),[1/32,0,0,1/32,0,1/8,0,1/8,-8,-1,0,0,0,1/8,0,1/8,0,0,0,.25]):f(i,x)
     for k,m in ((80,FACE),(104,BLEED),(128,SHADOW)):
      for i,x in enumerate(m):h(k+i*2,x)
     f(152,0);f(156,.75)
     for i,x in enumerate([1,0,0,0,-32,-16,-8,0,-3,1,0,0,1,0,0,0,0,-8,-1,0,0,1,wide,0]):h(160+i*2,x)
     edr=[1,.75,1.5,1.25][variant]
     if family in ('face','combined'):
      h(182,[.25,.5,.75,1][variant])
     if family in ('clamp','combined'):
      h(200,[.5,.75,1,1.25][variant]);h(202,variant%2)
      h(194,[0,.25,.5,.75][variant]);h(204,[.5,.75,1.25,1.5][variant])
     if family in ('shadow','combined'):
      f(152,[0,.25,.75,1][variant]);f(156,[.25,.5,.75,1][variant])
      h(190,[.25,.5,.75,1][variant]);f(64,-1.25)
     if family in ('bleed','combined'):
      h(180,[.25,.5,.75,1][variant]);h(184,1 if variant%2 else -1);h(186,0 if variant%2 else 1)
     if family=='shadow':
      # Negative mode eliminates the face; the shadow still evaluates.
      p[2]=-4;struct.pack_into('<f',u,8,-4.)
     left,right=(8,20) if family in ('face','clamp') else (21,27)
     vertices=[]
     for X,Y,sx,sy,x,y in [(-1,1,left,4,.375,.4375),(1,1,right,4,.625,.4375),(1,-1,right,12,.625,.5625),(-1,-1,left,12,.375,.5625)]:
      vertices.extend([X,Y,0,1,sx,sy,x,y])
     rows.append(dict(name=f'{family}-{seed}-{wide}-{variant}',prefix=p,uniform=u.hex(),vertices=vertices,seed=seed,edr=edr,bleed=family in ('bleed','combined'),sourceWidth=32,sourceHeight=32,levels=1,format='half',sourceFiles=[f'source-{seed}.bin']))
 return rows
def source(seed):return struct.pack('<4e',*COLORS[seed])*(32*32)
def build():
 DATA.mkdir(exist_ok=True)
 for seed in range(len(COLORS)):(DATA/f'source-{seed}.bin').write_bytes(source(seed))
 (DATA/'cases.json').write_text(json.dumps(build_cases(),indent=2)+'\n')
if __name__=='__main__':build()
