#!/usr/bin/env python3
"""Deterministic sRGB fixtures and aligned capture-manifest preparation."""
import argparse, hashlib, json, pathlib, struct, zlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
PLAN=json.loads((ROOT/"benchmarks/scene-plan.json").read_text())
W,H=PLAN["scene"]["width"],PLAN["scene"]["height"]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def chunk(name,data):
    return struct.pack(">I",len(data))+name+data+struct.pack(">I",zlib.crc32(name+data)&0xffffffff)
def source(seed):
    pixels=bytearray()
    for y in range(H):
        for x in range(W):
            # Deterministic multiscale edge, color ramp and high-frequency controls.
            q=((x//32+y//32+seed)&1)*40
            pixels.extend(((x*3+y+seed+q)%256,(x+y*2+seed*3+q)%256,(x*2+y*3+seed*5+q)%256,255))
    return bytes(pixels)
def png(p,pixels,w=W,h=H):
    rows=b"".join(b"\0"+pixels[i*w*4:(i+1)*w*4] for i in range(h))
    p.write_bytes(b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,6,0,0,0))+chunk(b"sRGB",b"\0")+chunk(b"IDAT",zlib.compress(rows,9))+chunk(b"IEND",b""))
def prepare(out):
    out.mkdir(parents=True,exist_ok=True)
    scenes=[]
    for seed in PLAN["heldoutSeeds"]:
        raw=out/f"source-{seed}.rgba";raw.write_bytes(source(seed));p=out/f"source-{seed}.png";png(p,raw.read_bytes())
        for c in PLAN["cases"]:
            scenes.append({**c,"case":f"{c['id']}-{seed}","source":p.name,"source_raw":raw.name,"source_sha256":sha(p),"width":W,"height":H})
    (out/"scenes.json").write_text(json.dumps(scenes,indent=2)+"\n")
    print(f"Prepared {len(scenes)} heldout fixture scenes in {out}")
def normalize(p,out):
    from PIL import Image,ImageCms
    import io
    with Image.open(p) as im:
        profile=im.info.get("icc_profile")
        if profile:
            im=ImageCms.profileToProfile(im,ImageCms.ImageCmsProfile(io.BytesIO(profile)),ImageCms.createProfile("sRGB"),outputMode="RGBA")
        else: im=im.convert("RGBA")
        out.write_bytes(im.tobytes())
        return im.size
def manifest(out,density):
    scenes=json.loads((out/"scenes.json").read_text())
    registry=json.loads((ROOT/"benchmarks/competitors.json").read_text())["competitors"]
    names=[("lp26-webgpu","working-tree")]+[(c["repository"],c["revision"]) for c in registry]
    def entries(folder):
        result=[]
        for c in scenes:
            p=folder/(c["case"]+".png")
            if not p.is_file():continue
            raw=p.with_suffix(".rgba");w,h=normalize(p,raw)
            if (w,h)!=(c["width"]*density,c["height"]*density):raise ValueError(f"Capture dimension mismatch: {p}: {w}x{h}")
            roi=[int(x*density) for x in c["rect"]]
            result.append({"case":c["case"],"file":str(raw.relative_to(out)),"sha256":sha(raw),"width":w,"height":h,"color_space":"sRGB RGBA8","density":density,"source_sha256":c["source_sha256"],"roi":roi})
        return result
    native=entries(out/"native")
    candidates=[{"name":name,"revision":revision,"frames":entries(out/"candidates"/name.replace("/","__"))} for name,revision in names]
    (out/"capture-manifest.json").write_text(json.dumps({"target":PLAN["target"],"required_cases":[c["case"] for c in scenes],"native":native,"candidates":candidates},indent=2)+"\n")
    print(f"Native: {len(native)}/{len(scenes)}; complete candidates: {sum(len(c['frames'])==len(scenes) for c in candidates)}/{len(candidates)}")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("action",choices=["prepare","manifest"]);p.add_argument("--output",type=pathlib.Path,default=ROOT/"benchmark-output"/"capture");p.add_argument("--density",type=int,default=2);a=p.parse_args()
    if a.density<1 or a.density>8:raise ValueError("density out of range")
    if a.action=="prepare":prepare(a.output)
    else:manifest(a.output,a.density)
