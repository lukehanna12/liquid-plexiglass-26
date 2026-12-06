"""Standalone portable candidate check, independent of captured native outputs."""
import json
import math
import pathlib
import struct
import subprocess

HERE = pathlib.Path(__file__).resolve().parent

def h(x): return struct.unpack('<e', struct.pack('<e',x))[0]
def f(x): return struct.unpack('<f', struct.pack('<f',x))[0]
def word(x): return struct.unpack('<H',struct.pack('<e',x))[0]
def sat(x): return max(0,min(1,x))

def expected(row):
    d,u,v,nx,ny,a,b,c,e,ia,ii,oa,oi,start,end,op,complex_,cov=row
    n=[h(f(f(a*nx)+f(b*ny))),h(f(f(c*nx)+f(e*ny)))]
    def coord(amount,inv):
        t=sat(h(-h(d)*h(inv)))
        r=sat(h(math.sqrt(h(h(2-t)*t))))
        shift=h(h(amount)-h(r*h(amount)))
        return [shift,h(h(u)+h(n[0]*shift)),h(h(v)+h(n[1]*shift))]
    w=h(op*h(sat(f(h(d)*f(1/f(end-start))+f(-start/f(end-start)))))) if complex_ and op>0 else 0
    return list(map(word,[*coord(ia,ii),*coord(oa,oi),w]))

def rows():
    profiles=[
        (0,0,0,-8,-1,0,[1/32,0,0,1/32]),
        (1,5,0,-8,-1,0,[1/32,0,0,1/32]),
        (1,0,7,-8,-1,1,[1/32,0,0,1/32]),
        (1,5,7,-8,-1,.75,[1/32,0,0,1/32]),
        (1,-3,6,-1,-8,.5,[1/64,1/128,-1/32,1/64]),
        (1,3.125,-4.375,-10,-2,.625,[-3/128,1/64,1/32,-1/128]),
        (1,5,7,-8,-1,1,[1/32,0,0,1/32]),
        (1,5,7,-8,-1,.75,[1/32,1/128,-1/64,1/32]),
        (1,5,7,-8,-1,1,[1/32,0,0,1/32]),
    ]
    for i,(complex_,ia,oa,start,end,op,m) in enumerate(profiles):
        for y in range(4):
            for x in range(64):
                d=-16+(x+.5)/4+(.125 if i==6 else 0)
                yield [d,.375+(x+.5)/256,.4375+(y+.5)/32,*([.75,-.5] if i==7 else [1,0]),*m,ia,1/8,oa,1/16,start,end,op,complex_,0 if i==8 else sat(.5-d/.25)]

def main():
    inp=list(rows());ref=[expected(r) for r in inp]
    module=(HERE/'coordinate-reference.mjs').as_uri()
    script=f"import fs from 'node:fs';import {{coordinateReference}} from {json.dumps(module)};const r=JSON.parse(fs.readFileSync(0,'utf8'));console.log(JSON.stringify(r.map(coordinateReference)));"
    js=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(inp),text=True))
    assert js==ref, 'JS word mismatch'
    print(f'Portable Python/JS: {len(inp)} rows, {len(inp)*7} exact words')
if __name__=='__main__':main()
