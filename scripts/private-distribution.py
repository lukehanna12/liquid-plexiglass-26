#!/usr/bin/env python3
"""Assemble private, source-bound npm, Rust and browser distribution artifacts."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import tomllib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts/private-release"

def run(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True, timeout=180).strip()

if run("git", "status", "--porcelain", "--untracked-files=all"):
    raise RuntimeError("Private release requires a clean committed source tree")
js = json.loads((ROOT / "package.json").read_text())
rust = tomllib.loads((ROOT / "Cargo.toml").read_text())["package"]
assert js["private"] is True and rust["publish"] is False
assert js["version"] == rust["version"]
commit = run("git", "rev-parse", "HEAD")
if OUT.exists():
    raise RuntimeError(f"Output already exists: {OUT}; retain or remove it explicitly")
OUT.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(prefix="lp26-release-", dir=OUT.parent) as tmp:
    d = Path(tmp)
    result = json.loads(run("npm", "pack", "--json", "--ignore-scripts", "--pack-destination", str(d)))
    package = result[0] if isinstance(result, list) else result if "filename" in result else result[js["name"]]
    assert package["version"] == js["version"]
    assert (d / package["filename"]).is_file()
    run("cargo", "package", "--offline", "--locked", "--target-dir", str(d / "cargo-target"))
    crate = d / "cargo-target/package" / f'{rust["name"]}-{rust["version"]}.crate'
    shutil.copy2(crate, d / crate.name)
    shutil.rmtree(d / "cargo-target")
    run("node", "scripts/build-browser.mjs", str(d / "browser"))
    catalog = json.loads((ROOT / "extensions.json").read_text())
    if any("web" in item["targets"] for item in catalog["features"]):
        run("node", "scripts/build-browser.mjs", str(d / "browser-extensions"), "all-extensions")
    files = []
    for f in sorted(d.rglob("*")):
        if f.is_file():
            files.append({"path":str(f.relative_to(d)),"bytes":f.stat().st_size,"sha256":hashlib.sha256(f.read_bytes()).hexdigest()})
    report = {"schema":1,"version":js["version"],"sourceCommit":commit,"private":True,
              "qualification":"Private distribution artifacts only; not a native-equivalence or comparative-superiority certification.",
              "tools":{"node":run("node","--version"),"npm":run("npm","--version"),"rustc":run("rustc","--version"),"cargo":run("cargo","--version")},
              "files":files}
    (d / "manifest.json").write_text(json.dumps(report, indent=2)+"\n")
    # The staging directory and destination share a filesystem.
    # Only the complete verified artifact set becomes visible.
    d.rename(OUT)
print(json.dumps({"version":js["version"],"sourceCommit":commit,"files":len(files),"output":str(OUT),"private":True}))
