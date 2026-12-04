import lldb,json,struct,collections
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore');s=m.FindSection('__TEXT');sl=s.GetLoadAddress(t)-s.GetFileAddress()
sites={a+sl:n for a,n in [(0x22da5ac8c,'merge'),(0x22da5b0c4,'lastTime'),(0x22da5b0cc,'startTime'),(0x22da5b114,'previous'),(0x22da5b12c,'blendDelta'),(0x22da5b134,'blendStart'),(0x22da5b164,'mergeTrue'),(0x22da5a104,'blend'),(0x22da5a140,'effectiveResponse'),(0x22da5a16c,'cap'),(0x22da5a1b8,'largeGap')]}
bps=[t.BreakpointCreateByAddress(k) for k in sites]
marker=t.BreakpointCreateByName('lp26_marker')
rows=[];counts=collections.Counter();phase=0
def read(ptr,n):
 e=lldb.SBError();v=p.ReadMemory(ptr,n,e)
 return v.hex() if e.Success() else None
for _ in range(1200):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);name=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 def dw(k):
  e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
  return struct.pack('<d',v).hex() if e.Success() else None
 if not name:
  if 'lp26_marker' in (f.GetFunctionName() or ''):
   phase=reg('w0');rows.append({'site':'marker','phase':phase})
   continue
  break
 counts[name]+=1
 if name=='cap' and counts[name]>12:continue
 row={'site':name,'phase':phase}
 for k in ['d0','d1','d3','d8','d9','d10','d13','d14','d15']:row[k]=dw(k)
 if name=='merge':row['params']=read(reg('x20'),24)
 if name=='previous':row['previous']=read(reg('x0'),24) if reg('x0') else None
 rows.append(row)
 if len(rows)>350:break
for b in bps:b.SetEnabled(False)
marker.SetEnabled(False)
print('RETARGET',json.dumps({'uuid':m.GetUUIDString(),'counts':dict(counts),'rows':rows}),flush=True)
