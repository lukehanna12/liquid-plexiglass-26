"""Deterministic discovery and independent held-out explicit source controls."""
import math,random,struct,sys
from pathlib import Path
def word(x):return struct.pack('>d',x).hex()
def public_cases():
    rows=[]
    for seed in [92761,179362]:
        rng=random.Random(seed)
        vals=[-4,-1.5,-1,-.04045,-.0031308,-2**-20,-0.,0.,2**-20,.0031308,.04045,.5,1,1.5,4]
        for i in range(2048):
            sp=i%3
            if i<512:
                # Signed P3 cancellation and signed nonlinear threshold neighbors.
                x=rng.uniform(-2,2);y=-x*.28
                z=rng.choice(vals)
                if sp==2:
                    # Approximate inverse sRGB for linear cancellation candidate.
                    def enc(v):return math.copysign(12.92*abs(v) if abs(v)<.0031308 else 1.055*abs(v)**(1/2.4)-.055,v)
                    y=rng.uniform(-2,2);x=enc(-.183*y+math.ldexp(rng.choice([-1,0,1]),-22));y=enc(y)
                rgb=[x,y,z]
            else:rgb=[rng.choice(vals) if i%4==0 else rng.uniform(-4,4) for _ in range(3)]
            alpha=[0.,-0.,2**-20,.125,.5,.999,1.][i%7]
            rows.append((sp,*rgb,alpha))
    # New independently targeted P3 cancellation batch. Construct signed
    # channels so the *linear* sparse matrix terms nearly cancel, then
    # vary one input Float32 word around the candidate.
    rng=random.Random(814650)
    def f32(w):return struct.unpack('>f',struct.pack('>I',w))[0]
    def bits(x):return struct.unpack('>I',struct.pack('>f',x))[0]
    def enc(v):return math.copysign(12.92*abs(v) if abs(v)<=.0031308 else 1.055*abs(v)**(1/2.4)-.055,v)
    ratio=-f32(0xbe6617c2)/f32(0x3f9cc986)
    for i in range(2048):
        y=rng.uniform(-3,3)
        x=enc(ratio*y)
        x=f32(bits(x)+i%9-4)
        rows.append((2,x,enc(y),rng.choice([-2.,-0.,0.,.1,1.,2.]),[0.,2**-20,.125,.5,1.][i%5]))
    return rows
def half_words():
    h=[w for w in range(65536) if w&0x7c00!=0x7c00]
    rng=random.Random(724193)
    rows=[(w,h[(i*137)%len(h)],h[(i*251+1)%len(h)], [0,0x8000,0x3c00,0x3800,0xbc00,0x4000,w][i%7]) for i,w in enumerate(h)]
    assert len(rows)%256==0
    return rows
def float32_words():
    # Exact Float32 neighbors of all UNORM midpoint thresholds, selected
    # signed half midpoint/overflow frontiers, and independent mixed words.
    def bits(v):return struct.unpack('<I',struct.pack('<f',v))[0]
    rng=random.Random(319093)
    words=[]
    for i in range(255):
        w=bits((i+.5)/255)
        words.extend(range(w-4,w+5))
    for h in range(0,0x7bff,37):
        x=struct.unpack('<e',struct.pack('<H',h))[0]
        y=struct.unpack('<e',struct.pack('<H',h+1))[0]
        w=bits((x+y)/2)
        words.extend([w-1,w,w+1])
    for v in [0.,2**-149,2**-126,2**-25,2**-24,2**-14,.5,1.,65504.,65520.,65536.,3.4028234663852886e38]:
        w=bits(v)
        words.extend(range(max(0,w-2),min(0x7f7fffff,w+2)+1))
    words+= [w|0x80000000 for w in words]
    for i in range(8192):
        w=rng.getrandbits(32)
        if w&0x7f800000==0x7f800000:w^=0x00800000
        words.append(w)
    while len(words)%256:words.append(rng.choice(words))
    return [(w,words[(i*137+1)%len(words)],words[(i*251+7)%len(words)],words[(i*89+13)%len(words)]) for i,w in enumerate(words)]
def main():
    out=Path(sys.argv[1])
    (out/'public.txt').write_text(''.join(str(r[0])+' '+' '.join(map(word,r[1:]))+'\n' for r in public_cases()))
    (out/'half.bin').write_bytes(b''.join(struct.pack('<4H',*r) for r in half_words()))
    (out/'float32.bin').write_bytes(b''.join(struct.pack('<4I',*r) for r in float32_words()))
if __name__=='__main__':main()
