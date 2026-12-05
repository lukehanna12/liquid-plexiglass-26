"""Read only the verified owned-renderer instruction/call boundaries.
No descriptor pointer traversal, memory writes, or mesh execution claim.
"""
import lldb, hashlib, struct, json
T=lldb.debugger.GetSelectedTarget();P=T.GetProcess()
def symbol(name,size,sha):
    c=T.FindFunctions(name,lldb.eFunctionNameTypeAuto);assert c.GetSize()==1,name
    a=c.GetContextAtIndex(0).GetSymbol().GetStartAddress();v=a.GetLoadAddress(T)
    e=lldb.SBError();b=P.ReadMemory(v,size,e)
    assert e.Success() and hashlib.sha256(b).hexdigest()==sha,name
    return a,v
a,v=symbol('CA::OGL::emit_sdf_bounds_internal',2932,'69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42')
u,upload=symbol('CA::OGL::MetalBufferPool::encode_fragment_arg',368,'f8f785930cf52035e74dfc53d0b2291f7d61529ae0b95dd76d404816bf0c92db')
# 0x7c flag branch; 0x124 selected rectangle; 0x260 expanded union;
# 0x2ec external clip predicate; 0x5c0 material/assembly registers;
# 0x638 completed initial stores; grid and draw CALL sites; 0xb30 exit.
grid_sites={0x7a4:6,0x924:4,0x9f8:4,0xac8:2}
draw_sites={0x7c8,0x7f4,0x944,0xa14,0xa78,0xb20}
sites=[0x7c,0x124,0x260,0x2ec,0x308,0x358,0x378,0x3ec,0x3f8,1200,1324,0x5c0,0x638,0x644,*grid_sites,*draw_sites,0xb30]
bps=[T.BreakpointCreateByAddress(v+i) for i in sites]+[T.BreakpointCreateByAddress(upload)]
assert all(x.GetNumLocations()==1 for x in bps)
active={};rows=[]
for _ in range(1200):
    P.Continue()
    if P.GetState()!=lldb.eStateStopped:break
    t=P.GetSelectedThread();f=t.GetFrameAtIndex(0);pc=f.GetPC();off=pc-v;tid=t.GetThreadID()
    def reg(n):return f.FindRegister(n).GetValueAsUnsigned()
    def raw(n,size):
        e=lldb.SBError();b=f.FindRegister(n).GetData().ReadRawData(e,0,size)
        assert e.Success() and len(b)==size,n
        return b
    def num(n,fmt):return struct.unpack(fmt,raw(n,struct.calcsize(fmt)))[0]
    def mem(addr,size):
        e=lldb.SBError();b=P.ReadMemory(addr,size,e)
        assert e.Success() and len(b)==size,(hex(off),size)
        return b
    def stack(addr,size):
        assert reg('sp')<=addr and addr+size<=reg('x29')+0x10,(hex(off),size)
        return mem(addr,size)
    def sf(n):return num(n,'<f')
    def df(n):return num(n,'<d')
    if pc==upload:
        if tid not in active or reg('x1')!=1 or reg('x3') not in (264,272):continue
        if not any('emit_sdf_bounds_internal' in (t.GetFrameAtIndex(i).GetFunctionName() or '') for i in range(1,min(t.GetNumFrames(),16))):continue
        r=active[tid]
        # Only the actual source argument at index 1, limited to the supplied ABI length.
        r['uploads'].append({'size':reg('x3'),'alignment':reg('x4'),'hex':mem(reg('x2'),reg('x3')).hex()})
        continue
    if off==0x7c:
        assert tid not in active
        active[tid]={'flagsHigh':reg('x8')>>32,'grid':[],'draw':[],'uploads':[],'selection':{}}
        continue
    if tid not in active:continue
    r=active[tid]
    if off==0x124:
        r['source']=[df(n) for n in ('d2','d3','d0','d19')]
        r['areaScale']=sf('s16');r['outsets']=[sf('s1'),sf('s13')];r['offset']=[sf('s12'),sf('s11')]
        r['normalMatrixHex']=(raw('s8',4)+raw('s15',4)+stack(reg('sp')+0x50,4)+stack(reg('sp')+0x6c,4)).hex()
    elif off==0x260:
        r['faceHex']=stack(reg('sp')+0xc0,32).hex()
        r['shiftHex']=(raw('v6',16)+raw('v7',16)).hex()
        r['unionHex']=stack(reg('sp')+0xa0,32).hex()
    elif off==0x2ec:r['clipAccepted']=bool(reg('w0'))
    elif off==0x308:r['selection']['shapeFlags']=reg('w8')
    elif off==0x358:r['selection']['radiusWord']=raw('s4',4).hex()
    elif off in (0x378,0x3ec):r['selection']['cacheFlagByte']=reg('w11' if off==0x378 else 'w12')
    elif off==0x3f8:r['selection']['indirectPresent']=bool(reg('x10'))
    elif off in (1200,1324):
        r['selection']['mode']=4 if off==1200 else 5
        if off==1200:r['selection']['radius']=df('d2')
        else:r['selection']['normalized']=list(struct.unpack('<2f',raw('v2',8)))+[sf('s4'),sf('s5')]
    elif off==0x5c0:
        r.update(backend=bool(reg('w19')),surfacePresent=bool(reg('x21')),shifted=bool(reg('w9')),
                 threshold=df('d4'),extent=df('d18'),unInsetHalf=[sf('s0'),sf('s2')])
        r['assemblyHex']=(raw('v14',8)+raw('s6',4)+stack(reg('sp')+0x2c,4)+raw('s8',4)+raw('s15',4)+stack(reg('sp')+0x50,4)+stack(reg('sp')+0x6c,4)+raw('v21',8)+raw('s9',4)+raw('s10',4)).hex()
    elif off==0x638:
        # The two verified STORE destinations just executed, not a guessed descriptor.
        ptr=reg('x8')+0x190 if r['backend'] else reg('x20')+0xb0
        r['initialPrefix']=mem(ptr,48).hex()
    elif off==0x644:r['splitComparator']=[df('d4'),df('d5')]
    elif off in grid_sites:
        n=reg('w2');assert n==grid_sites[off]
        r['grid'].append({'site':hex(off),'count':n,'x':stack(reg('x3'),8*n).hex(),'y':stack(reg('x4'),8*n).hex(),'sdfX':stack(reg('x5'),4*n).hex(),'sdfY':stack(reg('x6'),4*n).hex()})
    elif off in draw_sites:
        r['draw'].append({'site':hex(off),'arg3':reg('w3'),'arg4':reg('w4'),'prefix':None if r['backend'] else mem(reg('x20')+0xb0,48).hex()})
    elif off==0xb30:
        rows.append(active.pop(tid))
for bp in bps:bp.SetEnabled(False)
assert not active,active
print('PREFIXTRACE '+json.dumps({'uuid':a.GetModule().GetUUIDString(),'state':P.GetState(),'rows':rows},sort_keys=True))
