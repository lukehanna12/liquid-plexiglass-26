"""Replay unchanged Pass 35 audit on its exact historical commit."""
from pathlib import Path
import argparse
import subprocess
import sys
import tempfile
ROOT = Path(__file__).resolve().parents[1]
PIN = "2be8f7e7e810f72c800381d626a297ad052f379e"
parser = argparse.ArgumentParser()
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--cross-stage", action="store_true")
mode.add_argument("--structural", action="store_true")
args = parser.parse_args()
entry = ("native/cross-stage-v1/verify.py" if args.cross_stage else
         "native/observation/cross_stage_audit.py" if args.structural else
         "native/observation/final_audit.py")
def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args], text=True).strip()
assert git("rev-parse", "--is-shallow-repository") == "false"
subprocess.run(["git", "-C", str(ROOT), "merge-base", "--is-ancestor", PIN, "HEAD"], check=True)
with tempfile.TemporaryDirectory(prefix="lp26-pass35-") as td:
    checkout = Path(td) / "audit"
    subprocess.run(["git", "-C", str(ROOT), "worktree", "add", "--detach", str(checkout), PIN], check=True, stdout=subprocess.DEVNULL)
    try:
        assert subprocess.check_output(["git", "-C", str(checkout), "rev-parse", "HEAD"], text=True).strip() == PIN
        assert not subprocess.check_output(["git", "-C", str(checkout), "status", "--porcelain"], text=True).strip()
        subprocess.run([sys.executable, str(checkout / entry)], cwd=checkout, check=True)
    finally:
        subprocess.run(["git", "-C", str(ROOT), "worktree", "remove", str(checkout)], check=True)
print("Historical verifier " + entry + " replayed on " + PIN)
