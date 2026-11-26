#!/usr/bin/env python3
"""Score aligned raw RGBA8 captures; never infer missing native or competitor frames."""
import argparse, hashlib, json, math, pathlib
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def frame(root, entry):
    p=root / entry["file"]
    if not p.is_file() or digest(p)!=entry["sha256"]:raise ValueError("missing/modified frame: "+str(p))
    w,h=entry["width"],entry["height"]
    if not isinstance(w,int) or not isinstance(h,int) or w<=0 or h<=0 or w*h>16_777_216:raise ValueError("invalid dimensions")
    b=p.read_bytes()
    if len(b)!=w*h*4:raise ValueError("invalid RGBA length")
    return b
def compare(a,b,w,h,roi):
    x,y,rw,rh=roi
    if not all(isinstance(t,int) for t in roi) or x<0 or y<0 or rw<=0 or rh<=0 or x+rw>w or y+rh>h:raise ValueError("invalid ROI")
    n=rw*rh*3;total=squared=0;maximum=0
    for j in range(y,y+rh):
        for i in range(x,x+rw):
            off=(j*w+i)*4
            for k in range(3):
                err=abs(a[off+k]-b[off+k]);total+=err;squared+=err*err;maximum=max(maximum,err)
    mse=squared/n
    return {"mae":total/n,"rmse":math.sqrt(mse),"psnr_db":None if mse==0 else 20*math.log10(255/math.sqrt(mse)),"max_error":maximum,"exact":mse==0}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("manifest",type=pathlib.Path);p.add_argument("--output",type=pathlib.Path,required=True);a=p.parse_args()
    m=json.loads(a.manifest.read_text());root=a.manifest.parent;out=[]
    if m.get("target")!={"macOS":"26.5.1","build":"25F80","device":"Apple M2","gpu":"G14G"}:raise ValueError("native target mismatch")
    expected=m["required_cases"]
    if not expected or len(expected)!=len(set(expected)):raise ValueError("invalid case inventory")
    native={e["case"]:e for e in m["native"]}
    if set(native)!=set(expected) or len(native)!=len(m["native"]):raise ValueError("missing or duplicate native controls")
    native_bytes={k:frame(root,v) for k,v in native.items()}
    for candidate in m["candidates"]:
        scores=[];seen=set()
        for e in candidate["frames"]:
            k=e["case"]
            if k not in native or k in seen:raise ValueError("unexpected/duplicate case")
            seen.add(k);n=native[k]
            for field in ["width","height","color_space","density","source_sha256","roi"]:
                if e[field]!=n[field]:raise ValueError("capture mismatch: "+field)
            scores.append({"case":k,**compare(native_bytes[k],frame(root,e),n["width"],n["height"],n["roi"])})
        missing=sorted(set(expected)-seen)
        out.append({"name":candidate["name"],"revision":candidate["revision"],"status":"incomplete" if missing else "measured","missing":missing,"scores":scores,"mean_rmse":None if missing else sum(s["rmse"] for s in scores)/len(scores)})
    measured=[r for r in out if r["status"]=="measured"];measured.sort(key=lambda r:r["mean_rmse"])
    a.output.write_text(json.dumps({"results":out,"ranking":[r["name"] for r in measured],"complete":len(measured)==len(out)},indent=2)+"\n")
if __name__=="__main__":main()
