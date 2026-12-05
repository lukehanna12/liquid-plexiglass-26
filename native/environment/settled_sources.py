"""Generate owned settled probes without changing the initial receipt sources.
A stable model graph is three consecutive equal observations, at least 100 ms
apart. No comparison with retained expected output participates in settling.
"""
from pathlib import Path

HELPER = """
@MainActor func settledGraph(_ root:CALayer, _ window:NSWindow, _ app:NSApplication)->[[String:Any]] {
 var previous:Data?=nil
 var equal=0
 let deadline=ProcessInfo.processInfo.systemUptime+3
 repeat {
  RunLoop.current.run(until:Date().addingTimeInterval(0.1))
  CATransaction.flush()
  if app.isActive || window.isKeyWindow || window.isMainWindow{fatalError("inactive-only scope violated")}
  let g=graph(root)
  let raw=try! JSONSerialization.data(withJSONObject:g,options:[.sortedKeys])
  if raw==previous{equal+=1}else{equal=1}
  if equal>=3{return g}
  previous=raw
 } while ProcessInfo.processInfo.systemUptime<deadline
 fatalError("model graph did not settle")
}
"""
def source(name):
 p=Path(__file__).parent/name
 s=p.read_text()
 assert s.count("@MainActor func run()")==1
 s=s.replace("@MainActor func run()",HELPER+"\n@MainActor func run()")
 if name=="MountedEnvironment.swift":
  old='  let layers=graph(layer)'
  new='  let layers=settledGraph(layer,w,app)'
 elif name=="AppKitEnvironment.swift":
  old='"graph":graph(root.layer!)'
  new='"graph":settledGraph(root.layer!,w,app)'
 else:raise ValueError(name)
 assert s.count(old)==1
 return s.replace(old,new)

if __name__=="__main__":
 import sys
 Path(sys.argv[2]).write_text(source(sys.argv[1]))
