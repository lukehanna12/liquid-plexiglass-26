"""Independent deterministic word inputs. All float-to-int operands are in [-4,4]."""
import struct, random
def w(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def h(x):return struct.unpack('<H',struct.pack('<e',x))[0]
EDGE=[0,0x80000000,1,0x80000001,0x007fffff,0x807fffff,0x00800000,0x80800000,0x00800001,0x3f000000,0x3f7fffff,0x3f800000,0x3f800001,0xbf800000,0x40000000,0xc0000000,0x7f7fffff,0xff7fffff,0x477fe000,0x47800000,0x33000000,0x33800000,0x38800000,0x387fffff,0x3fc00000,0xbfc00000,0x7f800000,0xff800000,0x7fc12345,0x7f812345,0xffc12345]
HEDGE=[0,0x8000,1,0x8001,0x3ff,0x83ff,0x400,0x8400,0x3bff,0x3c00,0x3c01,0xbc00,0x4000,0x7bff,0xfbff,0x7c00,0xfc00,0x7e01,0x7c01,0xfe01]
def corpus(seed,heldout):
    rng=random.Random(seed)
    def make(a,b,c,i):
        # Positive inputs for sqrt/log/pow, bounded angles and exponents.
        u=w((i%1024+1)/256)
        v=w(((i*73)%2049-1024)/256)
        hs=[HEDGE[(i*j+q)%len(HEDGE)] if i<1024 else rng.randrange(65536) for j,q in [(1,0),(7,3),(13,6)]]
        return (a,b,c,u,v,*hs)
    if not heldout:
        for i,a in enumerate(EDGE):
            for j,b in enumerate(EDGE):yield make(a,b,EDGE[(i+j*7)%len(EDGE)],i*len(EDGE)+j)
        # Actual FMA-vs-mul/add cancellation cases, including underflow.
        for i in range(256):
            a=0x3f800001+i;b=0x3f7fffff-i
            af=struct.unpack('<f',struct.pack('<I',a))[0];bf=struct.unpack('<f',struct.pack('<I',b))[0]
            yield make(a,b,w(-struct.unpack('<f',struct.pack('<f',af*bf))[0]),1024+i)
    for i in range(2048):
        a,b,c=[rng.getrandbits(32) for _ in range(3)]
        yield make(a,b,c,2048+i)
def ordinary():
    # New held-out numerical inputs, independent of the earlier angle grid.
    r=random.Random(28401359)
    for i in range(2048):
        a=w(r.uniform(-16,16));b=w(r.uniform(.125,16)*(-1 if i&1 else 1));c=w(r.uniform(-32,32))
        af=struct.unpack('<f',struct.pack('<I',a))[0];bf=struct.unpack('<f',struct.pack('<I',b))[0]
        if i<512:c=w(-struct.unpack('<f',struct.pack('<f',af*bf))[0])
        u=w(2**r.uniform(-8,2));v=w(r.uniform(-4,4))
        hs=[h(r.uniform(.25,4)*(-1 if r.randrange(2) else 1)) for _ in range(3)]
        yield (a,b,c,u,v,*hs)
def narrowing():
    # Every adjacent nonnegative finite binary16 pair: exact midpoint and
    # adjacent binary32 values; both signs, plus overflow and special inputs.
    for i in range(0x7bff):
        a=struct.unpack('<e',struct.pack('<H',i))[0];b=struct.unpack('<e',struct.pack('<H',i+1))[0]
        mid=w((a+b)/2)
        for j in (mid-1,mid,mid+1):yield j;yield j|0x80000000
    mid=w(65520.)
    for j in (mid-1,mid,mid+1,*EDGE):yield j;yield j|0x80000000
def inputs():
    return {'discovery':b''.join(struct.pack('<8I',*r) for r in corpus(591827,False)),
            'heldout':b''.join(struct.pack('<8I',*r) for r in corpus(879241,True)),
            'ordinary':b''.join(struct.pack('<8I',*r) for r in ordinary()),
            'narrow':b''.join(struct.pack('<I',r) for r in narrowing())}
