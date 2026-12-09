import lldb, json, struct, os
out=None
case=None
pending=None
end_bp=None
offsets=[0x34,0x3c,0x40,0x44,0x48,0x4c,0x50,0x54,0x58,0x5c,0x60,0x64,0x68,0x6c,0x70,0x74,0x78]
def reg(f,n):
    e=lldb.SBError()
    v=f.FindRegister(n).GetData().GetUnsignedInt32(e,0)
    if e.Fail(): raise RuntimeError(str(e))
    return v
def marker(f,b,d):
    global case
    case=reg(f,'w0')
    return False
def enter(f,b,d):
    global pending,end_bp
    assert pending is None
    p=f.GetThread().GetProcess()
    ptr=f.FindRegister('x0').GetValueAsUnsigned()
    fields=[]
    for o in offsets:
        e=lldb.SBError()
        data=p.ReadMemory(ptr+o,4,e)
        assert e.Success() and len(data)==4
        fields.append(struct.unpack('<I',data)[0])
    pending={'case':case,'in':[reg(f,'s'+str(i)) for i in range(3)],'fields':fields,'thread':f.GetThread().GetThreadID()}
    if end_bp is None:
        end_bp=p.GetTarget().BreakpointCreateByAddress(f.GetPC()+240)
        end_bp.SetScriptCallbackFunction('trace_tone.leave')
    return False
def leave(f,b,d):
    global pending
    assert pending and pending['case']==case and pending['thread']==f.GetThread().GetThreadID()
    pending['out']=[reg(f,'s'+str(i)) for i in range(3)]
    out.write(json.dumps(pending,separators=(',',':'))+'\n');out.flush()
    pending=None
    return False
def install(debugger,path):
    global out
    out=open(path,'w')
    t=debugger.GetSelectedTarget()
    t.BreakpointCreateByName('caseMarker').SetScriptCallbackFunction('trace_tone.marker')
    t.BreakpointCreateByName('CMMConvRWToneMapping::ReferenceWhiteToneMap(float, float, float) const').SetScriptCallbackFunction('trace_tone.enter')
