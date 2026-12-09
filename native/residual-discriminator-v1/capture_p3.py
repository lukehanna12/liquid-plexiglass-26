import sys
from pathlib import Path
import json,gzip,subprocess,struct,collections,traceback
W=Path(sys.argv[1]).resolve();R=Path(__file__).resolve().parents[2];E=R/'evidence/qualification/native-display-edr-v1'
def f(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def h(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def run():
 p=W/'p3-probe';c=subprocess.run(['clang','-O2','-fobjc-arc','-framework','AppKit','-framework','Metal','-framework','CoreGraphics','-framework','QuartzCore',str(Path(__file__).with_name('P3Routes.m')),'-o',str(p)],capture_output=True,text=True);assert c.returncode==0,c.stderr
 rs=[]
 for rep in 'ab':
  r=subprocess.run([str(p)],capture_output=True,text=True);assert r.returncode==0,r.stderr[-2000:];rs.append([json.loads(l) for l in r.stdout.splitlines()])
 assert rs[0]==rs[1] and len(rs[0])==48
 (W/'p3-raw.json.gz').write_bytes(gzip.compress(json.dumps(rs[0],separators=(',',':'),sort_keys=True).encode(),mtime=0))
 d={(r['seed'],r['tag'],r['mode']):r for r in rs[0]};counts=collections.defaultdict(collections.Counter)
 for seed in range(4):
  for tag in (2,4):
   base=d[seed,tag,0]
   for mode in range(6):
    row=d[seed,tag,mode]
    assert not any(v for p in row['frames'][0] for v in p)
    counts[f'mode{mode}']['frame1To2Residuals']+=sum(x!=y for p,q in zip(row['frames'][1],row['frames'][2]) for x,y in zip(p,q))
    for i,(p,q) in enumerate(zip(base['frames'][1],row['frames'][1])):
     m=row['metadata'][i];target='srgbBitmap' if mode>=4 else 'p3Bitmap' if mode!=1 else 'retagBitmap'
     bitmap=[h(f(x)) for x in m[target]]
     c=counts[f'mode{mode}'];group='historical' if seed<2 else 'heldout'
     c[group+'Words']+=4;c[group+'ToOwnBitmap']+=sum(x!=y for x,y in zip(q,bitmap))
     if mode<4:c[group+'ToOriginalP3']+=sum(x!=y for x,y in zip(q,p))
     if seed<2 and mode in (0,4):
      old=next(r for r in (json.loads(l) for l in gzip.decompress((E/f'mounted-{seed}-a.jsonl.gz').read_bytes()).splitlines()) if r['dest']==(1 if mode==0 else 0) and r['tag']==tag and r['tone']==1)
      c['oldFrame1Residuals']+=sum(x!=y for x,y in zip(q,old['frames'][1][i]))
 result=dict(cases=48,runs=2,rows=rs[0],counts=counts,scope='Owned public CARenderer original tagged source, converted-retagged P3, explicit untagged mapped sRGB/P3; separate source-space and destination routes. No active system compositor access.')
 (W/'p3-routing.json.gz').write_bytes(gzip.compress(json.dumps(result,separators=(',',':'),sort_keys=True).encode(),mtime=0))
 print(json.dumps(dict(cases=48,counts=counts),separators=(',',':')))
run()
