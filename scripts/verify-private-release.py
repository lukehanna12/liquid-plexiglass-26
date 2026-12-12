#!/usr/bin/env python3
"""Verify the private distribution downloaded after both required CI jobs."""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tomllib

root = Path(__file__).resolve().parents[1]
artifact = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2])
manifest = json.loads((artifact / "manifest.json").read_text())
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
version = json.loads((root / "package.json").read_text())
cargo = tomllib.loads((root / "Cargo.toml").read_text())["package"]
assert manifest["sourceCommit"] == commit
assert manifest["private"] is True and version["private"] is True and cargo["publish"] is False
assert manifest["version"] == version["version"] == cargo["version"]
entries = {}
for entry in manifest["files"]:
    relative = PurePosixPath(entry["path"])
    assert relative.parts and not relative.is_absolute() and ".." not in relative.parts
    assert relative.as_posix() == entry["path"] and entry["path"] != "manifest.json"
    assert entry["path"] not in entries
    path = artifact / relative
    assert path.is_file() and not path.is_symlink() and path.resolve().is_relative_to(artifact)
    assert path.stat().st_size == entry["bytes"]
    assert hashlib.sha256(path.read_bytes()).hexdigest() == entry["sha256"]
    entries[entry["path"]] = entry
actual = {p.relative_to(artifact).as_posix() for p in artifact.rglob("*") if p.is_file()}
assert actual == {*entries, "manifest.json"}
assert sum(p.endswith(".tgz") for p in entries) == 1
assert sum(p.endswith(".crate") for p in entries) == 1
assert "browser/index.mjs" in entries
assert "browser/portable-fragment-kernels.mjs" in entries
assert "browser/portable-fragment-host.mjs" in entries
catalog = json.loads((root / "extensions.json").read_text())
assert ("browser-extensions/extensions.mjs" in entries) == any("web" in item["targets"] for item in catalog["features"])
gates = json.loads((root / "evidence/release-scope.json").read_text())["gates"]
assert [g["id"] for g in gates] == [
    "resolution-independence", "evidence-consistent-fidelity", "public-interface",
    "source-provenance", "parity-production", "general-maintenance",
]
report = {
    "schema": 1, "sourceCommit": commit, "version": manifest["version"],
    "private": True, "verifiedArtifactFiles": len(entries),
    "artifactManifestSHA256": hashlib.sha256((artifact / "manifest.json").read_bytes()).hexdigest(),
    "gateScope": [g["id"] for g in gates],
    "verification": "source-bound private artifact integrity passed",
    "workflowRun": os.environ.get("GITHUB_RUN_ID"),
    "scope": "Standalone release under the documented six gates; no fresh native measurements or unrestricted native equivalence certification.",
}
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report))
