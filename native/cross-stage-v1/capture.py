"""Prospective owned public-color -> explicit temporal/optical -> live drawable corpus.
Independent reference predicts from declared inputs, never captured optical words."""
import argparse,collections,copy,gzip,hashlib,importlib.util,json,math,os,random,struct,subprocess,sys,tarfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
E=ROOT/'evidence/qualification/native-cross-stage-v1'
def load(name,path):
    s=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
old=load('temporal',ROOT/'native/temporal-frame-v1/replay.py')
fb=old.fb
producer=load('producer',ROOT/'native/output-producer-v1/verify.py')
sys.path.insert(0,str(ROOT/'native/environment'))
from power_interval import transfer_base,fmul,matrix_words,P3
encoding=load('encoding',ROOT/'native/display-present-v1/capture.py')
sha=lambda b:hashlib.sha256(b).hexdigest()
dump=lambda x:(json.dumps(x,separators=(',',':'),sort_keys=True)+'\n').encode()
def power_model():
    d=ROOT/'evidence/qualification/native-output-producer-v1'
    m=json.loads((d/'manifest.json').read_bytes());k='power/coeff1.txt';a=m['files'][k];p=d/a['archive']
    assert sha(p.read_bytes())==m['archives'][a['archive']]
    with tarfile.open(p,'r:gz') as t:b=t.extractfile(k).read()
    assert sha(b)==a['sha256'] and len(b)==a['bytes']
    return producer.power_model(b)
def resolve(p,power):
    sp,*v=p;ws=list(map(producer.w,v));rgb=ws[:3]
    if sp!=1:rgb=[fmul(x,0x3d9e8391) if (b:=transfer_base(x)) is None else power(b,0x4019999a)|(x&0x80000000) for x in rgb]
    if sp==2:rgb=matrix_words(rgb,P3)
    pm=[fmul(x,ws[3]) for x in rgb]+[ws[3]]
    return rgb+[ws[3]],list(map(lambda x:old.bits(producer.f(x)),pm))
def layout(palette,width,height,salt):
    return [v for y in range(height) for x in range(width) for v in palette[(x*3+y*5+salt+(x*y)%7)%len(palette)]]
def generate():
    # The seeds, palette formulas, scene/stage choices and event times are
    # fixed before native capture. Source geometry is the qualified straight
    # strip ABI; no private automatic state producer is inferred.
    templates,_,_,_=old.generate();power=power_model()
    seqs=[];cs=[];mips={};src={};palettes={};resolved={}
    for i,q0 in enumerate(templates):
        q=copy.deepcopy(q0);name=f'cross-{i}';q['name']=name
        rng=random.Random((0x3409A1 if i<4 else 0x9CF340)+i*817)
        q['sources']=[name+'-0',name+'-1'];q['initials']=[]
        q['frames']=[]
        for gen,n in enumerate(q['sources']):
            p=[]
            for j in range(24):
                # Dyadic Float32 public input; balanced P3 colors avoid
                # signed source sampler's unresolved domain. Extended linear
                # and nonlinear colors still exercise the color resolver.
                sp=(j+i+gen)%3
                base=rng.randrange(4,27)/32
                rgb=[base+rng.randrange(-3,4)/64 for _ in range(3)]
                if j==0:rgb=[.03125,.0390625,.046875]
                if j==1:rgb=[1.0625,1.125,1.1875]
                a=[.25,.5,.75,1][(j+i+gen)%4]
                p.append([sp,*rgb,a])
            palettes[n]=p
            rs=[resolve(v,power) for v in p];resolved[n]=[v[0] for v in rs];pm=[v[1] for v in rs]
            # The actual Swift producer recreates these layouts from resolved
            # public colors, not from these expected half words.
            src[n+'.bin']=old.raw(layout(pm,32,32,0))
            q['initials'].append(layout(pm,64,4,11))
            mips[n]=dict(name=n,width=32,height=32,mipWidth=16,mipHeight=16,base=[0,0],limits=[0,0,31,31],noBase=False,source=n+'.bin')
        st=old.zero()
        for j,f in enumerate(q0['frames']):
            t=f['time']*1.125 # new exact dyadic times, identical-time visits retained
            g=f['generation'];v=f['visit'];st=old.step(st,t,v)
            p=max(0.,min(1.,st['position']))
            stages=copy.deepcopy(q['stages'])
            for tr in q['tracks']:
                x=tr['from']+(tr['to']-tr['from'])*p;s=stages[tr['stage']]
                if tr['kind']=='sdfX':
                    for k in range(4):s['vertices'][k*8+4]+=x
                else:s[tr['kind']]=old.h(x)
            n=f'{name}-f{j}';source=q['sources'][g%2];fmt=(i+j)%5
            cs.append(dict(name=n,initial=q['initials'][g%2],stages=stages,sources=[source],width=64,height=4,formatIndex=fmt))
            q['frames'].append(dict(name=n,time=t,generation=g,visit=v,position=old.W(st['position']),logical=st['logical'],finished=st['done'],cycle=st['cycle'],repeatStart=old.W(st['repeatStart']),formatIndex=fmt))
        seqs.append(q)
    return seqs,cs,mips,src,palettes,resolved
