"""Explicit diagnostic operands, not recovered automatic producers."""
import json
import pathlib
import struct

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / 'evidence/qualification/native-refraction-v1'
BASE = ROOT / 'evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin'


def sources():
    # Exactly representable binary16 source texels, with two independently
    # patterned opaque seeds and two premultiplied varying-alpha seeds.
    for seed in range(4):
        out = bytearray()
        for y in range(32):
            for x in range(32):
                a = 1 if seed < 2 else (4 + (x + 3*y + seed) % 13) / 16
                c = ((x+1)/32, (y+1)/32, ((x*13+y*7+seed*3)%31+1)/32)
                if seed % 2:
                    c = (1-c[1], c[2], 1-c[0])
                out += struct.pack('<4e', *(v*a for v in c), a)
        yield bytes(out)


def cases():
    result = []
    # Straight edge, planar subpixel coordinates and independently varied
    # source matrices. No visual fitting, captured image or private source.
    profiles = [
        ('simple', 0, 0, 0, -8, -1, 0, [1/32,0,0,1/32]),
        ('inner', 1, 5, 0, -8, -1, 0, [1/32,0,0,1/32]),
        ('outer', 1, 0, 7, -8, -1, 1, [1/32,0,0,1/32]),
        ('mixed', 1, 5, 7, -8, -1, .75, [1/32,0,0,1/32]),
        ('reverse', 1, -3, 6, -1, -8, .5, [1/64,1/128,-1/32,1/64]),
        ('held', 1, 3.125, -4.375, -10, -2, .625, [-3/128,1/64,1/32,-1/128]),
        ('threshold', 1, 5, 7, -8, -1, 1, [1/32,0,0,1/32]),
        ('normal', 1, 5, 7, -8, -1, .75, [1/32,1/128,-1/64,1/32]),
        ('negative', 1, 5, 7, -8, -1, 1, [1/32,0,0,1/32]),
    ]
    for name, complex_, ia, oa, start, end, opacity, matrix in profiles:
        for seed in range(4):
            p = [24,32,-4 if name=='negative' else 4,0,1,0,0,1,1,1,4,0]
            if name == 'normal':
                p[4:8] = [.75,.125,-.5,1]
            b = bytearray(BASE.read_bytes())
            struct.pack_into('<12f', b, 0, *p)
            for off,v in zip([0,4,8,12,16,20,24,28,32,36,40], [*matrix,ia,1/8,oa,1/16,start,end,0]):
                struct.pack_into('<f',b,48+off,v)
            for off,v in zip([168,170,172,174,182,190,192,202,208],[-32,-16,-8,0,0,0,opacity,0,complex_]):
                struct.pack_into('<e',b,48+off,v)
            vertices = []
            for X,Y,sx,sy,u,v in [(-1,1,8,4,.375,.4375),(1,1,24,4,.625,.4375),(1,-1,24,12,.625,.5625),(-1,-1,8,12,.375,.5625)]:
                vertices.extend([X,Y,0,1,sx+(.125 if name=='threshold' else 0),sy,u,v])
            result.append(dict(name=f'{name}-{seed}',prefix=p,uniform=b.hex(),vertices=vertices,seed=seed,sourceWidth=32,sourceHeight=32,levels=1,format="half",sourceFiles=[f"source-{seed}.bin"]))
    # Existing independent actual Pass 17 producer/copy/bind/driver bytes.
    # Rebind the exact consumed 264 bytes to the same declared dimensions
    # with our own explicitly generated BGRA8 mips. Not the original source.
    handoffs = json.loads((ROOT/'evidence/qualification/native-binding-v2/cases.json').read_text())
    for i in (0,2,4,7,8,10,12,15):
        r = handoffs[i]
        binding = bytes.fromhex(r['hex'][0])
        p = list(struct.unpack_from('<12f',binding))
        hw,hh = p[:2]
        sw,sh = r['sourceDimensions']
        for seed in (0,1):
            # Long-axis straight side or the central portion of the short
            # edge; actual prefix and material words remain unchanged.
            vertices = []
            for X,Y,sx,sy,u,v in [(-1,1,-2,hh-16,.375,.4375),(1,1,2,hh-16,.625,.4375),(1,-1,2,hh,.625,.5625),(-1,-1,-2,hh,.375,.5625)]:
                vertices.extend([X,Y,0,1,sx,sy,u,v])
            result.append(dict(name=f'handoff-{i}-{seed}',prefix=p,uniform=(binding+bytes(8)).hex(),vertices=vertices,seed=seed,sourceWidth=sw,sourceHeight=sh,levels=3,format='bgra8',sourceFiles=[f'bgra-{sw}-{sh}-{seed}-{l}.bin' for l in range(3)],priorCase=i))
    return result


if __name__ == '__main__':
    DATA.mkdir(exist_ok=True)
    (DATA/'cases.json').write_text(json.dumps(cases(),indent=2)+'\n')
    for c in cases():
        if c['format'] != 'bgra8':
            continue
        for l,p in enumerate(c['sourceFiles']):
            sw,sh = c['sourceWidth']>>l,c['sourceHeight']>>l
            seed = c['seed']
            raw = bytes(v for y in range(sh) for x in range(sw) for v in ((x*13+y*7+seed*31+l*19)%256,(y*255)//sh,(x*255)//sw,255))
            (DATA/p).write_bytes(raw)
    for seed, raw in enumerate(sources()):
        (DATA/f'source-{seed}.bin').write_bytes(raw)
