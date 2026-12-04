"""Owned-process observation batch; no attachment, private capture or display inference."""
import argparse
import gzip
import hashlib
import json
import math
import struct
import subprocess
from pathlib import Path

from oracle_sampler_reference import sample
from envelope import identity, validate_envelope

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RECEIPT = ROOT / "evidence/qualification/owned-observation/sampler.json.gz"
ORACLE = ROOT / "evidence/oracle/model/primary_evidence/target_gpu/bgra8_linear_sampler.json"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def run(*args):
    return subprocess.check_output(args, text=True).strip()


def collect(binary):
    proc = subprocess.run([str(binary)], capture_output=True, text=True, check=True)
    lines = proc.stderr.splitlines()
    device = lines[0].split()
    if device[:3] != ["DEVICE", "Apple", "M2"]:
        raise ValueError("Wrong physical device")
    actual = {}
    for line in lines[1:]:
        fields = line.split()
        if fields[0] != "ACTUAL":
            raise ValueError("Unexpected diagnostic")
        i, w, h, fmt, status = map(int, fields[1:6])
        if i in actual:
            raise ValueError("Duplicate case")
        actual[i] = {
            "width": w, "height": h, "pixelFormat": fmt, "commandStatus": status,
            "sourceLabel": fields[6], "pointsLabel": fields[7],
            "outputLabel": fields[8], "eventLabel": fields[9],
            "gpuStart": float(fields[10]), "gpuEnd": float(fields[11]),
            "sourceReadbackHex": fields[12], "frameID": None,
            "nativeResourceID": None,
        }
    rows = []
    for line in proc.stdout.splitlines():
        marker, i, w, h, src, points, output = line.split()
        if marker != "CASE":
            raise ValueError("Unexpected case")
        i, w, h = map(int, (i, w, h))
        req = {"case": i, "width": w, "height": h, "format": "BGRA8Unorm",
               "lod": 0, "sourceHex": src, "pointsF32LEHex": points}
        rows.append({"fixtureID": identity(req), "requested": req,
                     "actual": actual.pop(i), "outputF16LEHex": output})
    if actual:
        raise ValueError("Unmatched actual events")
    return {"deviceName": "Apple M2", "deviceRegistryID": device[3],
            "stdoutSHA256": sha(proc.stdout.encode()), "rows": rows}


def verify(batch):
    validate_envelope(batch)
    def require(condition, reason):
        if not condition:
            raise ValueError(reason)
    require(batch["schema"] == 1, "schema")
    require(batch["scope"] == "owned-public-metal-sampler-only", "scope")
    target = batch["target"]
    require(target["productVersion"] == "26.5.1" and target["build"] == "25F80"
            and target["machine"] == "arm64" and target["device"] == "Apple M2"
            and target["gpuTarget"] == "G14G"
            and target["gpuTargetBasis"] == "retained Oracle target; public API reports Apple M2",
            "target")
    require(batch["probeSHA256"] == sha((HERE / "OracleSampler.m").read_bytes()), "probe")
    require(batch["referenceSHA256"] == sha((HERE / "oracle_sampler_reference.py").read_bytes()), "reference")
    provenance = json.loads((HERE / "provenance.json").read_text())
    require(batch["referenceSHA256"] == provenance["sources"][1]["sha256"], "upstream reference identity")
    prior = json.loads(ORACLE.read_text())
    require(prior["source_sha256"] == provenance["sources"][0]["sha256"], "upstream probe identity")
    require(sha(ORACLE.read_bytes()) == provenance["sources"][2]["sha256"], "upstream witness identity")
    require(batch["oracleWitnessSHA256"] == sha(ORACLE.read_bytes()), "Oracle witness")
    require(len(batch["replicates"]) == 2, "replicates")
    identities = []
    for rep in batch["replicates"]:
        require(rep["deviceName"] == "Apple M2" and int(rep["deviceRegistryID"]) > 0, "device")
        require(rep["stdoutSHA256"] == prior["stdout_sha256"], "retained stdout")
        require(len(rep["rows"]) == len(prior["cases"]) == 6, "case count")
        current = []
        for row, old in zip(rep["rows"], prior["cases"]):
            req, act = row["requested"], row["actual"]
            i, w, h = req["case"], req["width"], req["height"]
            require((i,w,h) == (old["i"],old["w"],old["h"]), "case identity")
            require(row["fixtureID"] == identity(req), "fixture hash")
            require(req["format"] == "BGRA8Unorm" and req["lod"] == 0, "requested state")
            require((act["width"],act["height"],act["pixelFormat"],act["commandStatus"])
                    == (w,h,80,4), "actual state")
            require([act[k] for k in ("sourceLabel","pointsLabel","outputLabel","eventLabel")]
                    == [f"fixture-{i}-{k}" for k in ("source","points","output","dispatch")], "owned event join")
            require(act["frameID"] is None and act["nativeResourceID"] is None, "unsupported identity")
            require(math.isfinite(act["gpuStart"]) and math.isfinite(act["gpuEnd"])
                    and 0 < act["gpuStart"] <= act["gpuEnd"], "actual GPU time")
            src = bytes.fromhex(req["sourceHex"])
            points = bytes.fromhex(req["pointsF32LEHex"])
            output = bytes.fromhex(row["outputF16LEHex"])
            require(len(src) == w*h*4 and len(points) == len(output) == 8192, "word lengths")
            require(bytes.fromhex(act["sourceReadbackHex"]) == src, "texture readback")
            require([sha(src),sha(points),sha(output)] ==
                    [old[k] for k in ("input","points","output")], "prior receipt")
            xy = struct.iter_unpack("<ff", points)
            predicted = b"".join(struct.pack("<4e", *(sample(src,w,h,u,v,c)
                                 for c in (2,1,0,3))) for u,v in xy)
            require(predicted == output, "independent numerical falsifier")
            current.append(row["fixtureID"])
        require(len(set(current)) == 6, "duplicate fixture")
        identities.append(current)
    require(identities[0] == identities[1], "replicate identity")
    return {"fixtures": 6, "replicates": 2, "exactHalfWords": 49152,
            "scope": batch["scope"], "newNativeProofs": 0}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--capture", type=Path, help="new output in caller-owned scratch")
    parser.add_argument("--binary", type=Path, help="compiled owned probe in caller-owned scratch")
    args = parser.parse_args()
    if args.capture:
        if not args.binary:
            parser.error("--capture requires --binary")
        target = {"productVersion": run("sw_vers","-productVersion"),
                  "build": run("sw_vers","-buildVersion"), "machine": run("uname","-m"),
                  "device": "Apple M2", "gpuTarget": "G14G",
                  "gpuTargetBasis": "retained Oracle target; public API reports Apple M2"}
        batch = {"schema": 1, "scope": "owned-public-metal-sampler-only", "target": target,
                 "probeSHA256": sha((HERE/"OracleSampler.m").read_bytes()),
                 "referenceSHA256": sha((HERE/"oracle_sampler_reference.py").read_bytes()),
                 "oracleWitnessSHA256": sha(ORACLE.read_bytes()),
                 "replicates": [collect(args.binary), collect(args.binary)]}
        print(json.dumps(verify(batch)))
        with args.capture.open("xb") as f:
            f.write(gzip.compress((json.dumps(batch,sort_keys=True,separators=(",",":"))+"\n").encode(),mtime=0))
    else:
        print(json.dumps(verify(json.loads(gzip.decompress(RECEIPT.read_bytes())))))


if __name__ == "__main__":
    main()
