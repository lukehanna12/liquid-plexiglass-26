import {readFileSync} from "node:fs";
export const rows=name=>readFileSync(new URL("../evidence/qualification/native-window-state-v1/"+name+".tsv",import.meta.url),"utf8").trimEnd().split("\n").map(x=>x.split("\t"));
export function replay(api,raw){
 let suite="",state;
 return raw.map(([s,i,style,d,a,f,k,m,v,scheme,commit,revision,active,committedScheme,...words])=>{
  const observation={appActive:a==="1",frontmost:f==="1",key:k==="1",main:m==="1",visible:v==="1",scheme,displayScale:2};
  if(s!==suite){suite=s;state=api.nativeWindowMaterialState(observation);}
  else state=api.requestNativeWindowMaterial(state,observation);
  if(commit==="1")state=api.commitNativeWindowMaterial(state,state.revision);
  if(state.revision!==Number(revision)||state.committed.active!==(active==="1")||state.committed.scheme!==committedScheme)throw Error("Window state mismatch "+s+"/"+i);
  return {suite:s,index:Number(i),style,d:Number(d),observation,state,words};
 });
}
// Replay actual committed changes (and immediate lag controls) from the
// retained 240x48 geometry; other geometry is deliberately not bound.
export function frameCases(rows){
 let old="",previous="";
 return rows.filter(r=>{
  if(r.d!==48)return false;
  const k=r.state.committed.active+"/"+r.state.committed.scheme;
  const changed=r.suite!==old||previous!==k||r.state.requested.active!==r.state.committed.active||r.state.requested.scheme!==r.state.committed.scheme;
  old=r.suite;previous=k;
  return changed;
 });
}
