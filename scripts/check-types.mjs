import assert from "node:assert/strict";
import ts from "typescript";
import {fileURLToPath} from "node:url";
import {readFileSync} from "node:fs";
const root=new URL("../",import.meta.url);
const metadata=JSON.parse(readFileSync(new URL("package.json",root)));
const names=Object.entries(metadata.exports);
const files=names.map(([,v])=>fileURLToPath(new URL(v.types,root)));
const options={strict:true,noEmit:true,module:ts.ModuleKind.NodeNext,target:ts.ScriptTarget.ES2022,lib:["lib.es2022.d.ts","lib.dom.d.ts"]};
const program=ts.createProgram(files,options),checker=program.getTypeChecker();
const diagnostics=ts.getPreEmitDiagnostics(program);
if(diagnostics.length)throw Error(ts.formatDiagnosticsWithColorAndContext(diagnostics,{getCanonicalFileName:f=>f,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>"\n"}));
let count=0;
for(const [key,v] of names){
 const source=program.getSourceFile(fileURLToPath(new URL(v.types,root)));
 const symbol=checker.getSymbolAtLocation(source);
 const declared=checker.getExportsOfModule(symbol).filter(s=>{
  if(s.flags&ts.SymbolFlags.Alias)s=checker.getAliasedSymbol(s);
  return Boolean(s.flags&ts.SymbolFlags.Value);
 }).map(s=>s.name).sort();
 const runtime=Object.keys(await import(new URL(v.import,root).href)).sort();
 assert.deepEqual(declared,runtime,key+" runtime value exports");
 count+=runtime.length;
}
console.log(JSON.stringify({entrypoints:names.length,valueExports:count,typecheck:"passed"}));
