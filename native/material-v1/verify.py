"""Independent bounded material producer replay, with causal ordinary-copy trace joins."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / "evidence/qualification/native-material-v1"
OLD = ROOT / "evidence/qualification"
ORACLE = ROOT / "evidence/oracle/model"
FIELDS = ("BlurRadius InnerRefractionAmount InnerRefractionHeight OuterRefractionAmount "
          "OuterRefractionHeight BleedAmount BleedHeight BleedBlurRadius BleedOpacity "
          "ShadowAmount ShadowHeight ShadowRadius ShadowBlurRadius ShadowOpacity "
          "ShadowVibrancyContribution SDRShadowOpacity BlurDistance0 BlurDistance4 "
          "RefractionDistance0 RefractionDistance1 "
          "BlurDistance1 BlurDistance2 BlurDistance3 BlurOpacity0 BlurOpacity1 BlurOpacity2 BlurOpacity3 BlurOpacity4 "
          "RefractionOpacity SDRGradientDistance0 SDRGradientDistance1 SDRHoldingToneEnabled SDRHoldingToneWhite "
          "ShadowDistanceOffset FaceOpacity BleedDistance0 BleedDistance1 ClampPreserveHue MaxHeadroom").split()
BOOL_FIELDS = {"SDRHoldingToneEnabled", "ClampPreserveHue"}

def sha(b):
    return hashlib.sha256(b).hexdigest()

def load(p):
    return json.loads(p.read_text())

def lines(p):
    return [json.loads(l) for l in gzip.decompress(p.read_bytes()).splitlines()]

def f32(x):
    return struct.unpack("<f",struct.pack("<f",x))[0]

def word(x):
    return struct.pack("<f",x).hex()

def double(x):
    return struct.pack("<d",x).hex()

def scalar(style, scheme, profile, lo, hi, scale):
    reg = style == "regular"
    active = profile == "active"
    t = min(1,max(0,(hi-48)/112))
    b = min(1,max(0,(hi-64)/96))
    radius = ((4/3+(4-4/3)*t) if reg else 1) if active else (
        min(4,max(2,2+((hi-48)/112)*2)) if reg else min(10,max(5,5+((hi-48)/72)*5)))
    shadow = f32(.5 if scheme=="light" else .4)
    return [radius,max(-60,(-.8 if reg else -1)*lo) if lo else 0,
        min(20,(.25 if reg else .36)*lo),.2*hi if active else 0,.125*hi if active else 0,
        .35*hi if reg else 0,.35*hi if reg else 0,.7*hi if active and reg and hi>64 else 0,
        f32(f32(.5 if scheme=="light" else .8)*f32(b)) if active and reg else 0,
        min(75,.625*hi),.4*hi,24 if active and reg else 0,40 if active and reg and hi>64 else 0,
        f32(.25+f32(f32(shadow-.25)*f32(1-t))) if active and reg else 0,
        b if active and reg else 0,f32(f32(.08)+f32(f32(.16)*f32(t))) if active else 0,
        -.5*lo if active else 0,.2*hi if active and reg else 0,-1,1/scale-1,
        -1 if active else 0,0,0,1,.5 if active else 1,.5 if active else 1,1,1,
        f32(.3) if active and reg else 0,-1 if active else 0,-.5 if active else 0,active,
        f32(.97) if active else 1,0,1,1,0,False,9999]

def group(graph):
    g, = [x for x in graph if x["class"]=="CABackdropLayer"]
    f, = [x["inputs"] for x in g["filters"] if x["type"]=="glassBackground"]
    source, = [x for x in graph if x["class"]=="CASDFLayer" and
               x["path"].rsplit("/",1)[0]==g["path"] and
               x["extra"].get("name")==f["inputSourceSublayerName"]]
    ds = [min(x["model"]["bounds"][2:]) for x in graph if x["class"]=="CASDFElementLayer"
          and x["path"].startswith(source["path"]+"/")]
    assert ds
    return min(ds),max(ds),f,len(ds)

def normalized(rect):
    x,y,w,h=rect
    return [x+min(w,0),y+min(h,0),abs(w),abs(h)]

def build():
    count=Counter()
    scalars, appkit, chains = [],[],[]
    clamp_values=Counter()
    def check(kind, ident, style, scheme, profile, lo, hi, scale, actual):
        want=scalar(style,scheme,profile,lo,hi,scale)
        got=[actual["input"+k] for k in FIELDS]
        assert [double(v) for v in want]==[double(v) for v in got], (kind,ident,[(k,a,b) for k,a,b in zip(FIELDS,want,got) if double(a)!=double(b)])
        scalars.append([kind,ident,style,scheme,profile,lo,hi,scale,*[double(v) for v in got]])
        count[kind]+=1
        assert all(type(actual["input"+k]) is bool for k in BOOL_FIELDS)
        count["exactScalarWords"]+=len(FIELDS)-len(BOOL_FIELDS)
        count["exactBooleanFields"]+=len(BOOL_FIELDS)
        if profile=="active":
            clamp_values[double(actual["inputClamp"])]+=1
        else:
            assert actual["inputClamp"]==1
        return want[0]
    for n in ("discovery","heldout"):
        cases=load(P/(n+".json"))
        obs=lines(P/("appkit-"+n+".jsonl.gz"))
        assert len(cases)==len(obs)
        for c,r in zip(cases,obs):
            assert c["id"]==r["id"] and c["style"]==r["style"]
            assert not any(r[k] for k in ("appActive","key","visible"))
            rect=[c[k] for k in ("x","y","w","h")]
            frame=normalized(rect)
            assert frame==r["frame"]
            g,=r["graph"]; f,=g["filters"]
            assert g["class"]=="CABackdropLayer"
            raw=.25 if c["style"]=="regular" else .5
            assert g["scale"]==raw
            d=min(frame[2:])
            scheme="dark" if c["dark"] else "light"
            check("appkit-"+n,c["id"],c["style"],scheme,"inactive",d,d,2,f)
            appkit.append([c["id"],c["style"],scheme,*rect,*frame,raw])
            count["emptyModels"]+=d==0
            count["negativeSizes"]+=any(v<0 for v in rect[2:])
    for c,r in zip(load(P/"mounted.json"),lines(P/"mounted-material.jsonl.gz"),strict=True):
        assert r["id"]==c["id"] and not r["key"] and not r["active"] and r["visible"]
        lo,hi,f,n=group(r["graph"])
        assert n==1+int(c["pair"])
        check("mounted",c["id"],c["style"],"dark" if c["dark"] else "light","inactive",lo,hi,c["scale"],f)
        count["mountedElements"]+=n
        count["mountedF64NotF32"]+=lo!=f32(lo) or hi!=f32(hi)
    for name in ("container-size-dark","container-size-light","container-pair-size-dark"):
        for i,r in enumerate(lines(OLD/"native-container"/(name+".jsonl.gz"))):
            assert r["active"] and r["key"]
            lo,hi,f,n=group(r["graph"])
            check("retained-active",name+"-"+str(i),"regular" if r["mode"]%2==0 else "clear",r["scheme"],"active",lo,hi,2,f)
    for run in load(OLD/"window-activation/receipt.json")["runs"]:
        r=run["observations"][-1]
        assert r["key"] and r["appActive"]
        f,=[f["inputs"] for x in r["graph"] for f in x["filters"] if f["type"]=="glassBackground"]
        d=min(r["size"])
        check("retained-reactivation",run["id"],r["style"],r["scheme"],"active",d,d,2,f)
    target=load(P/"trace-target.json")
    retained={}
    for fn,r in load(P/"oracle-sources.json").items():
        raw=gzip.decompress((P/fn).read_bytes())
        assert r["commit"]=="db696c3a43f0d1284103e4059c1cfe01ef7ca484"
        assert sha(raw)==r["sha256"] and hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()==r["gitBlob"]
        retained[Path(r["path"]).stem]=json.loads(raw)
    aff=retained["public_heldout_affine_class_native"]["traced_image_identity"]
    assert target["siteWindowSHA256"]==aff["site_window_32_sha256"]
    assert target["uuids"]==aff["uuids"]
    writer=retained["backdrop_group_two_writers_54_case"]
    assert target["writerSHA256"]==writer["writer_window_sha256"]
    assert sha(bytes.fromhex(writer["writer_window_hex"]))==target["writerSHA256"]
    caller=load(ORACLE/"derived_evidence/public_blur_caller_inputs_80_case.json")
    helper=load(ORACLE/"derived_evidence/variable_blur_level_producer_100_case.json")
    assert target["callerSHA256"]==caller["caller_full_500_byte_sha256"] and target["helperSHA256"]==helper["helper_body_sha256"]
    windows=helper["native_instruction_windows"]
    for n in ("discovery","heldout"):
        log=gzip.decompress((P/("chain-"+n+".log.gz")).read_bytes()).decode()
        obs=[json.loads(l.split(" ",1)[1]) for l in log.splitlines() if l.startswith("MATERIAL_CASE ")]
        s,=[json.loads(l.split(" ",1)[1]) for l in log.splitlines() if l.startswith("E2E_P_POSTSTORE_SUMMARY ")]
        assert s["termination"]=="process_10" and not s["errors"] and not s["pending"]
        identity=s["identity"]
        assert identity["uuids"]==target["uuids"]
        assert set(identity["windows"])==set(target["siteWindowSHA256"])-{"scale_operand_before","scale_operand_after"}
        for k,v in identity["windows"].items():
            assert sha(bytes.fromhex(v))==target["siteWindowSHA256"][k]
        for k,length in (("caller",500),("helper",1124),("writer",320)):
            data=bytes.fromhex(identity["bodies"][k])
            assert len(data)==length and sha(data)==target[k+"SHA256"]
        if n=="heldout":
            for k in ("creator_gate","creator_flag"):
                assert identity["bodies"][k]==windows[k]["bytes"]
        events=s["events"]
        assert [e["seq"] for e in events]==sorted(set(e["seq"] for e in events))
        for c,r in zip(load(P/("chain-"+n+".json")),obs,strict=True):
            assert c["id"]==r["id"] and not any(r[k] for k in ("active","key","visible"))
            assert r["bounds"][2:]==c["rect"][2:] and r["affineBefore"]==r["affineAfter"]
            affine=r["affineAfter"][:4]
            count["effectiveNonidentityAffines"]+=affine!=[1,0,0,1]
            count["requestedAffineNotRealized"]+=r["affineAfter"]!=c["affine"]
            e=[x for x in events if x["case"]==r["case"]]
            assert len({x["thread"] for x in e})==1
            stages={x["stage"]:x for x in e if x["stage"] not in ("mapped_copy","encoder_bind","marker")}
            assert len(stages)==len([x for x in e if x["stage"] not in ("mapped_copy","encoder_bind","marker")])
            a=stages
            style=c["style"]; scheme="dark" if c["dark"] else "light"; d=min(c["rect"][2:])
            radius=check("chain-"+n,c["id"],style,scheme,"inactive",d,d,2,r["filter"])
            raw=.25 if style=="regular" else .5
            assert r["layerScale"]==raw
            ret=a[style+"_return"]
            assert ret["f64_le"]==double(radius) and a["sdf_consumer"]["f64_le"]==double(2*radius)
            assert a["sdf_consumer"]["sdf_offset_bytes"]==152
            rw=word(radius); group_id=a["caller_entry"]["group"]; cache=a["caller_entry"]["cache"]
            assert ret["seq"]<a["sdf_consumer"]["seq"]<a["group_other_before"]["seq"]<a["group_other_after"]["seq"]<a["caller_entry"]["seq"]
            for k in ("group_other_before","group_other_after","group_radius_before"):
                assert a[k]["group"]==group_id and a[k]["s14"]==rw
            assert a["group_other_before"]["s0"]==rw and a["group_other_after"]["other"]==rw
            if "group_radius_after" in a:
                assert a["group_radius_after"]["group"]==group_id and a["group_radius_after"]["radius"]==rw
                assert a["group_radius_before"]["seq"]<a["group_radius_after"]["seq"]<a["caller_entry"]["seq"]
                count["radiusWriterAfterJoins"]+=1
            else:
                assert n=="discovery" and c["id"]=="chain-3"
            assert a["caller_entry"]["radius"]==a["caller_entry"]["other"]==rw
            for k in ("capture_control","capture_after_override","cache_copy_before","cache_copy_after","before_scale_product","mipmap_before","mipmap_after","cache_consumer"):
                assert a[k]["cache"]==cache
            for k in ("capture_control","capture_after_override"):
                assert a[k]["layer"]==group_id and a[k]["control_u32"]==0
                assert a[k]["layer_scale_f32_le"]==a[k]["captured_f32_le"]==word(raw)
            assert a["cache_copy_after"]["capture_source_f32_le"]==a["cache_copy_after"]["copy_target_f32_le"]==a["caller_entry"]["capture"]==word(raw)
            t=math.sqrt(max(affine[0]**2+affine[1]**2,affine[2]**2+affine[3]**2))
            assert a["before_scale_product"]["transform"]==double(t) and a["before_scale_product"]["scale"]==double(raw)
            operand=f32(f32(radius)*f32(t*raw))
            h=a["helper_entry"]; w,ht=h["width"],h["height"]
            assert h["s0"]==h["s1"]==word(operand) and h["result"]==a["helper_level"]["result"]
            if "bounds" in h:
                bounds=struct.unpack("<4i",bytes.fromhex(h["bounds"]))
                assert bounds[2:]==(w,ht);count["integerBoundsJoins"]+=1
            q=f32(operand*f32(1.6))
            dim=math.floor(f32(math.log2(f32(max(w,ht)))))+1
            scale=max(0,math.ceil(f32(math.log2(q))))+1
            available=min(dim,2 if scale==1 and q else scale)
            level=min(max(0,available-1),max(0,math.floor(f32(math.log2(q)))))
            assert a["helper_level"]["available"]==available and a["helper_level"]["level"]==level
            gate=0 # discovery admits ordinary gate candidate only; heldout reads it.
            if "creator_global_gate" in a:
                assert a["creator_global_gate"]["gate"]==gate
                count["directGlobalGateJoins"]+=1
            assert a["creator_boolean"]["level"]==level and a["creator_boolean"]["boolean"]==int(level>0)
            flags=2+(128 if level>0 else 0)
            assert a["creator_flag"]["flag"]==flags-2 and a["creator_flag"]["surface"]==a["mipmap_before"]["surface"]==a["cache_consumer"]["cache_surface"]
            assert a["mipmap_before"]["surface_flag_u16"]==flags and a["mipmap_before"]["cache_selected_f32_le"]==word(raw)
            selected=raw/2 if flags&128 else raw
            assert a["mipmap_after"]["cache_selected_f32_le"]==a["cache_consumer"]["cache_selected_f32_le"]==word(selected)
            factor=f32(f32(t*selected)*f32(1.6))
            blur=f32(f32(radius)*factor)
            assert a["cpu_inputs"]["factor_f32_le"]==word(factor) and a["cpu_inputs"]["radius_input_f32_le"]==rw
            assert a["cpu_product"]["f32_le"]==word(blur)
            copies={x["seq"]:x for x in e if x["stage"]=="mapped_copy"}
            binds=[x for x in e if x["stage"]=="encoder_bind"]
            assert len(copies)==len(binds)==3
            assert len({x["matching_copy_seq"] for x in binds})==3
            for b in binds:
                cp=copies[b["matching_copy_seq"]]
                data=bytes.fromhex(b["bytes264"])
                assert len(data)==264 and b["bytes264"]==cp["bytes264"] and b["pool_offset"]==cp["pool_offset"]
                assert sha(data)==b["sha256_264"]==cp["sha256_264"] and a["cpu_product"]["seq"]<cp["seq"]<b["seq"]
                assert data[88:92].hex()==b["f32_le"]==cp["f32_le"]==word(blur)
                chains.append([c["id"],style,scheme,*c["rect"],*affine,w,ht,gate,raw,available,level,flags,double(radius),double(t),word(operand),word(selected),word(factor),word(blur),data.hex()])
                count["encoderByteJoins"]+=1
            count["ordinaryCacheJoins"]+=1
            count["radiusWordJoins"]+=1
    gpu=load(P/"gpu-receipt.json")
    assert gpu["adapter"]["vendor"]=="apple" and not gpu["adapter"]["isFallbackAdapter"]
    assert gpu["exactBinary32Words"]==72 and gpu["encoderBindings"]==36 and gpu["frames"]==24 and gpu["channels"]==4608 and gpu["max"]<2e-4
    previous=load(OLD/"native-container-v1/receipt.json")
    residuals=Counter()
    for r in previous["materialResiduals"]:
        residuals["temporalInsertMinOrPhase" if r["stage"]=="insert-b-middle" else "temporalExtrema"]+=len(r["fields"])
    assert sum(residuals.values())==90 and len(previous["materialResiduals"])==26
    assert count["appkit-discovery"]==68 and count["appkit-heldout"]==56 and count["mounted"]==32
    assert count["retained-active"]==241 and count["retained-reactivation"]==22
    assert count["encoderByteJoins"]==36 and count["ordinaryCacheJoins"]==12
    receipt={"target":"25F80 / Apple M2 / G14G","oracleCommit":"db696c3a43f0d1284103e4059c1cfe01ef7ca484",
        "counts":dict(count),"pass14ResidualIsolation":{"observations":26,"fields":dict(residuals),"unresolvedGroups":previous["counts"]["materialUnresolvedGroups"]},
        "activeClampObservedWords":dict(sorted(clamp_values.items())),
        "unresolved":["unrestricted activation, geometry history, interaction and material branch selection",
         "one discovery radius post-write checkpoint; caller entry still observed",
         "capture crop/allocation and integer dimensions producer",
         "unobserved alternate scale writers, global gate producer and radius-5 branch",
         "active fractional-scale diagnostic remains blocked; no retry",
         "actual native source texture and capture timing", "adaptive active clamp, color matrices and headroom selection not inferred"],
        "scope":"Explicit resolved extrema and ordinary offscreen blur copy path; not unrestricted scalar selection or native texture equivalence"}
    return receipt,{"scalars.tsv":scalars,"appkit.tsv":appkit,"chains.tsv":chains}

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--write",action="store_true");args=ap.parse_args()
    receipt,replays=build()
    artifacts={k:("\n".join("\t".join(map(str,r)) for r in rows)+"\n").encode() for k,rows in replays.items()}
    artifacts["receipt.json"]=(json.dumps(receipt,indent=2)+"\n").encode()
    if args.write:
        for k,v in artifacts.items(): (P/k).write_bytes(v)
        files=[x for x in P.iterdir() if x.is_file() and x.name!="manifest.json"]
        files += [x for x in Path(__file__).parent.iterdir() if x.is_file()]
        files += [ROOT/"scripts/native-material-v1-gpu-check.mjs"]
        files += [OLD/"native-container"/(n+".jsonl.gz") for n in ("container-size-dark","container-size-light","container-pair-size-dark")]
        files += [OLD/"window-activation/receipt.json",OLD/"native-container-v1/receipt.json",
                  ORACLE/"derived_evidence/variable_blur_level_producer_100_case.json",ORACLE/"derived_evidence/public_blur_caller_inputs_80_case.json"]
        (P/"manifest.json").write_text(json.dumps({str(x.relative_to(ROOT)):sha(x.read_bytes()) for x in sorted(files)},indent=2)+"\n")
    for k,v in load(P/"manifest.json").items(): assert sha((ROOT/k).read_bytes())==v,k
    for k,v in artifacts.items(): assert (P/k).read_bytes()==v,k
    print(json.dumps(receipt))
if __name__=="__main__": main()
