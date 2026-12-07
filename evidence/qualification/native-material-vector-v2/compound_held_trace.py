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
stride=20 # Same target and witnessed 20-byte stride; verified at each norm entry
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
spec={
'add':('SwiftUICore',0x22d26a3c0),'addEnd':('SwiftUICore',0x22d26a3c4),
'scale':('SwiftUICore',0x22d26a668),'scaleEnd':('SwiftUICore',0x22d26a66c),
'norm':('DesignLibrary',0x2400205c0),'normSum':('DesignLibrary',0x240020600),'normEnd':('DesignLibrary',0x240020604),
'extra':('DesignLibrary',0x23ffce210),'entryKey':('DesignLibrary',0x23ffce3ac),'entryValue':('DesignLibrary',0x23ffce3b8),
'extraComponent':('DesignLibrary',0x23ffce40c),'extraEnd':('DesignLibrary',0x23ffce478),
'hdrNorm':('SwiftUICore',0x22d6d0c04),'hdrNormEnd':('SwiftUICore',0x22d6d0c30),
'get':('SwiftUICore',0x22d6d0914),'getEnd':('SwiftUICore',0x22d6d09d0),
'set':('SwiftUICore',0x22d6d09f4),'setEnd':('SwiftUICore',0x22d6d0ab4)}
ranges=[(0x22d6d0bf0,0x22d6d0c04,'scale','inplace'),(0x22d6d18f4,0x22d6d1908,'scale','inplace'),(0x22d6d1894,0x22d6d18bc,'add','out'),(0x22d6d193c,0x22d6d1964,'add','out'),(0x22d6d0ae4,0x22d6d0b0c,'add','inplace'),(0x22d6d1964,0x22d6d198c,'add','inplace'),(0x22d6d0bc8,0x22d6d0bf0,'sub','out'),(0x22d6d198c,0x22d6d19b4,'sub','out'),(0x22d6d1e24,0x22d6d1e4c,'sub','inplace')]
ops={}
for a,b,op,mode in ranges:
    for site,stage in ((a,'entry'),(b-4,'return')):
        label='hdr'+hex(a)+stage
        spec[label]=('SwiftUICore',site);ops[label]=(a,op,mode,stage)
sites={addr(*v):k for k,v in spec.items()}
bps={k:t.BreakpointCreateByAddress(addr(*v)) for k,v in spec.items()}
def set_hdr(enabled):
    for k in ops:bps[k].SetEnabled(enabled)
set_hdr(False)
markers=[];rows=[];errors=[];pending={};phase=0;counts=collections.Counter();thread=None
groups={'add':['add','addEnd'],'scale':['scale','scaleEnd'],'norm':['norm','normSum','normEnd'],
        'extra':['extra','entryKey','entryValue','extraComponent','extraEnd','hdrNorm','hdrNormEnd'],
        'get':['get','getEnd'],'set':['set','setEnd']}
caps={'add':8,'scale':8,'norm':6,'extra':8,'get':10,'set':10}
def emit(group,q):
    q['kind']=group;q['phase']=phase;rows.append(q);counts[group]+=1
    if counts[group]>=caps[group]:
        for k in groups[group]:bps[k].SetEnabled(False)
def clear_phase():
    counts.clear();pending.clear()
    for k,b in bps.items():b.SetEnabled(k not in ops)
def dw(f,k):
    e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
    if not e.Success():raise RuntimeError(str(e))
    return struct.pack('<d',v).hex()
