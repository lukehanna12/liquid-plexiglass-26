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
# Retained public-owned generic solver boundaries and typed dispatch
# only; do not inspect private helper bodies or invoke function pointers.
spec={
'entry':('SwiftUICore',0x22da59e0c),'return':('SwiftUICore',0x22da5a894),
'early':('SwiftUICore',0x22da5a590),'gate':('SwiftUICore',0x22da5a660),
'tol':('SwiftUICore',0x22da5a73c),'compare':('SwiftUICore',0x22da5a788),
'finish':('SwiftUICore',0x22da5a818),'zero':('SwiftUICore',0x22da5a7ec),
'continue':('SwiftUICore',0x22da5a790),
'add':('SwiftUICore',0x22d26a3c0),'addEnd':('SwiftUICore',0x22d26a3c4),
'scale':('SwiftUICore',0x22d26a668),'scaleEnd':('SwiftUICore',0x22d26a66c),
'norm':('DesignLibrary',0x2400205c0),'normSum':('DesignLibrary',0x240020600),'normEnd':('DesignLibrary',0x240020604),
'merge':('SwiftUICore',0x22da5ac8c),'mergeEnd':('SwiftUICore',0x22da5b164),
'descriptor':('DesignLibrary',0x23ffbca0c)}
sites={addr(*v):k for k,v in spec.items()}
bps={k:t.BreakpointCreateByAddress(addr(*v)) for k,v in spec.items()}
members=set(spec)-{'entry','merge','mergeEnd','descriptor'}
def enable_members(flag):
    for k in members:bps[k].SetEnabled(flag)
enable_members(False)
frames=[];markers=[];errors=[];descriptors=[];merges=[];current=None;phase=0;pending={};counts=collections.Counter();thread=None
def dw(f,k):
    e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
    if not e.Success():raise RuntimeError(str(e))
    return struct.pack('<d',v).hex()
def close(reason):
    global current
    if current is not None:
        current['end']=reason
        if current['ops']:
            frames.append(current)
            if sum(o['op']=='scale' for o in current['ops'])>=5:counts[phase]+=1
    current=None;pending.clear();enable_members(False)
for k in ('entry','merge','mergeEnd','descriptor'):bps[k].SetEnabled(False)
for _ in range(18000):
    p.Continue()
    if p.GetState()!=lldb.eStateStopped:break
    th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
    def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
    if site is None:
        if 'lp23_marker' in (f.GetFunctionName() or f.GetSymbol().GetName() or ''):
            v=f.FindVariable('i');close('marker');phase=v.GetValueAsSigned() if v.IsValid() else reg('w0');markers.append(phase)
            if phase==99:break
            # Observe only first two complete typed frames in each selected
            # update, no frame-clock inference from debugger delays.
            on=phase in (10,11,20,21,30,31)
            for k in ('entry','merge','mergeEnd','descriptor'):bps[k].SetEnabled(on)
            continue
        errors.append({'phase':phase,'error':'unexpected stop'});break
    try:
        if site=='entry':
            close('nextEntry')
            if counts[phase]>=1 or sum(x['phase']==phase for x in frames)>=12:
                for k in ('entry','merge','mergeEnd','descriptor'):bps[k].SetEnabled(False)
                continue
            current={'phase':phase,'time':dw(f,'d0'),'params':read(reg('x20'),24).hex(),'ops':[],'early':None,'gates':[]}
            thread=th.GetThreadID();enable_members(True)
        elif site=='merge':
            if len(merges)<30:merges.append({'phase':phase,'site':site,'params':read(reg('x20'),24).hex(),'time':dw(f,'d0')})
        elif site=='mergeEnd':
            if len(merges)<30:merges.append({'phase':phase,'site':site})
        elif site=='descriptor':
            if len(descriptors)<80:descriptors.append({'phase':phase,'frame':len(frames),'word':read(reg('x20')+0x114,33).hex()})
        elif current is None or th.GetThreadID()!=thread:continue
        elif site=='return':close('return')
        elif site=='early':current['early']=reg('w0')&1
        elif site in ('gate','tol','compare','finish','continue','zero'):
            current['gates'].append({'site':site,'d0':dw(f,'d0'),'d1':dw(f,'d1'),'d8':dw(f,'d8'),'d9':dw(f,'d9')})
        elif site=='add':
            dispatch=resolve(reg('x19'))
            if dispatch not in [('libswiftCore.dylib',0x19402da2c),('libswiftCore.dylib',0x19402da54)]:
                pending.pop('add',None);continue
            sub=dispatch[1]==0x19402da54
            raw=ptr(reg('x3')+(0x28 if sub else 0x20))
            if resolve(raw)!=('DesignLibrary',0x24002078c if sub else 0x240020758):
                pending.pop('add',None);continue
            a=reg('x0');pending['add']=(a,{'op':'sub' if sub else 'add','lhs':snap(a),'rhs':snap(reg('x1'))})
        elif site=='addEnd' and 'add' in pending:
            a,q=pending.pop('add');q['out']=snap(a);current['ops'].append(q)
        elif site=='scale':
            if resolve(reg('x9'))!=('DesignLibrary',0x24002055c):
                pending.pop('scale',None);continue
            a=reg('x20');pending['scale']=(a,{'op':'scale','factor':dw(f,'d0'),'before':snap(a)})
        elif site=='scaleEnd' and 'scale' in pending:
            a,q=pending.pop('scale');q['after']=snap(a);current['ops'].append(q)
        elif site=='norm':pending['norm']={'op':'norm','input':snap(reg('x20'))}
        elif site=='normSum' and 'norm' in pending:
            pending['norm'].update(partial=dw(f,'d8'),extraNorm=dw(f,'d0'))
        elif site=='normEnd' and 'norm' in pending:
            q=pending.pop('norm');q['total']=dw(f,'d0');current['ops'].append(q)
        if current is not None and len(current['ops'])>=220:close('operationCap')
    except Exception as e:
        errors.append({'phase':phase,'site':site,'error':str(e)});break
close('stop')
for b in bps.values():b.SetEnabled(False)
print('PASS24_TRACE',json.dumps({'swiftUUID':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'markers':markers,'frames':frames,'merges':merges,'descriptors':descriptors,'errors':errors},separators=(',',':')),flush=True)
