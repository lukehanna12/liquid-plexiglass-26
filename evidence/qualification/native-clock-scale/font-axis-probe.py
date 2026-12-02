"""Read only fvar/avar metadata and gvar tuple support coordinates (not glyph data)."""
import json, struct, sys
from collections import Counter
from pathlib import Path

p=Path(sys.argv[1] if len(sys.argv)>1 else "/System/Library/Fonts/SFNS.ttf")
b=p.read_bytes()
assert b[:4]==b"\0\1\0\0", "Unexpected sfnt container"
count=struct.unpack_from(">H",b,4)[0]
tables={tag.decode(): (offset,length) for tag,_,offset,length in struct.iter_unpack(">4sIII",b[12:12+16*count])}
o,_=tables["fvar"]
version,axesOffset,_,axisCount,axisSize,_,_=struct.unpack_from(">IHHHHHH",b,o)
axes=[]
for i in range(axisCount):
    tag,lo,default,hi,flags,_=struct.unpack_from(">4siiiHH",b,o+axesOffset+i*axisSize)
    axes.append(dict(tag=tag.decode(),minimum=lo/65536,default=default/65536,maximum=hi/65536,flags=flags))
o,_=tables["avar"]
major,minor,_,n=struct.unpack_from(">4H",b,o)
assert (major,minor,n)==(1,0,axisCount)
cursor=o+8
for axis in axes:
    n=struct.unpack_from(">H",b,cursor)[0]
    cursor+=2
    # Retain raw F2DOT14 coordinates. These are metadata only.
    axis["mapF2DOT14"]=[list(row) for row in struct.iter_unpack(">hh",b[cursor:cursor+4*n])]
    cursor+=4*n
o,_=tables["gvar"]
major,minor,n,sharedCount,sharedOffset,glyphCount,flags,dataOffset=struct.unpack_from(">4HIHHI",b,o)
assert (major,minor,n)==(1,0,axisCount)
def coords(pos):
    return struct.unpack_from(">"+str(n)+"h",b,pos)
shared=[coords(o+sharedOffset+i*n*2) for i in range(sharedCount)]
offsets=[x[0]*(1 if flags&1 else 2) for x in struct.iter_unpack(">I" if flags&1 else ">H",b[o+20:o+20+(glyphCount+1)*(4 if flags&1 else 2)])]
support=Counter()
glyphs=Counter()
# Only active-axis region headers. No outline, delta, phantom point or glyph ID is retained.
for i in range(glyphCount):
    start=o+dataOffset+offsets[i]
    if offsets[i]==offsets[i+1]:continue
    tupleCount,serialOffset=struct.unpack_from(">HH",b,start)
    pos=start+4
    keys=set()
    for _ in range(tupleCount&0xfff):
        size,index=struct.unpack_from(">HH",b,pos);pos+=4
        if index&0x8000:
            peak=coords(pos);pos+=n*2
        else:peak=shared[index&0xfff]
        if index&0x4000:
            lo=coords(pos);hi=coords(pos+2*n);pos+=4*n
        else:
            lo=tuple(min(x,0) for x in peak);hi=tuple(max(x,0) for x in peak)
        # Width and grade fixed at their default values; weight may vary.
        if peak[0] or peak[2] or not peak[1]:continue
        key=(lo[1],peak[1],hi[1],lo[3],peak[3],hi[3])
        support[key]+=1;keys.add(key)
    glyphs.update(keys)
    assert pos<=start+serialOffset
result={"schema":1,"axisMetadata":axes,"gvarGlyphCount":glyphCount,
        "scope":"Only axis and aggregate tuple-region headers at default width and grade; no glyph coordinates, deltas or glyph identifiers retained.",
        "opticalRegions":[{"optical":[*k[:3]],"weight":[*k[3:]],"tuples":support[k],"glyphs":glyphs[k]} for k in sorted(support)]}
print(json.dumps(result,indent=2,sort_keys=True))
