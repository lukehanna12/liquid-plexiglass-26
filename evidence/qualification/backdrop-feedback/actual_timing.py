import lldb,json,struct,collections
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore');s=m.FindSection('__TEXT');sl=s.GetLoadAddress(t)-s.GetFileAddress()
spec={0x22dd026f0:'observer',0x22dd3d4f0:'materialTransaction',0x22dd3d544:'contentTransaction'}
for sym in m:
 n=sym.GetName() or ''
 if any(z in n for z in ['witness','metadata','descriptor','outlined','symbolic','specialization','modify','type_layout']):continue
 if any(z in n for z in ['SwiftUI.FluidSpringAnimation.animate','SwiftUI.SpringAnimation.animate','SwiftUI.DefaultAnimation.animate','SwiftUI.UnitCurveAnimation.animate','SwiftUI.BezierAnimation.animate','SwiftUI.Transaction.animation.setter','SwiftUI.CustomEventTrace.animationBegin','SwiftUI.CustomEventTrace.animationRetarget']):
  a=sym.GetStartAddress().GetFileAddress();spec[a]=n[:150]
sites={a+sl:n for a,n in spec.items()};bps=[t.BreakpointCreateByAddress(a) for a in sites]
rows=[];counts=collections.Counter()
for _ in range(750):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);n=sites.get(f.GetPC())
 if not n:break
 counts[n]+=1
 if counts[n]>5:continue
 row={'site':n}
 for reg in ('d0','d1','d2','d3'):
  e=lldb.SBError();v=f.FindRegister(reg).GetData().GetDouble(e,0);row[reg]=struct.pack('<d',v).hex() if e.Success() else None
 row['x0']=hex(f.FindRegister('x0').GetValueAsUnsigned());row['frames']=[str(th.GetFrameAtIndex(i).GetFunctionName())[:180] for i in range(min(7,th.GetNumFrames()))]
 rows.append(row)
for b in bps:b.SetEnabled(False)
print('TIMING',json.dumps({'counts':dict(counts),'rows':rows,'sites':{hex(k):v for k,v in spec.items()}}),flush=True)
