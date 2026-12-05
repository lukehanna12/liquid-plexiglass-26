#!/usr/bin/env python3
"""Bounded internal-first target qualification. Never upgrades release claims."""
import argparse, json, os, pathlib, platform, subprocess, sys, time
ROOT = pathlib.Path(__file__).resolve().parents[1]
ORACLE = "9ba14d6e18442cd2b833a64a2983d9783f38d8aa"
def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--oracle", required=True, type=pathlib.Path)
    args = p.parse_args()
    oracle = args.oracle.resolve()
    out = ROOT / "benchmark-output"
    out.mkdir(exist_ok=True)
    start = time.monotonic()
    report = {"target":"25F80 / M2", "budgetSeconds": 3000, "checks": [], "releaseQualified":False,
              "releaseGateScope":"docs/RELEASE-GATE.md",
              "retainedResearchLimits":["unidentified private adaptive and timing producers", "unproved native scalar and active-display color stages"]}
    def save():
        report["elapsedSeconds"] = round(time.monotonic()-start, 2)
        (out/"native-qualification.json").write_text(json.dumps(report,indent=2)+"\n")
    def capture(cmd, cwd=ROOT):
        return subprocess.check_output(cmd, cwd=cwd, text=True, timeout=20).strip()
    def run(name, cmd, cwd=ROOT, limit=300, env=None):
        remaining=3000-(time.monotonic()-start)
        if remaining<=0: raise TimeoutError("Qualification budget exhausted")
        t=time.monotonic()
        row={"name":name,"status":"running"};report["checks"].append(row);save()
        try:
            result=subprocess.run(cmd,cwd=cwd,env=env,timeout=min(remaining,limit),check=False,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
            (out/(name+".log")).write_text(result.stdout)
            row["exitCode"]=result.returncode
            row["status"]="passed" if result.returncode==0 else "failed"
            if result.returncode: row["error"]=name+" failed"
        except (OSError,subprocess.TimeoutExpired) as e:
            row["status"]="failed";row["error"]=str(e)
        finally:
            row["seconds"]=round(time.monotonic()-t,2);save()
    try:
        if platform.system()!="Darwin" or platform.machine()!="arm64":raise RuntimeError("Exact macOS Apple silicon target required")
        if capture(["sw_vers","-buildVersion"])!="25F80":raise RuntimeError("Build mismatch")
        if capture(["sysctl","-n","machdep.cpu.brand_string"])!="Apple M2":raise RuntimeError("Chip mismatch")
        report["sdk"]=capture(["xcrun","--sdk","macosx","--show-sdk-version"])
        report["sourceCommit"]=capture(["git","rev-parse","HEAD"])
        report["oracleCommit"]=capture(["git","rev-parse","HEAD"],oracle)
        if report["oracleCommit"]!=ORACLE:raise RuntimeError("Oracle revision mismatch")
        for repo in (ROOT,oracle):
            for opts in ([],["--cached"]):
                subprocess.run(["git","diff",*opts,"--quiet"],cwd=repo,check=True,timeout=20)
        if int(capture(["node","-p","process.versions.node.split('.')[0]"]))<22:raise RuntimeError("Node 22+ required")
        capture(["cargo","--version"])
        if not (ROOT/"node_modules/playwright/package.json").is_file():raise RuntimeError("Install pinned Playwright before session")
        save()
        run("portable",["npm","test"])
        run("rust",["cargo","test"])
        run("field-parity",["node","scripts/parity.mjs"])
        run("optical-parity",["node","scripts/optical-parity.mjs"])
        run("air-parity",["node","scripts/air-parity.mjs"])
        run("mip-parity",["node","scripts/mip-parity.mjs"])
        run("vector-parity",["node","scripts/vector-parity.mjs"])
        run("public-parity",["node","scripts/public-parity.mjs"])
        run("output-parity",["node","scripts/output-parity.mjs"])
        run("compositor-parity",["node","scripts/compositor-parity.mjs"])
        run("appearance-parity",["node","scripts/native-appearance-parity.mjs"])
        run("native-compositor-witness",[sys.executable,"native/verify_compositor.py","--oracle",str(oracle)],limit=300)
        run("native-compositor-metal",["node","native/verify-compositor-metal.mjs"],limit=180)
        run("air-optics-parity",["node","scripts/air-optics-parity.mjs"])
        run("half-sampler-parity",["node","scripts/half-sampler-parity.mjs"])
        run("bgra8-native-parity",["node","scripts/bgra8-native-parity.mjs"])
        run("blur-helper-parity",["node","scripts/blur-helper-parity.mjs"])
        run("native-blur-helper",["node","native/verify-blur-helper.mjs"],limit=180)
        run("native-caller-integrity",[sys.executable,"scripts/check-native-caller-fixtures.py"])
        run("output-witness-integrity",[sys.executable,"scripts/check-output-fixtures.py"])
        run("native-public-surface",[sys.executable,"native/verify_public_surface.py"],limit=150)
        run("native-public-sdk-audit",[sys.executable,"native/audit_public_sdk.py"],limit=180)
        run("native-button-appearance",[sys.executable,"native/verify_adaptive_button.py"],limit=180)
        run("native-sdf-floor",[sys.executable,"native/verify-sdf-floor.py","--live"],limit=90)
        run("native-sdf-materializer",[sys.executable,"native/verify-sdf-materializer.py","--live"],limit=240)
        run("native-public-paths",[sys.executable,"native/verify_public_paths.py"],limit=150)
        run("native-public-rectangles",[sys.executable,"native/bounds/verify.py","--live"],limit=180)
        run("native-public-shape-routes",[sys.executable,"native/radius/verify.py","--live"],limit=240)
        run("native-public-radius-producer-smoke",[sys.executable,"native/radius/verify_materializer.py","--live-smoke"],limit=180)
        run("native-mesh-v1-smoke",[sys.executable,"native/mesh/live.py"],limit=360,env={**os.environ,"PYTHONDONTWRITEBYTECODE":"1"})
        run("native-mesh-raster-v1",[sys.executable,"native/mesh/raster_verify.py","--live"],limit=240,env={**os.environ,"PYTHONDONTWRITEBYTECODE":"1"})
        run("apple-mesh-v1",["node","scripts/native-sdf-mesh-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("native-prefix-v1-smoke",[sys.executable,"native/prefix/live.py"],limit=240)
        run("native-clear-geometry-frontier",["node","native/verify-clear-geometry-frontier.mjs"],limit=240)
        run("native-regular-geometry-frontier",["node","native/verify-regular-geometry-frontier.mjs"],limit=180)
        run("apple-clear-geometry-frontier",["node","scripts/native-clear-geometry-frontier-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-regular-geometry-frontier",["node","scripts/native-regular-geometry-frontier-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("native-clear-geometry-expansion",["node","native/verify-clear-geometry-expansion.mjs"],limit=180)
        run("native-regular-geometry-expansion",["node","native/verify-regular-geometry-expansion.mjs"],limit=180)
        run("apple-clear-geometry-expansion",["node","scripts/native-clear-geometry-expansion-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-regular-geometry-expansion",["node","scripts/native-regular-geometry-expansion-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("native-gpu-numeric-extra-v1",[sys.executable,"native/gpu-numeric/extra_verify.py","--live"],limit=180,env={**os.environ,"PYTHONDONTWRITEBYTECODE":"1"})
        run("native-gpu-numeric-v1",[sys.executable,"native/gpu-numeric/live.py"],limit=180)
        run("native-foreground-nonvacuous",[sys.executable,"native/gpu-numeric/foreground.py","--live"],limit=180,env={**os.environ,"PYTHONDONTWRITEBYTECODE":"1"})
        run("apple-gpu-numeric-v1",["node","scripts/gpu-numeric-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("native-half-sampler",["node","native/verify-half-sampler.mjs"],limit=180)
        run("oracle-half-sampler",["node","native/verify-half-oracle.mjs",str(oracle)],limit=300)
        run("native-xr-encoding",["node","native/verify-xr-encoding.mjs"],limit=150)
        run("native-public-radius",[sys.executable,"model/probes/verify_public_glass_geometry_radius.py"],oracle,300)
        run("native-container-factors",[sys.executable,"model/probes/verify_public_container_factors.py"],oracle,420)
        run("native-tint-graph",[sys.executable,"native/verify_tint_graph.py","--oracle",str(oracle)],limit=300)
        run("apple-container",["node","scripts/container-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-native-compositor",["node","scripts/native-compositor-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-native-appearance",["node","scripts/native-appearance-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("native-backdrop-arithmetic",[sys.executable,"native/verify-backdrop-arithmetic.py"],limit=120)
        run("apple-backdrop-feedback",["node","scripts/backdrop-feedback-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-public-sdk",["node","scripts/public-sdk-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-adaptive-button",["node","scripts/adaptive-button-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-half-sampler",["node","scripts/half-sampler-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-bgra8-native-sampler",["node","scripts/bgra8-native-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("shell-font",["node","native/verify-shell-font.mjs"],limit=180)
        run("apple-shell",["node","scripts/shell-gpu-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-air-optics",["node","scripts/air-optics-gpu-check.mjs"],limit=420,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-webgpu",["node","scripts/gpu-check.mjs"],limit=420,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-point-specialization",["node","scripts/point-specialization-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-interior-specialization",["node","scripts/point-specialization-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1","LP_INTERIOR":"1"})
        run("apple-interior-edge",["node","scripts/interior-point-edge-check.mjs"],limit=180,env={**os.environ,"LP_NATIVE":"1"})
        run("apple-vector-webgpu",["node","scripts/vector-gpu-check.mjs"],limit=420,env={**os.environ,"LP_NATIVE":"1"})
        run("browser-tab-zoom",["node","scripts/browser-zoom-check.mjs"],limit=180)
        failures=[row["name"] for row in report["checks"] if row["status"]!="passed"]
        report["targetChecksPassed"]=not failures
        if failures:raise RuntimeError("Failed native checks: "+", ".join(failures))
    except BaseException as e:
        report["targetChecksPassed"]=False;report["error"]=str(e);raise
    finally:save()
if __name__=="__main__":main()
