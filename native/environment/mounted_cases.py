"""Paired interventions and balanced factorial held-out states."""
import itertools
def cases():
 rows=[]
 # discovery full paired single variable controls across appearance/style/scheme
 for appearance,style,scheme in itertools.product(("aqua","dark","highAqua","highDark"),("regular","clear"),(0,1)):
  base=[appearance,style,scheme,0,1,2.,0,0,1,1]
  rows.append(("discovery",base))
  for lane,val in [(3,1),(4,0),(5,1.),(6,1),(7,1),(8,0),(9,0)]:
   q=base.copy();q[lane]=val;rows.append(("discovery",q))
 # heldout orthogonal design across combinations, separately from discovery.
 for i in range(64):
  a=i&3;style=(i>>2)&1;scheme=(i>>3)&1;rtl=(i>>4)&1;enabled=(i>>5)&1
  parity=lambda m:(i&m).bit_count()%2
  rows.append(("heldout",[("aqua","dark","highAqua","highDark")[a],("regular","clear")[style],scheme,rtl,enabled,(1.,2.)[parity(21)],parity(42),parity(19),parity(37),parity(54)]))
 return [(i,p,v) for i,(p,v) in enumerate(rows)]
if __name__=="__main__":
 for i,p,v in cases():print(i,p,*v)
