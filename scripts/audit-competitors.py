#!/usr/bin/env python3
"""Pinned public source inventory; never executes downloaded code."""
import concurrent.futures, hashlib, json, pathlib, re, subprocess, tempfile, time
ROOT = pathlib.Path(__file__).resolve().parents[1]
CANDIDATES = json.loads((ROOT / "benchmarks/competitors.json").read_text())["competitors"]
MAPPINGS = {m["repository"]:m for m in json.loads((ROOT / "benchmarks/operator-mappings.json").read_text())["mappings"]}
NON_SHARED = json.loads((ROOT / "benchmarks/non-shared-components.json").read_text())["records"]
PATTERNS = {
 "webgpu": r"\b(?:navigator\.gpu|GPUDevice|createRenderPipeline|createComputePipeline|@fragment|@compute)\b",
 "webgl": r"\b(?:webgl2?|WebGLRenderingContext|gl_FragColor|sampler2D)\b",
 "svg_displacement": r"\bfeDisplacementMap\b",
 "css_backdrop": r"\bbackdrop-filter\b",
 "analytic_geometry": r"\b(?:signed.distance|sdf|superellipse|supercircle|squircle)\b",
 "native_evidence_terms": r"\b(?:G14G|25F80|AIR SSA|Metal.*trace|native.*capture|native.*measurement|native.*benchmark)\b",
 "raster_displacement": r"\b(?:ImageData|createImageData|putImageData|displacementMap|displacementTexture|normalMap)\b",
 "mipmap": r"\b(?:mipmap|textureLod|textureSampleLevel|generateMipmap)\b",
 "interaction": r"\b(?:pointermove|pointerdown|spring|interactive)\b",
 "chromatic": r"\b(?:dispersion|chromatic)\b",
 "blur": r"\b(?:gaussian|blur|convolution)\b"
}
COMPILED = {k: re.compile(v, re.I) for k,v in PATTERNS.items()}
EXT = {".ts",".tsx",".js",".jsx",".mjs",".cjs",".css",".scss",".wgsl",".glsl",".vert",".frag",".html",".vue",".svelte",".rs",".dart",".kt",".md"}
SKIP = {"node_modules","dist","build","vendor","coverage",".git","third_party","public"}
def audit(c):
    start = time.monotonic()
    row = {**c,"status":"error","native_pixel_score":None}
    try:
        with tempfile.TemporaryDirectory(prefix="lp26-competitor-") as tmp:
            p=pathlib.Path(tmp)
            subprocess.run(["git","init","-q",tmp],check=True,timeout=10)
            subprocess.run(["git","-C",tmp,"-c","protocol.file.allow=never","fetch","--quiet","--depth=1",c["url"]+".git",c["revision"]],check=True,timeout=90,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
            sha=subprocess.check_output(["git","-C",tmp,"rev-parse","FETCH_HEAD"],text=True,timeout=10).strip()
            if sha!=c["revision"]:raise RuntimeError("revision mismatch")
            # Read blobs through Git, no checkout, no hooks/submodules/symlinks or dependency execution.
            tree=subprocess.check_output(["git","-C",tmp,"ls-tree","-r","-z","--long",sha],timeout=30).split(b"\0")
            eligible=[]
            full_tree=[]
            for entry in tree:
                if not entry:continue
                info,filename=entry.split(b"\t",1);mode,kind,oid,size=info.decode().split()
                name=filename.decode("utf-8","replace");fp=pathlib.PurePosixPath(name)
                full_tree.append({"path":name,"mode":mode,"type":kind,"blob":oid})
                if kind!="blob" or mode not in {"100644","100755"} or fp.suffix.lower() not in EXT or set(fp.parts)&SKIP or int(size)>500_000:continue
                eligible.append((name,oid,int(size)))
            mapping=MAPPINGS.get(c["repository"])
            row["operator_mapping_verified"]=False
            if mapping and mapping["revision"]==sha:
                for receipt in [mapping,*mapping.get("support",[])]:
                    observed=subprocess.check_output(["git","-C",tmp,"rev-parse",sha+":"+receipt["path"]],text=True,timeout=10).strip()
                    if observed!=receipt["blob"]:raise RuntimeError("reviewed operator blob mismatch")
                    lines=subprocess.check_output(["git","-C",tmp,"cat-file","blob",observed],timeout=10).decode("utf-8").splitlines()
                    lo,hi=receipt["lines"]
                    if not 1<=lo<=hi<=len(lines):raise RuntimeError("reviewed operator line range invalid")
                row["operator_mapping_verified"]=True
            verified_exclusions=[]
            for receipt in NON_SHARED:
                if receipt["repository"]!=c["repository"]:continue
                if receipt["revision"]!=sha or receipt["tree"]!=full_tree:
                    raise RuntimeError("non-shared component pinned tree mismatch")
                for a in receipt["anchors"]:
                    observed=subprocess.check_output(["git","-C",tmp,"rev-parse",sha+":"+a["path"]],text=True,timeout=10).strip()
                    lines=subprocess.check_output(["git","-C",tmp,"cat-file","blob",observed],timeout=10).decode("utf-8").splitlines()
                    if observed!=a["blob"] or not 1<=a["line"]<=len(lines) or a["anchor"] not in lines[a["line"]-1]:
                        raise RuntimeError("non-shared component source anchor mismatch")
                verified_exclusions.append(receipt["stage"])
            row["verified_non_shared_stages"]=verified_exclusions
            eligible.sort(key=lambda x:(not any(k in x[0].lower() for k in ("shader","glass","render","src/","lib/")),x[0]))
            evidence={k:[] for k in PATTERNS};count=0;total=0;h=hashlib.sha256()
            for name,oid,size in eligible:
                if count>=800 or total+size>16_000_000:break
                raw=subprocess.check_output(["git","-C",tmp,"cat-file","blob",oid],timeout=10)
                count+=1;total+=len(raw);h.update(name.encode()+b"\0"+raw)
                for i,line in enumerate(raw.decode("utf-8","replace").splitlines(),1):
                    for k,rx in COMPILED.items():
                        if len(evidence[k])<5 and rx.search(line):evidence[k].append({"file":name,"line":i,"blob":oid})
            row.update(status="scanned",eligible_files=len(eligible),scanned_files=count,scanned_bytes=total,scan_digest=h.hexdigest(),evidence=evidence)
    except Exception as e:row["error"]=str(e)[:500]
    row["elapsed_seconds"]=round(time.monotonic()-start,3)
    return row
def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool: rows=list(pool.map(audit,CANDIDATES))
    out=ROOT/"benchmark-output";out.mkdir(exist_ok=True)
    (out/"source-audit.json").write_text(json.dumps({"kind":"static source inventory, not fidelity or performance","rows":rows},indent=2)+"\n")
    scanned=sum(r["status"]=="scanned" for r in rows)
    print(json.dumps({"candidates":len(rows),"scanned":scanned,"errors":[r["repository"] for r in rows if r["status"]!="scanned"]},indent=2))
    if scanned<30:raise SystemExit("Fewer than 30 pinned sources successfully scanned")
if __name__=="__main__":main()
