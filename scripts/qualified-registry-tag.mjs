import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

const qualified=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?\.q\.(\d+)\.g[0-9a-f]{12}\.r\d+$/;
function runNumber(version){
 const match=typeof version==="string"&&qualified.exec(version);
 if(!match)throw Error("Unrecognized qualified registry version: "+JSON.stringify(version));
 return BigInt(match[1]);
}
export function selectQualifiedTag(tags,version,run){
 if(!tags||typeof tags!=="object"||Array.isArray(tags)||Object.hasOwn(tags,"error")||
    !Object.values(tags).every(v=>typeof v==="string"))throw Error("Invalid registry dist-tags response");
 const current=runNumber(version);
 if(!/^\d+$/.test(String(run))||current!==BigInt(run))throw Error("Qualified version/run mismatch");
 if(!Object.hasOwn(tags,"latest-qualified"))return version;
 const existing=tags["latest-qualified"];
 return runNumber(existing)>current?existing:version;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [file,version,run]=process.argv.slice(2);
 console.log(selectQualifiedTag(JSON.parse(readFileSync(file,"utf8")),version,run));
}
