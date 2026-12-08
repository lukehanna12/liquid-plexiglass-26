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
# Narrow residual boundary: arm only the retained typed subtract witness
# during the retained target-minus-position call, then close it.
spec={'entry':('SwiftUICore',0x22da59e0c),'residual':('SwiftUICore',0x22da5a530),'residualEnd':('SwiftUICore',0x22da5a534),'add':('SwiftUICore',0x22d26a3c0),'addEnd':('SwiftUICore',0x22d26a3c4),'descriptor':('DesignLibrary',0x23ffbca0c),'observer':('SwiftUICore',0x22dd026f0),'return':('SwiftUICore',0x22da5a894)}
sites={addr(*v):k for k,v in spec.items()}
bps={k:t.BreakpointCreateByAddress(addr(*v)) for k,v in spec.items()}
marker=addr('ControlTrace',0x0000000100008a64)
bps['marker']=t.BreakpointCreateByAddress(marker)
assert bps['marker'].GetNumLocations()==1
import pathlib
pathlib.Path('/private/tmp/lp26-pass29s.UQQUq0/probe/trace-joined-held-light.jsonl.ready').touch()
def arm(flag):
    for k in ('add','addEnd'):bps[k].SetEnabled(flag)
arm(False);rows=[];errors=[];current=None;pending=None;thread=None;complete=False;phase=0
def dw(f,k):
    e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
    if not e.Success():raise RuntimeError(str(e))
    return struct.pack('<d',v).hex()
for _ in range(2500):
    p.Continue()
    if p.GetState()!=lldb.eStateStopped:break
    th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
    def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
    if site is None:
        if f.GetPC()==marker:
            phase=reg('w0');rows.append({'site':'marker','phase':phase})
            if phase==99:complete=True;break
            continue
        errors.append('unexpected stop');break
    try:
        if site=='entry':
            current={'site':'spring','phase':phase,'time':dw(f,'d0'),'params':read(reg('x20'),24).hex(),'residuals':[]};thread=th.GetThreadID();pending=None;arm(False)
        elif site=='observer':rows.append({'site':'observer','phase':phase,'word':hex(reg('x0'))})
        elif site=='descriptor':rows.append({'site':'descriptor','phase':phase,'word':read(reg('x20')+0x114,33).hex()})
        elif current is None or thread!=th.GetThreadID():continue
        elif site=='residual':arm(True)
        elif site=='residualEnd':arm(False);pending=None
        elif site=='add':
            if resolve(reg('x19'))!=('libswiftCore.dylib',0x19402da54):continue
            if resolve(ptr(reg('x3')+0x28))!=('DesignLibrary',0x24002078c):continue
            a=reg('x0');pending=(a,{'lhs':snap(a),'rhs':snap(reg('x1'))})
        elif site=='addEnd' and pending is not None:
            a,q=pending;q['out']=snap(a);current['residuals'].append(q);pending=None
        elif site=='return':
            if current['residuals']:rows.append(current)
            current=None;arm(False)
    except Exception as e:errors.append({'site':site,'error':str(e)});break
for b in bps.values():b.SetEnabled(False)
print('PASS28C_TRACE',json.dumps({'swiftUUID':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'rows':rows,'errors':errors,'complete':complete},separators=(',',':')),flush=True)
