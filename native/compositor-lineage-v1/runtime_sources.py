"""Materialize finite runtime fixtures from retained owned texture words, never from uniform buffers."""
import gzip,json,sys,hashlib
from sample import rows,E
from mip_stages import generate
def run():
 cs,_,raws=rows()
 ms,mraw=generate()
 raw=dict(raws);lines=[]
 for c,(name,levels) in zip(ms,json.loads(gzip.decompress((E/'mip-stage-readbacks.json.gz').read_bytes())),strict=True):
  assert name==c['name']
  l,t,r,b=c['limits'];w=c['width'];cw,ch=r-l+1,b-t+1
  src=mraw[c['source']]
  crop=b''.join(src[(y*w+l)*8:(y*w+r+1)*8] for y in range(t,b+1))
  key=hashlib.sha256(crop).hexdigest()+'.bin';raw[key]=crop
  bx,by=c['base'];dw,dh=c['mipWidth'],c['mipHeight']
  lines.append(['C',name,cw,ch,bx-l,by-t,dw,dh,int(c['noBase']),key])
  for i,hexdata in enumerate(levels):
   shift=i if c['noBase'] else i-1
   a,z=(dw*2,dh*2) if shift<0 else (max(1,dw>>shift),max(1,dh>>shift))
   assert len(bytes.fromhex(hexdata))==a*z*8
   lines.append(['L',a,z,hexdata])
 chunks=[];index=[];offset=0
 for key,data in sorted(raw.items()):
  assert key==hashlib.sha256(data).hexdigest()+'.bin'
  index.append([key,offset,len(data)]);chunks.append(data);offset+=len(data)
 def tsv(a):return ''.join('\t'.join(map(str,r))+'\n' for r in a).encode()
 for name,data in [('runtime-source-words.bin',b''.join(chunks)),('runtime-source-index.tsv',tsv(index)),('mip-runtime.tsv',tsv(lines))]:
  p=E/name
  if '--write' in sys.argv:p.write_bytes(data)
  else:assert p.read_bytes()==data
 print('runtime source bytes',offset,'unique',len(raw),'mip cases',len(ms))
if __name__=='__main__':run()
