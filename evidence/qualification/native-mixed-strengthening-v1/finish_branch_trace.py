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
# Only retained solver instructions, branch operands and typed norm witness.
# At the taken gate, the saved state/metadata registers still describe the
# two actual preceding norm operands; read them only when typed norm dispatch
# confirms DesignLibrary material at the tolerance site.
spec={'taken':('SwiftUICore',0x22da5a6d8),'return':('SwiftUICore',0x22da5a894),
'tol':('SwiftUICore',0x22da5a738),'tolEnd':('SwiftUICore',0x22da5a73c),
'residual':('SwiftUICore',0x22da5a754),'compare':('SwiftUICore',0x22da5a788),
'finish':('SwiftUICore',0x22da5a818),'zero':('SwiftUICore',0x22da5a7ec),'continue':('SwiftUICore',0x22da5a790),
'norm':('DesignLibrary',0x2400205c0),'sum':('DesignLibrary',0x240020600),'normEnd':('DesignLibrary',0x240020604)}
sites={addr(*v):k for k,v in spec.items()}
bps={k:t.BreakpointCreateByAddress(addr(*v)) for k,v in spec.items()}
def arm(flag):
    for k,b in bps.items():b.SetEnabled(flag and k!='taken')
arm(False);bps['taken'].SetEnabled(False)
frames=[];errors=[];markers=[];phase=0;current=None;role=None;pending=None;thread=None;ptrs=None
def dw(f,k):
    e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
    if not e.Success():raise RuntimeError(str(e))
    return struct.pack('<d',v).hex()
for _ in range(2000):
    p.Continue()
    if p.GetState()!=lldb.eStateStopped:break
    th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
    def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
    if site is None:
        if 'lp23_marker' in (f.GetFunctionName() or f.GetSymbol().GetName() or ''):
            v=f.FindVariable('i');phase=v.GetValueAsSigned() if v.IsValid() else reg('w0');markers.append(phase)
            if phase==99:break
            bps['taken'].SetEnabled(phase==51 and not frames)
            continue
        errors.append({'phase':phase,'error':'unexpected stop'});break
    try:
        if site=='taken':
            # x24 is the actual norm dispatch function used immediately before
            # the branch. Require its exact known material target before any
            # metadata or vector access.
            if resolve(reg('x24'))!=('DesignLibrary',0x2400205c0):continue
            state=reg('x25');meta=reg('x28')
            offs=[int.from_bytes(read(meta+i,4),'little',signed=True) for i in (0x24,0x28)]
            if not all(0<=i<=4096 for i in offs):raise RuntimeError('unqualified state offsets')
            # x29 saved target pointer and x27 residual follow retained instructions.
            target=ptr(reg('x29')-0xe0)
            current={'phase':phase,'gate':{'max':dw(f,'d0'),'threshold':dw(f,'d1')},
              'velocity':snap(state+offs[0]),'acceleration':snap(state+offs[1]),'target':snap(target),'residual':snap(reg('x27')),
              'norms':[],'gates':[],'offsets':offs}
            thread=th.GetThreadID();arm(True);bps['taken'].SetEnabled(False)
        elif current is None or thread!=th.GetThreadID():continue
        elif site=='return':
            frames.append(current);current=None;arm(False)
        elif site in ('tol','residual'):role=site;pending=None
        elif site=='norm' and role:
            pending={'role':role,'input':snap(reg('x20'))}
        elif site=='sum' and pending:pending.update(partial=dw(f,'d8'),extra=dw(f,'d0'))
        elif site=='normEnd' and pending:
            pending['total']=dw(f,'d0');current['norms'].append(pending);pending=None;role=None
        elif site in ('tolEnd','compare','finish','zero','continue'):
            current['gates'].append({'site':site,'d0':dw(f,'d0'),'d1':dw(f,'d1'),'d8':dw(f,'d8'),'d9':dw(f,'d9')})
    except Exception as e:errors.append({'phase':phase,'site':site,'error':str(e)});break
arm(False);bps['taken'].SetEnabled(False)
print('BRANCH_TRACE',json.dumps({'swiftUUID':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'markers':markers,'frames':frames,'errors':errors},separators=(',',':')),flush=True)
