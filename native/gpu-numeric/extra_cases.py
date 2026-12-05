"""Disjoint seeded finite vector cases and all raw binary16 encodings."""
import random,struct

def w(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def h(x):return struct.unpack('<H',struct.pack('<e',x))[0]

def vectors():
    for seed in (0x1a8f25,0xa1db77):
        rng=random.Random(seed)
        for i in range(2048):
            a=w(rng.uniform(-16,16));b=w(rng.uniform(-8,8));c=w(rng.uniform(-16,16));t=w(rng.random());v=w(rng.uniform(-4,4))
            hs=[h(rng.uniform(-8,8)) for _ in range(3)]
            if i<256:c=a^0x80000000;hs[2]=hs[0]^0x8000
            yield (a,b,c,t,v,*hs)

def inputs():
    return {'half_unary':b''.join(struct.pack('<I',i) for i in range(65536)), 'vector_ops':b''.join(struct.pack('<8I',*r) for r in vectors())}
