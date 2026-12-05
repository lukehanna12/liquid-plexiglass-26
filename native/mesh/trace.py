"""Read actual bounded helper arguments/written fields in the owned public renderer.
No private mutation, pointer discovery, driver access or access-control workaround.
"""
import lldb,hashlib,struct,json
T=lldb.debugger.GetSelectedTarget();P=T.GetProcess()
spec={
 'emit':('CA::OGL::emit_sdf_bounds_internal',2932,'69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42'),
 'grid':('CA::OGL::generate_sdf_vertex_grid',324,'79496899e2eabc3e8093f0a5da399801527e84cacfff20f438d08397a615827e'),
 'quad':('CA::OGL::emit_quad_indices',464,'7f47ea492d1c9d19dcf3d248b48d5f7847c58e121898a38f765e09c913ba8535'),
 'transform':('CA::OGL::transform_vertices',156,'5fa459e64b6156c2a1330d1530c6631eaac0b97113ceac4b6d13139c38624867'),
 'indices':('CA::OGL::Context::array_indices_vec',128,'26dd7c35cfebcdaee59eed5d331eb4c54d6aef1bdcfde8c9e46c3d894036d546')}
def mem(addr,size):
    assert addr and 0<size<=4096
    e=lldb.SBError();b=P.ReadMemory(addr,size,e)
    assert e.Success() and len(b)==size,size
    return b
base={};body={}
for key,(name,size,sha) in spec.items():
    c=T.FindFunctions(name,lldb.eFunctionNameTypeAuto);assert c.GetSize()==1,(key,c.GetSize())
    a=c.GetContextAtIndex(0).GetSymbol().GetStartAddress();base[key]=a.GetLoadAddress(T)
    assert a.GetModule().GetUUIDString()=='C57B87A6-283C-3588-87EF-145BBEE8E257'
    body[key]=mem(base[key],size);assert hashlib.sha256(body[key]).hexdigest()==sha,key
def call(src,off,dst):
    w=struct.unpack_from('<I',body[src],off)[0];assert w>>26==0b100101
    d=w&0x3ffffff;d-=2**26 if d&2**25 else 0
    assert base[src]+off+4*d==base[dst]
grid_sites={0x7a4:6,0x924:4,0x9f8:4,0xac8:2}
draw_sites={0x7c8,0x7f4,0x944,0xa14,0xb20}
for off in grid_sites:call('emit',off,'grid')
for off in draw_sites:call('emit',off,'quad')
call('grid',0xd0,'transform');call('quad',0x17c,'indices')
sites={'emit':[0x7c,0x638,*grid_sites,*(x+4 for x in grid_sites),*draw_sites,*(x+4 for x in draw_sites),0xb30],
       'grid':[0xd0,0xf4], 'transform':[0x24,0x40,0x68], 'indices':[0,0x74]}
lookup={base[k]+off:(k,off) for k,ss in sites.items() for off in ss}
bps=[T.BreakpointCreateByAddress(x) for x in lookup]
assert all(b.GetNumLocations()==1 for b in bps)
active={};rows=[]
for _ in range(5000):
    P.Continue()
    if P.GetState()!=lldb.eStateStopped:break
    t=P.GetSelectedThread();f=t.GetFrameAtIndex(0);pc=f.GetPC();tid=t.GetThreadID()
    if pc not in lookup:continue
    key,off=lookup[pc]
    def reg(n):return f.FindRegister(n).GetValueAsUnsigned()
    def raw(n,size):
        e=lldb.SBError();b=f.FindRegister(n).GetData().ReadRawData(e,0,size)
        assert e.Success() and len(b)==size,n
        return b
    def stack(addr,size):
        assert reg('sp')<=addr and addr+size<=reg('x29')+0x10
        return mem(addr,size)
    if key=='emit' and off==0x7c:
        assert tid not in active
        active[tid]={'grid':None,'draws':[]};continue
    if tid not in active:continue
    r=active[tid]
    if key=='emit':
        if off==0x638:
            # verified local branch from Pass 08; ignore alternate, not reinterpret.
            r['backend']=bool(reg('w19'))
            if not r['backend']:r['prefix']=mem(reg('x20')+0xb0,48).hex()
        elif off in grid_sites:
            assert r['grid'] is None and not r['backend']
            n=reg('w2');assert n==grid_sites[off]
            r['_vertex_arg']=reg('x0')
            r['grid']={'site':hex(off),'count':n,'x':stack(reg('x3'),8*n).hex(),'y':stack(reg('x4'),8*n).hex(),'sdfX':stack(reg('x5'),4*n).hex(),'sdfY':stack(reg('x6'),4*n).hex(),'surface':bool(reg('x7')),'scaleArg':raw('s0',4).hex()}
        elif off-4 in grid_sites:
            g=r['grid'];assert g and 'vertices' not in g
            n=g['count'];ptr=r.pop('_vertex_arg')
            # Only writes proved by the retained grid/transform body: xyzw, sdf xy,
            # and uv when Surface is present. The remaining 16 bytes are not admitted.
            g['vertices']=[mem(ptr+i*48,32 if g['surface'] else 24).hex() for i in range(n*n)]
        elif off in draw_sites:
            if r.get('grid') is None:continue
            n=reg('x3');nv=reg('x4');assert n in (4,16,20,32,64) and nv==r['grid']['count']**2
            d={'site':hex(off),'count':n,'vertexCount':nv,'source':mem(reg('x2'),n*2).hex(),'prefix':mem(reg('x20')+0xb0,48).hex(),'expanded':[]}
            r['draws'].append(d);r['_draw']=True
        elif off-4 in draw_sites:
            r.pop('_draw',None)
        elif off==0xb30:
            assert not any(k.startswith('_') for k in r)
            rows.append(active.pop(tid))
    elif key=='grid':
        g=r.get('grid')
        if not g or 'vertices' in g:continue
        if off==0xd0:
            n=g['count']**2;assert reg('x2')==n and reg('x1')==r['_vertex_arg']
            g['positionInput']=stack(reg('x0'),n*32).hex()
        elif off==0xf4:
            g['uvOperands']={'reciprocal':raw('v0',8).hex(),'negativeOrigin':raw('v1',8).hex(),'scale':raw('s4',4).hex()}
    elif key=='transform':
        g=r.get('grid')
        if not g or 'vertices' in g:continue
        if off==0x24:g['transformFlags']=reg('w8')&31
        elif off==0x68:g['translation']=raw('v0',16).hex()
        elif off==0x40:
            n=g['count']**2
            # exact output of apply_to_point4, still in the caller's explicitly
            # sized grid stack array; no traversal through the Transform object.
            assert reg('x19')==n
            g['transformedDouble']=mem(reg('x21'),n*32).hex()
    elif key=='indices' and r.get('_draw'):
        d=r['draws'][-1]
        if off==0:
            assert '_pending' not in d
            d['_pending']=mem(reg('x1'),8).hex()
        elif off==0x74:
            assert '_pending' in d
            n=reg('w10');assert n in (4,6)
            d['expanded'].append({'quad':d.pop('_pending'),'count':n,'indices':mem(reg('x9'),2*n).hex()})
for bp in bps:bp.SetEnabled(False)
state=P.GetState()
assert state==lldb.eStateExited,('process did not exit',state)
result={'target':'25F80 / Apple M2','rows':rows}
if active:result['incompleteInvocations']=[{'gridReached':r.get('grid') is not None,'drawsReached':len(r['draws'])} for r in active.values()]
print('MESHTRACE '+json.dumps(result,sort_keys=True))
