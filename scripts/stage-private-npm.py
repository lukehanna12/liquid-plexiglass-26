#!/usr/bin/env python3
"""Stage the verified LP26 npm distribution for a restricted GitHub registry release.

Never modify the source manifest or native qualification records. The original
qualified npm tarball and browser artifacts supply all functional bytes.
"""
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import sys
import tarfile

artifact = Path(sys.argv[1]).resolve()
receipt_path = Path(sys.argv[2])
run = json.loads(Path(sys.argv[3]).read_text())
out = Path(sys.argv[4]).resolve()
assert not out.exists(), "Choose an empty staging destination"
sha = lambda b: hashlib.sha256(b).hexdigest()
manifest_raw = (artifact / "manifest.json").read_bytes()
manifest = json.loads(manifest_raw)
receipt = json.loads(receipt_path.read_bytes())
commit = run["head_sha"]
assert re.fullmatch(r"[0-9a-f]{40}", commit)
assert run["head_repository"]["full_name"] == "lukehanna12/liquid-plexiglass-26"
assert run["head_branch"] == "main" and run["status"] == "completed"
assert run["conclusion"] == "success" and run["event"] in ("push", "workflow_dispatch")
assert run["path"] == ".github/workflows/quality.yml"
assert manifest["sourceCommit"] == receipt["sourceCommit"] == commit
assert receipt["workflowRun"] == str(run["id"])
assert manifest["private"] is True and receipt["private"] is True
assert manifest["version"] == receipt["version"]
assert receipt["artifactManifestSHA256"] == sha(manifest_raw)
assert receipt["verifiedArtifactFiles"] == len(manifest["files"])
assert receipt["verification"] == "source-bound private artifact integrity passed"
assert receipt["gateScope"] == [
    "resolution-independence", "evidence-consistent-fidelity", "public-interface",
    "source-provenance", "parity-production", "general-maintenance",
]
entries = {}
for entry in manifest["files"]:
    rel = PurePosixPath(entry["path"])
    assert rel.parts and not rel.is_absolute() and ".." not in rel.parts
    assert rel.as_posix() == entry["path"] and entry["path"] not in entries
    p = artifact / rel
    assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(artifact)
    assert p.stat().st_size == entry["bytes"] and sha(p.read_bytes()) == entry["sha256"]
    entries[entry["path"]] = p
assert {p.relative_to(artifact).as_posix() for p in artifact.rglob("*") if p.is_file()} == {*entries, "manifest.json"}
archives = [p for key, p in entries.items() if key.endswith(".tgz")]
assert len(archives) == 1
assert "browser/index.mjs" in entries

out.mkdir(parents=True)
with tarfile.open(archives[0], "r:gz") as tar:
    seen = set()
    for m in tar.getmembers():
        rel = PurePosixPath(m.name)
        assert rel.parts and rel.parts[0] == "package" and ".." not in rel.parts
        assert m.isfile() and len(rel.parts) > 1 and m.name not in seen
        seen.add(m.name)
        p = out.joinpath(*rel.parts[1:])
        assert p.resolve().is_relative_to(out)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(tar.extractfile(m).read())
p = out / "package.json"
pkg = json.loads(p.read_text())
assert pkg["private"] is True and pkg["version"] == manifest["version"]
assert pkg["name"] == "@dofinances/liquid-plexiglass-26"
assert not pkg.get("dependencies"), "Review new runtime dependencies before publishing"
base = pkg["version"]
assert re.fullmatch(r"\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?", base)
version = base + ("." if "-" in base else "-") + "q." + str(run["run_number"]) + ".g" + commit[:12]
pkg["name"] = "@lukehanna12/liquid-plexiglass-26"
pkg["version"] = version
pkg["private"] = False
pkg["publishConfig"] = {"registry": "https://npm.pkg.github.com", "access": "restricted"}
# First publication is private by default. Do not explicitly link the package
# to a public source repository for inherited user access. The GitHub Actions
# publishing repository still receives the registry's native workflow rights.
pkg.pop("repository", None)
pkg["lp26Qualification"] = {
    "sourceRepository": run["head_repository"]["full_name"], "sourceCommit": commit,
    "workflowRun": str(run["id"]), "sourceVersion": base,
    "manifestSHA256": receipt["artifactManifestSHA256"],
    "originalNpmSHA256": sha(archives[0].read_bytes()),
}
# Include the exact verified portable browser distribution as an explicit
# consumer option. Preserve existing public module exports and declarations.
assert not (out / "browser").exists()
for key, source in entries.items():
    if key.startswith("browser/"):
        target = out / key
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        assert sha(target.read_bytes()) == sha(source.read_bytes())
pkg["files"] = [*pkg.get("files", []), "browser", "lp26-qualification.json"]
(out / "lp26-qualification.json").write_text(json.dumps({
    "manifest": manifest, "receipt": receipt,
    "originalManifestSHA256": sha(manifest_raw),
}, indent=2) + "\n")
p.write_text(json.dumps(pkg, indent=2) + "\n")
print(json.dumps({"name":pkg["name"],"version":version,"sourceCommit":commit,"workflowRun":str(run["id"])}))

