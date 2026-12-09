"""Owned native vertex/independent fragment transport diagnostic."""
import json,gzip,struct,hashlib,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/control-uv-topology-v1'
def main():
 rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()));assert len(rows)==90
 data={}
 f=lambda v:struct.unpack('<f',struct.pack('<f',v))[0]
 for r in rows:
  assert r['a']==r['b'];wh,k,n=r['name'][:-4].split('-');w,h=map(int,wh.split('x'));raw=bytes.fromhex(r['a']);assert len(raw)==w*h*16
  data[wh,int(k),n]=raw
 out=[]
 for wh in sorted({k[0] for k in data}):
  w,h=map(int,wh.split('x'));raw=data[wh,0,'uv'];a=list(struct.iter_unpack('<4f',raw));errors=[]
  for k,n in enumerate((w,h)):
   count=[0]*5
   for i,v in enumerate(a):
    assert v[:2]==v[2:]
    p=(i%w if k==0 else i//w)+.5
    cand=[f(p/n),f(p*f(1/n)),f((p/n-.5)+.5),f(f((p-n/2)*f(1/n))+.5),f((p-n/2)*f(1/n)+.5)]
    for j,x in enumerate(cand):count[j]+=v[k]!=x
   errors.append(count)
  out.append(dict(size=[w,h],alternativeDiagonalExact=data[wh,1,'uv']==raw,singleTriangleExact=data[wh,2,'uv']==raw,candidateAxisResiduals=errors))
 assert len(out)==15 and sum(not r['alternativeDiagonalExact'] for r in out)==10
 assert next(r for r in out if r['size']==[192,64])['candidateAxisResiduals'][0][0]==2048
 receipt=dict(cases=90,dimensions=15,coordinateTopologies=3,comparedFloatWords=sum(len(r)//4 for r in data.values()),differentDiagonalCases=sum(not r['alternativeDiagonalExact'] for r in out),differentTriangleCases=sum(not r['singleTriangleExact'] for r in out),details=out,sourceHashes={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in [E/'UVSweep.swift',E/'observations.json.gz']})
 p=E/'receipt.json'
 if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
 else:assert json.loads(p.read_text())==receipt
 print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
