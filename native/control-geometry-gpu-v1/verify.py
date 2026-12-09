"""Compare independent owned Metal and physical WebGPU implementations to native specialization."""
import gzip,json,struct,hashlib,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/control-geometry-gpu-v1'
def load(p):return json.loads(gzip.decompress(p.read_bytes()))
def main():
 prior=load(ROOT/'evidence/qualification/control-specialized-geometry-v1/observations.json.gz')['cases']+load(ROOT/'evidence/qualification/control-geometry-arithmetic-v2/heldout.json.gz')['cases'];fresh=load(E/'fresh.json.gz')['cases']
 assert len(prior)==33 and len(fresh)==18
 data={k:bytes.fromhex(v) for k,v in load(E/'outputs.json.gz').items()}
 assert data['geometry-a.bin']==data['geometry-b.bin'] and data['fresh-model-a.bin']==data['fresh-model-b.bin'] and data['webgpu-0.bin']==data['webgpu-1.bin']
 metal=data['geometry-a.bin']+data['fresh-model-a.bin'];gpu=data['webgpu-0.bin'];assert metal==gpu and len(metal)==156672*2
 adapter=json.loads((E/'webgpu-meta.json').read_text());assert adapter['adapter']['vendor']=='apple' and adapter['adapter']['isFallbackAdapter']==False and adapter['adapter']['shaderF16'] and not adapter['messages']
 details=[];signed=[0]*4;nonzero=[0]*4
 for i,c in enumerate(prior+fresh):
  raw=bytes.fromhex(c['a']);assert c['a']==c['b'] and len(raw)==6144
  q=metal[i*6144:(i+1)*6144];z=[];n=[]
  for j,(a,b) in enumerate(zip(struct.iter_unpack('<H',raw),struct.iter_unpack('<H',q))):
   if a==b:continue
   if a[0]&0x7fff==b[0]&0x7fff==0:z.append([j,b[0],a[0]]);signed[j%4]+=1
   else:n.append([j,b[0],a[0]]);nonzero[j%4]+=1
  if i>=33:assert not z and not n
  details.append(dict(index=i,op=c['op'],variant=c['variant'],signedZero=z,numerical=n,nativeHash=hashlib.sha256(raw).hexdigest(),modelHash=hashlib.sha256(q).hexdigest()))
 assert signed==[0,431,222,0] and nonzero==[0]*4
 files=[E/'GeometryArithmetic.swift',E/'FreshGeometry.swift',E/'fresh.json.gz',E/'outputs.json.gz',E/'webgpu-meta.json',ROOT/'web/sampled-sdf-image-v1.wgsl',ROOT/'web/sampled-sdf-image-gpu-v1.mjs',ROOT/'evidence/qualification/control-specialized-geometry-v1/observations.json.gz',ROOT/'evidence/qualification/control-geometry-arithmetic-v2/heldout.json.gz']
 receipt=dict(cases=51,words=156672,freshWords=55296,signedZero=signed,numerical=nonzero,metalWebGPUExact=True,details=details,sourceHashes={str(p.relative_to(ROOT)):hashlib.sha256((ROOT/"benchmarks/baselines/control-successor/web-sampled-sdf-image-gpu-v1.mjs.initial" if p==ROOT/"web/sampled-sdf-image-gpu-v1.mjs" else p).read_bytes()).hexdigest() for p in files})
 p=E/'receipt.json'
 if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
 else:assert json.loads(p.read_text())==receipt
 print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
