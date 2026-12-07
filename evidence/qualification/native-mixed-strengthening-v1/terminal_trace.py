"""Observe typed operands inside an owned SwiftUI material-changing process.
Only retained, previously identified call boundaries are used. No writes,
helper-body inspection, pointer invocation, or system process attachment.
"""
import lldb,json,struct,collections
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
mods={m.GetFileSpec().GetFilename():m for m in t.module_iter()}
assert mods['SwiftUICore'].GetUUIDString()=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
assert mods['DesignLibrary'].GetUUIDString()=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
def addr(module,a):return mods[module].ResolveFileAddress(a).GetLoadAddress(t)
def read(a,n):
    e=lldb.SBError();r=p.ReadMemory(a,n,e)
    if not e.Success():raise RuntimeError(str(e))
    return r
def ptr(a):return int.from_bytes(read(a,8),'little')&0xffffffffffff
def resolve(raw):
    a=t.ResolveLoadAddress(raw&0xffffffffffff)
    return a.GetModule().GetFileSpec().GetFilename(),a.GetFileAddress()
ids={}
def token(x):
    if x not in ids:ids[x]=len(ids)
    return ids[x]
def key(b):
    code=int.from_bytes(b[:8],'little')
    return {'baseTag':b[12],'baseCode':code if b[12]==192 and b[8:12]==bytes(4) and code<=21 else None,
            'subvariant':b[13],'frost':b[14],'options':b[16:24].hex(),'flags':b[24:32].hex(),
            'interaction':b[32],'optimization':b[33],'content':b[34],'layers':b[40:48].hex(),'scheme':b[48]}
