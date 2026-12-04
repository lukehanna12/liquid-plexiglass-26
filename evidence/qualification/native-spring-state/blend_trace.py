import lldb,json,struct,collections
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore');s=m.FindSection('__TEXT');sl=s.GetLoadAddress(t)-s.GetFileAddress()
spec={0x22da5ac8c:'merge',0x22da5b0c4:'lastTime',0x22da5b0cc:'startTime',0x22da5b12c:'blendDelta',0x22da5b134:'blendStart',0x22da5b164:'mergeTrue',0x22da5a104:'blendInput',0x22da5a144:'blendOutput',0x22da5a170:'stiffness',0x22da5a1b8:'gapInput',0x22da5a1bc:'gapOutput'}
sites={a+sl:n for a,n in spec.items()}
bps={n:t.BreakpointCreateByAddress(a) for a,n in sites.items()}
marker=t.BreakpointCreateByName('lp26_marker')
phase=0;rows=[];counts=collections.Counter()
def read(ptr,n):
 e=lldb.SBError();v=p.ReadMemory(ptr,n,e)
 return v.hex() if e.Success() else None
for _ in range(650):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);n=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 def dw(k):
  e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
  return struct.pack('<d',v).hex() if e.Success() else None
 if not n:
  if 'lp26_marker' in (f.GetFunctionName() or ''):
   phase=reg('w0');rows.append({'site':'marker','phase':phase})
   if phase==4:break
   continue
  break
 counts[n]+=1
 row={'site':n,'phase':phase}
 keys={'merge':['d0'],'lastTime':['d8'],'startTime':['d8'],'blendDelta':['d0','d9'],'blendStart':['d8'],'mergeTrue':[],'blendInput':['d0','d1','d8','d13','d15'],'blendOutput':['d0'],'stiffness':['d0','d1','d2','d9'],'gapInput':['d8','d14'],'gapOutput':['d14','d8']}[n]
 row.update({k:dw(k) for k in keys})
 if n=='merge':row['params']=read(reg('x20'),24)
 rows.append(row)
 # Disable expensive repeated merge stops after enough complete sequences per phase.
 if n=='mergeTrue' and counts[n]==8:
  for k in ['merge','lastTime','startTime','blendDelta','blendStart','mergeTrue']:bps[k].SetEnabled(False)
 # Stop after a paired output; do not let debugger latency create extra work.
 if n=='blendOutput' and counts[n]==24:
  for k in ['blendInput','blendOutput']:bps[k].SetEnabled(False)
 if n=='stiffness' and counts[n]==40:bps[n].SetEnabled(False)
for b in bps.values():b.SetEnabled(False)
marker.SetEnabled(False)
print('BLEND_TRACE',json.dumps({'uuid':m.GetUUIDString(),'rows':rows,'counts':dict(counts)}),flush=True)
