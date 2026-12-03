#!/usr/bin/env python3
"""Recompile independent arithmetic witness on exact target, compare every word."""
import pathlib, subprocess, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
with tempfile.TemporaryDirectory(prefix="lp26-backdrop-") as tmp:
    exe=pathlib.Path(tmp)/"arithmetic"
    subprocess.run(["clang","-std=c11","-O2","-ffp-contract=off",str(root/"native/BackdropArithmeticProbe.c"),"-o",str(exe)],check=True)
    actual=subprocess.check_output([str(exe)])
    expected=(root/"evidence/qualification/backdrop-feedback/arithmetic.tsv").read_bytes()
    assert actual==expected
print("8448 independent ARM arithmetic words matched")