def table(obj):
    exp=read(obj+0x20,1)[0]
    if exp>10:raise RuntimeError('unqualified extent')
    n=1<<exp
    mask=int.from_bytes(read(obj+0x40,((n+63)//64)*8),'little')
    mask &= (1<<n)-1 # retained native code masks sentinel bits in the final word
    return n,[i for i in range(n) if mask>>i&1]
def extra_key(raw):
    v=int.from_bytes(raw,'little')
    return {'word':raw.hex()} if v<65536 else {'opaque':token(v)}
stride=20 # Pinned layout witnessed and verified in Pass 23
def extra(obj):
    n,slots=table(obj);q={'identity':token(obj),'extent':n,'slots':slots}
    if slots:
        keys=ptr(obj+0x30);vals=ptr(obj+0x38)
        q['keys']=[extra_key(read(keys+8*i,8)) for i in slots]
        if stride is not None:q['values']=[read(vals+stride*i,20).hex() for i in slots]
    else:q['keys']=[];q['values']=[]
    return q
def snap(a,resolved=False):
    obj=ptr(a);n,slots=table(obj);entries=[]
    if slots:
        keys=ptr(obj+0x30);vals=ptr(obj+0x38)
        entries=[[i,key(read(keys+56*i,49)),read(vals+8*i,8).hex()] for i in slots]
    return {'sparseIdentity':token(obj),'extent':n,'entries':entries,'scalar':read(a+8,4).hex(),
            'pair':read(a+16,16).hex(),'extra':extra(ptr(a+(0x58 if resolved else 32)))}
# Only previously retained native solver/typed-norm and residual sites.
spec={'entry':('SwiftUICore',0x22da59e0c),'return':('SwiftUICore',0x22da5a894),
'early':('SwiftUICore',0x22da5a590),'norm1':('SwiftUICore',0x22da5a61c),'norm2':('SwiftUICore',0x22da5a63c),
'gate':('SwiftUICore',0x22da5a660),'tol':('SwiftUICore',0x22da5a738),'tolEnd':('SwiftUICore',0x22da5a73c),
'residual':('SwiftUICore',0x22da5a754),'compare':('SwiftUICore',0x22da5a788),
'finish':('SwiftUICore',0x22da5a818),'zero':('SwiftUICore',0x22da5a7ec),'continue':('SwiftUICore',0x22da5a790),
 'subStart':('SwiftUICore',0x22da5a530),'subStop':('SwiftUICore',0x22da5a534),
'add':('SwiftUICore',0x22d26a3c0),'addEnd':('SwiftUICore',0x22d26a3c4),
'scaleStart':('SwiftUICore',0x22da5a72c),'scaleStop':('SwiftUICore',0x22da5a730),
'scale':('SwiftUICore',0x22d26a668),'scaleEnd':('SwiftUICore',0x22d26a66c),
'norm':('DesignLibrary',0x2400205c0),'sum':('DesignLibrary',0x240020600),'normEnd':('DesignLibrary',0x240020604)}
sites={addr(*v):k for k,v in spec.items()}
bps={k:t.BreakpointCreateByAddress(addr(*v)) for k,v in spec.items()}
def arm(names,flag):
    for k in names:bps[k].SetEnabled(flag)
subsites=('add','addEnd');scalesites=('scale','scaleEnd')
def enable(flag):
    for k,b in bps.items():b.SetEnabled(flag and k not in (*subsites,*scalesites))
enable(False)
frames=[];errors=[];markers=[];phase=0;current=None;role=None;pending=None;thread=None;arithmetic=None
def dw(f,k):
    e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
    if not e.Success():raise RuntimeError(str(e))
    return struct.pack('<d',v).hex()
def close(reason):
    global current,role,pending
    if current is not None and current['norms']:
        current['end']=reason;frames.append(current)
    current=None;role=None;pending=None
for _ in range(8500):
    p.Continue()
    if p.GetState()!=lldb.eStateStopped:break
    th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
    def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
    if site is None:
        if 'lp23_marker' in (f.GetFunctionName() or f.GetSymbol().GetName() or ''):
            v=f.FindVariable('i');close('marker');phase=v.GetValueAsSigned() if v.IsValid() else reg('w0');markers.append(phase)
            if phase==99:break
            # Sample final settling phase only, not earlier high-frequency updates.
            enable(phase==51)
            continue
        errors.append({'phase':phase,'error':'unexpected stop'});break
    try:
        if site=='entry':
            close('nextEntry')
            current={'phase':phase,'time':dw(f,'d0'),'params':read(reg('x20'),24).hex(),'norms':[],'gates':[],'early':None,'arithmetic':[]}
            thread=th.GetThreadID()
        elif current is None or th.GetThreadID()!=thread:continue
        elif site=='return':
            close('return')
            if frames:enable(False)
        elif site=='subStart':arm(subsites,True);arithmetic=None
        elif site=='subStop':arm(subsites,False);arithmetic=None
        elif site=='scaleStart':arm(scalesites,True);arithmetic=None
        elif site=='scaleStop':arm(scalesites,False);arithmetic=None
        elif site=='add':
            if resolve(reg('x19'))!=('libswiftCore.dylib',0x19402da54):continue
            if resolve(ptr(reg('x3')+0x28))!=('DesignLibrary',0x24002078c):continue
            a=reg('x0');arithmetic=(a,{'op':'sub','lhs':snap(a),'rhs':snap(reg('x1'))})
        elif site=='addEnd' and arithmetic:
            a,q=arithmetic;q['out']=snap(a);current['arithmetic'].append(q);arithmetic=None
        elif site=='scale':
            if resolve(reg('x9'))!=('DesignLibrary',0x24002055c):continue
            a=reg('x20');arithmetic=(a,{'op':'scale','factor':dw(f,'d0'),'before':snap(a)})
        elif site=='scaleEnd' and arithmetic:
            a,q=arithmetic;q['after']=snap(a);current['arithmetic'].append(q);arithmetic=None
        elif site=='early':current['early']=reg('w0')&1
        elif site in ('norm1','norm2','tol','residual'):role=site;pending=None
        elif site=='norm' and role:
            pending={'role':role,'input':snap(reg('x20'))}
        elif site=='sum' and pending:
            pending.update(partial=dw(f,'d8'),extra=dw(f,'d0'))
        elif site=='normEnd' and pending:
            pending['total']=dw(f,'d0');current['norms'].append(pending);pending=None;role=None
        elif site in ('gate','tolEnd','compare','finish','zero','continue'):
            current['gates'].append({'site':site,'d0':dw(f,'d0'),'d1':dw(f,'d1'),'d8':dw(f,'d8'),'d9':dw(f,'d9')})
    except Exception as e:errors.append({'phase':phase,'site':site,'error':str(e)});break
close('stop');enable(False)
print('STRENGTHEN_TRACE',json.dumps({'swiftUUID':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'markers':markers,'frames':frames,'errors':errors},separators=(',',':')),flush=True)

