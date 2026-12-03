import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary');s=m.FindSection('__TEXT');sl=s.GetLoadAddress(t)-s.GetFileAddress()
sites={0x23ffb5fd8+sl:'selection',0x23ffb6048+sl:'return',0x23ffb5ffc+sl:'low',0x23ffb601c+sl:'high'}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
rows=[]
for _ in range(100):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 if not site:break
 if site=='selection':
  e=lldb.SBError();vals=[]
  for n in ('s2','s0'):
   vals.append(struct.pack('<f',f.FindRegister(n).GetData().GetFloat(e,0)).hex())
  word=p.ReadMemory(f.FindRegister('x22').GetValueAsUnsigned(),4,e).hex()
  rows.append({'site':site,'bounds':vals,'luminance':word,'schemeTag':f.FindRegister('w20').GetValueAsUnsigned()&1})
 if site in ('low','high','return'):
  e=lldb.SBError();w=p.ReadMemory(f.FindRegister('x19').GetValueAsUnsigned(),1,e)
  rows.append({'site':site,'schemeByte':w.hex() if e.Success() else None})
for b in bps:b.SetEnabled(False)
print('HYSTERESIS',json.dumps({'module':m.GetUUIDString(),'rows':rows}),flush=True)