for _ in range(18000):
    p.Continue()
    if p.GetState()!=lldb.eStateStopped:break
    th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
    def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
    if site is None:
        if 'lp23_marker' in (f.GetFunctionName() or f.GetSymbol().GetName() or ''):
            v=f.FindVariable('i');phase=v.GetValueAsSigned() if v.IsValid() else reg('w0');markers.append(phase);clear_phase()
            if phase==99:break
        else:errors.append({'phase':phase,'error':'unexpected stop'});break
        continue
    if thread is None:thread=th.GetThreadID()
    if th.GetThreadID()!=thread:
        errors.append({'phase':phase,'error':'unexpected thread'});break
    try:
        if site=='add':
            dispatch=resolve(reg('x19'))
            if dispatch not in [('libswiftCore.dylib',0x19402da2c),('libswiftCore.dylib',0x19402da54)]:
                pending.pop('add',None);continue
            sub=dispatch[1]==0x19402da54
            raw=ptr(reg('x3')+(0x28 if sub else 0x20))
            if resolve(raw)!=('DesignLibrary',0x24002078c if sub else 0x240020758):
                pending.pop('add',None);continue
            a=reg('x0');pending['add']=(a,{'subtract':sub,'lhs':snap(a),'rhs':snap(reg('x1')),'nestedHDR':[]});set_hdr(True)
        elif site=='addEnd' and 'add' in pending:
            a,q=pending.pop('add');q['out']=snap(a);emit('add',q);set_hdr(False);pending.pop('nested',None)
        elif site=='scale':
            if resolve(reg('x9'))!=('DesignLibrary',0x24002055c):
                pending.pop('scale',None);continue
            a=reg('x20');pending['scale']=(a,{'factor':dw(f,'d0'),'before':snap(a),'nestedHDR':[]});set_hdr(True)
        elif site=='scaleEnd' and 'scale' in pending:
            a,q=pending.pop('scale');q['after']=snap(a);emit('scale',q);set_hdr(False);pending.pop('nested',None)
        elif site in ops:
            a,op,mode,stage=ops[site]
            parent='add' if 'add' in pending else 'scale' if 'scale' in pending else None
            if stage=='entry':
                if parent is None:
                    pending.pop('nested',None);continue
                if op=='scale':
                    dst=reg('x20')
                    q={'site':hex(a),'op':op,'lhs':read(dst,20).hex(),'factor':dw(f,'d0')}
                else:
                    dst=reg('x8') if mode=='out' else reg('x0')
                    q={'site':hex(a),'op':op,'lhs':read(reg('x0'),20).hex(),'rhs':read(reg('x1'),20).hex()}
                pending['nested']=(parent,a,dst,q)
            elif 'nested' in pending:
                name,start,dst,q=pending['nested']
                if start==a and name in pending:
                    pending.pop('nested')
                    q['out']=read(dst,20).hex()
                    pending[name][1]['nestedHDR'].append(q)
        elif site=='norm':
            pending['norm']={'input':snap(reg('x20'))}
        elif site=='normSum' and 'norm' in pending:
            pending['norm'].update(partial=dw(f,'d8'),extraNorm=dw(f,'d0'))
        elif site=='normEnd' and 'norm' in pending:
            q=pending.pop('norm');q['total']=dw(f,'d0');emit('norm',q)
        elif site=='extra':
            obj=reg('x0')&0xffffffffffff
            pending['extra']={'table':extra(obj),'components':[]}
        elif site=='entryKey' and 'extra' in pending:
            pending['key']={'slot':reg('x8'),'key':extra_key(reg('x10').to_bytes(8,'little'))}
        elif site=='entryValue' and 'extra' in pending:
            s=reg('x10');i=reg('x8');q=pending['extra']
            if s!=20 or i not in q['table']['slots']:raise RuntimeError('unqualified extra value layout')
            if stride is not None and stride!=s:raise RuntimeError('changed extra stride')
            # Actual value witness stride and slot index at retained multiply-add.
            pending['component']={'slot':i,'stride':s,'storage':read(reg('x11')+s*i,20).hex()}
            if 'key' in pending:
                qk=pending.pop('key')
                if qk['slot']==i:pending['component']['key']=qk['key']
        elif site=='hdrNorm' and 'component' in pending:
            pending['component']['payload']=read(reg('x20'),20).hex()
        elif site=='hdrNormEnd' and 'component' in pending:
            pending['component']['norm']=dw(f,'d0')
        elif site=='extraComponent' and 'component' in pending and 'extra' in pending:
            q=pending.pop('component');q['operand']=dw(f,'d0')
            if q.get('payload')==q['storage'] and q.get('norm')==q['operand']:
                stride=q['stride']
            pending['extra']['components'].append(q)
        elif site=='extraEnd' and 'extra' in pending:
            q=pending.pop('extra');q['total']=dw(f,'d8');emit('extra',q);pending.pop('component',None)
        elif site=='get':
            pending['get']=(reg('x8'),{'input':read(reg('x20'),20).hex()})
        elif site=='getEnd' and 'get' in pending:
            a,q=pending.pop('get');q['output']=read(a,20).hex();emit('get',q)
        elif site=='set':
            pending['set']=(reg('x20'),{'input':read(reg('x0'),20).hex()})
        elif site=='setEnd' and 'set' in pending:
            a,q=pending.pop('set');q['output']=read(a,20).hex();emit('set',q)
    except Exception as e:
        errors.append({'phase':phase,'site':site,'error':str(e)});break
for b in bps.values():b.SetEnabled(False)
print('PASS23_TRACE',json.dumps({'swiftUUID':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),
    'markers':markers,'rows':rows,'errors':errors,'extraStride':stride},separators=(',',':')),flush=True)
