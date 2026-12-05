"""Verify retained capture CPU joins and owned-destination diagnostic scope."""
import hashlib
import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / "evidence/qualification/native-capture-descriptor"

def sha(b):
    return hashlib.sha256(b).hexdigest()

def f32(x):
    return struct.pack("<f", x).hex()

def read_word(s):
    return struct.unpack("<f", bytes.fromhex(s))[0]

def main():
    receipt = json.loads((P / "receipt.json").read_text())
    assert receipt["target"] == "25F80 / Apple M2 / G14G"
    assert receipt["oracleCommit"] == "db696c3a43f0d1284103e4059c1cfe01ef7ca484"
    for path, expected in receipt["sha256"].items():
        assert sha((ROOT / path).read_bytes()) == expected, path
    for name, row in receipt["oracleWitnesses"].items():
        raw = (P / name).read_bytes()
        assert sha(raw) == row["sha256"]
        assert hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest() == row["gitBlob"]
    chain = json.loads((P / "style-scale-chain.json").read_text())
    windows = {x["id"]: x for x in chain["native_instruction_windows"]}
    for w in windows.values():
        assert sha(bytes.fromhex(w["hex"])) == w["sha256"]
    assert windows["capture_scale_selection"]["sha256"] == "adf90d258d86f7cff919a10ff89484115b20f81b9708b180c4f71e5e4ff5e766"
    assert windows["binary64_scale_floor"]["hex"] == "7b14ae47e17a843f"
    cache = json.loads((P / "cache-mipmap.json").read_text())
    assert cache["proof_status"] == "LG-P-SCALARS-OPEN"
    rows = cache["rows"]
    assert len(rows) == 20 and len({r["surface_pointer"] for r in rows}) == 20
    tsv = []
    for i, r in enumerate(rows):
        assert r["case"] == i and r["same_thread"]
        assert r["surface_pointer"] == r["consumer_surface_pointer"]
        assert r["cache_pointer"] == r["consumer_cache_pointer"]
        assert len(r["native_event_order"]) == 7
        assert sorted(set(r["native_event_order"])) == r["native_event_order"]
        raw = read_word(r["raw_layer_scale_f32_le"])
        assert r["capture_control_u32"] == 0
        cap = f32(max(.01, min(1, raw)))
        for k in ("capture_after_control_f32_le", "cache_source_f32_le", "cache_after_copy_f32_le", "mipmap_scale_before_f32_le"):
            assert r[k] == cap
        selected = f32(read_word(cap) * (.5 if r["surface_flag_u16"] & 128 else 1))
        assert selected == r["consumer_selected_f32_le"] == r["mipmap_scale_after_f32_le"]
        word = lambda s: format(int.from_bytes(bytes.fromhex(s), "little"), "08x")
        tsv.append("\t".join([word(r["raw_layer_scale_f32_le"]), str(r["capture_control_u32"]), word(cap), str(r["surface_flag_u16"]), word(selected)]))
    assert (P / "scale-words.tsv").read_text() == "\n".join(tsv) + "\n"
    runs = [[json.loads(l) for l in (P / f"scenes-{i}.jsonl").read_text().splitlines()] for i in (1,2)]
    keys = [(m,s,d,v) for m in ("single","overlap","nested","affine","clip","no-glass") for s in (1,2) for d in (1,2) for v in (0,1)]
    model = {"single":1,"overlap":2,"nested":2,"affine":1,"clip":1,"no-glass":0}
    for run in runs:
        assert [(r["mode"],r["sourceDensity"],r["destinationDensityRequest"],r["seed"]) for r in run] == keys
        for r in run:
            assert not r["windowIsKey"]
            assert r["actualNativeSourceResource"] is None and r["actualNativeCaptureTiming"] is None
            assert r["ownedSourceSize"] == [160*r["sourceDensity"],128*r["sourceDensity"]]
            assert r["ownedDestinationSize"] == [160*r["destinationDensityRequest"],128*r["destinationDensityRequest"]]
            assert r["ownedDestinationFormat"] == 80
            assert len(r["backdropModelLayers"]) == model[r["mode"]]
            assert r["ownedDestinationNonzeroBytes"] > 0
            # Independent reconstruction of the actual owned input bytes.
            w,h = r["ownedSourceSize"]
            s = r["seed"]
            pixels = bytearray()
            for y in range(h):
                for x in range(w):
                    pixels.extend(((13*x+7*y+71*s)&255, (41*(x//7)+19*(y//5)+113*s)&255, (17*(x^y)+37*s)&255, 255))
            assert sha(pixels) == r["ownedSourceSHA256"]
    report=receipt["observations"]
    assert report["observations"] == sum(map(len,runs)) == 96
    assert report["nonidentityAffineReadbacks"] == sum(r["firstReadbackAffine"] != [1,0,0,1,0,0] for run in runs for r in run) == 0
    assert report["equalDestinationDigestsAcrossRuns"] == sum(a["ownedDestinationSHA256"] == b["ownedDestinationSHA256"] for a,b in zip(*runs))
    assert report["differentSeedDestinationDigests"] == sum(run[i]["ownedDestinationSHA256"] != run[i+1]["ownedDestinationSHA256"] for run in runs for i in range(0,len(run),2))
    assert report["actualNativeSourceResourceJoins"] == 0
    assert receipt["publicMetalCaptureSupport"] == {"gpuTraceDocument":False,"developerTools":False}
    print("20 retained exact CPU scale joins; 96 owned-destination diagnostics; 0 actual native source joins")

if __name__ == "__main__":
    main()
