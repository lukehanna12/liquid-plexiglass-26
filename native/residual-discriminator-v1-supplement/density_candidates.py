from pathlib import Path
import sys,json,gzip,collections,inspect,math,struct,itertools
R=Path(__file__).resolve().parents[2];W=R/'evidence/qualification/native-residual-discriminator-v1-supplement';sys.path.insert(0,str(R/'native/spatial-frame-v1'))
import density as D,feedback as F
cs,ms,src=D.cases()
report={'stages':json.loads((W/'density-index.json').read_text())}
historical={n:caps for n,stages,caps in json.loads(gzip.decompress((D.E/'readbacks.json.gz').read_bytes()))}
raws=json.loads(gzip.decompress((W/'density-raw.json.gz').read_bytes()))
source=inspect.getsource(F.fg.evaluate)
models={'baseline':F.fg.evaluate}
# Finite arithmetic alternatives, not free parameter search.
repls={
 'halfCoverage':('coverage=sat(f(.5-f(d/max(width,f(.0001)))))','coverage=h(sat(f(.5-f(d/max(width,f(.0001))))))'),
 'reciprocalCoverage':('coverage=sat(f(.5-f(d/max(width,f(.0001)))))','coverage=sat(f(.5-f(d*f(1/max(width,f(.0001))))))'),
 'alphaCoverageLast':('alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))','alpha=h(f(f(f(opacity*SEVENTH)*acc[3])*coverage))'),
 'alphaSeparateHalf':('alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))','alpha=h(h(f(f(opacity*SEVENTH)*acc[3]))*coverage)'),
 'alphaHalfCoverageProduct':('alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))','alpha=h(h(f(f(opacity*SEVENTH)*coverage))*acc[3])'),
 'alphaDivide7':('alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))','alpha=h(f(f(f(opacity*coverage)*acc[3])/7))'),
 'separateUV':('f(u+k*v)','f(u+f(k*v))'),
 'separateUV2':('f(u-k*v)','f(u-f(k*v))'),
 'separateCenter':('f(u+r*v)','f(u+f(r*v))'),
 'separateAcc':('h(f(acc[i]+k*v))','h(f(acc[i]+f(k*v)))'),
 'halfTaps':('add(0,k,z);add(1,f(1-k),z);add(3,1,z);k=f(k-THIRD)','add(0,h(k),z);add(1,h(f(1-k)),z);add(3,1,z);k=f(k-THIRD)'),
 'attenuationSeparate':('atten=h(f(1-f(os+f(oe-os)*t)))','atten=h(f(1-f(os+f(f(oe-os)*t))))'),
}
for name,(a,b) in repls.items():
 assert a in source
 s=source.replace(a,b);ns=dict(F.fg.__dict__);exec(s,ns);models[name]=ns['evaluate']
stats=collections.defaultdict(collections.Counter);details=[]
for row in report['stages']:
 if row['kind']!='foreground':continue
 c=next(c for c in cs if c['name']==row['case']);s=c['stages'][row['stage']];w,h=c['width'],c['height']
 if 'captureBase' in s:
  levels=[F.words(bytes.fromhex(v)) for v in historical[c['name']][str(row['stage'])]]
 else:levels=F.predict(ms[c['sources'][0]],src[ms[c['sources'][0]]['source']])
 raw=F.words(bytes.fromhex(raws[row['hash']]))
 # Fixed four-column neighborhood at the two historical zero crossings; for other foreground stages include the same normalized region.
 xx=w//2
 group='heldout' if c['name'].startswith('heldout') else 'discovery'
 for y in range(s['scissor'][1],s['scissor'][1]+s['scissor'][3]):
  for x in range(max(s['scissor'][0],xx-2),min(s['scissor'][0]+s['scissor'][2],xx+4)):
   d,nx,ny=F.field(s,x,w);fw=F.f(abs(F.field(s,x^1,w)[0]-d));p=[.375+(x+.5)/(4*w),.4375+(y+.5)/(8*h),nx,ny,d,fw,1.]
   want=raw[(y*w+x)*4:(y*w+x+1)*4]
   def evaluate(fn,p):return list(map(F.word,fn(s,levels[0],p,sampler=lambda src,uv:F.sample([src],uv,0))))
   for n,fn in models.items():
    got=evaluate(fn,p);stats[n][group+'Residuals']+=sum(a!=b for a,b in zip(got,want));stats[n][group+'Words']+=4
   v=s['vertices'];r=F.f(v[4]+(v[12]-v[4])*(x+.5)/w-24)
   for n,q in [('exactZeroAtZero',[*p[:4],0 if r==0 else d,fw,1.]),('halfWidth',[*p[:5],F.h(fw),1.]),('analytic',[*p[:4],r,abs(v[12]-v[4])/w,1.])]:
    got=evaluate(F.fg.evaluate,q);stats[n][group+'Residuals']+=sum(a!=b for a,b in zip(got,want));stats[n][group+'Words']+=4
   if evaluate(F.fg.evaluate,p)!=want:details.append(dict(case=c['name'],stage=row['stage'],x=x,y=y,baseline=evaluate(F.fg.evaluate,p),want=want,zero=evaluate(F.fg.evaluate,[*p[:4],0,fw,1.])))
out=dict(stats=dict(stats),details=details,scope='Retained finite candidate neighborhood comparisons: no runtime replacement inferred from finite candidate selection.')
assert json.loads((W/'density-candidates.json').read_text())==json.loads(json.dumps(out))
print(json.dumps(out,separators=(',',':')))