def probe_source():
    s=(ROOT/'native/temporal-frame-v1/Probe.swift').read_text()
    def replace(a,b):
        nonlocal s
        assert s.count(a)==1,a;s=s.replace(a,b)
    replace('import Foundation\nimport Metal','import Foundation\nimport Metal\nimport SwiftUI')
    replace('let width:Int?;let height:Int?}', 'let width:Int?;let height:Int?;let formatIndex:Int}')
    replace('let root=URL(fileURLWithPath:args[2]),out=URL(fileURLWithPath:args[3])', '''let root=URL(fileURLWithPath:args[2]),out=URL(fileURLWithPath:args[3])
precondition(ProcessInfo.processInfo.operatingSystemVersionString.contains("25F80"))
let palettes=try JSONDecoder().decode([String:[[Double]]].self,from:Data(contentsOf:root.appendingPathComponent("palettes.json")))
let spaces:[Color.RGBColorSpace]=[.sRGB,.sRGBLinear,.displayP3]
var premult=[String:[[UInt16]]](),records=[String:[[UInt32]]]()
for n in palettes.keys.sorted() {
 var ps=[[UInt16]](),rs=[[UInt32]]()
 for a in palettes[n]! {
  let c=Color(spaces[Int(a[0])],red:a[1],green:a[2],blue:a[3],opacity:a[4])
  let r=c.resolveHDR(in:EnvironmentValues())
  let v=[r.linearRed,r.linearGreen,r.linearBlue,r.opacity]
  rs.append(v.map(\\.bitPattern))
  ps.append([v[0]*v[3],v[1]*v[3],v[2]*v[3],v[3]].map{Float16($0).bitPattern})
 }
 premult[n]=ps;records[n]=rs
}
try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
try JSONSerialization.data(withJSONObject:records,options:[.sortedKeys]).write(to:out.appendingPathComponent("resolved.json"))
func publicLayout(_ n:String,_ width:Int,_ height:Int,_ salt:Int)->[UInt16] {
 let p=premult[n]!
 var words=[UInt16]()
 for y in 0..<height { for x in 0..<width { let i=(x*3+y*5+salt+(x*y)%7)%p.count; words.append(contentsOf:p[i]) }}
 return words
}
''')
    replace('let t=d.makeTexture(descriptor:td)!,b=try Data(contentsOf:root.appendingPathComponent(n+".bin"))','let t=d.makeTexture(descriptor:td)!,a=publicLayout(n,32,32,0)\n  let b=a.withUnsafeBytes{Data($0)}\n  try b.write(to:dir.appendingPathComponent("public-source.bin"))')
    replace(' c.initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}',' let initial=publicLayout(c.sources[0],w,h,11)\n try initial.withUnsafeBytes{Data($0)}.write(to:dir.appendingPathComponent("public-initial.bin"))\n initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}')
    replace(' c.initial.withUnsafeBytes{original.replace',' initial.withUnsafeBytes{original.replace')
    replace(' }\n}\nprint("completed",cases.count)',' }\n // Bind the same still-live optical target directly, never its CPU snapshot.\n LP34Present(d,queue,target,UInt(c.formatIndex),dir.path)\n}\nprint("completed",cases.count)')
    return s
def capture(output):
    output.mkdir(parents=True,exist_ok=False)
    seq,cs,mips,src,palettes,resolved=generate()
    (output/'palettes.json').write_bytes(dump(palettes));(output/'cases.json').write_bytes(dump(cs))
    main=output/'main.swift';main.write_text(probe_source())
    def cmd(a):
        r=subprocess.run(a,capture_output=True,text=True);print(' '.join(map(str,a))[:500],r.returncode,r.stdout[-1500:],r.stderr[-3500:],flush=True);assert r.returncode==0
    cap=ROOT/'native/spatial-frame-v1'
    cmd(['clang','-O2','-fobjc-arc','-c',str(cap/'Capture.m'),'-o',str(output/'capture.o')])
    cmd(['clang','-O2','-fobjc-arc','-c',str(HERE/'Boundary.m'),'-o',str(output/'boundary.o')])
    cmd(['swiftc','-O','-module-cache-path',str(output/'swift-cache'),'-import-objc-header',str(HERE/'Boundary.h'),str(main),str(output/'capture.o'),str(output/'boundary.o'),'-framework','AppKit','-framework','SwiftUI','-framework','Metal','-framework','QuartzCore','-o',str(output/'probe')])
    for rep in ('a','b'):
        cmd([str(output/'probe'),str(output/'cases.json'),str(output),str(output/rep)])
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('output',type=Path);a=p.parse_args();capture(a.output)
