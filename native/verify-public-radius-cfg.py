"""Exact target-locked local CFG witness: DesignLibrary SDFStyle -> CAFilter.

This verifies a 25F80 ARM64 *local normal-return path*, not an upstream
public-state producer, an unmodeled callee, or any universal P closure.
All required native bytes are retained in the adjacent compact JSON file.
"""
from collections import deque
import hashlib
import json
from pathlib import Path
import unittest

MODEL = Path(__file__).resolve().parents[1] / "evidence" / "qualification" / "public-radius"
RECORD = MODEL / "designlibrary_sdfstyle_ca_filter_local_cfg.json"
SOURCE = MODEL / "live_swiftui_public_radius_source.json"

def _sign_extend(n, bits):
    return n - (1 << bits) if n & (1 << (bits - 1)) else n

def _control_graph(start, raw):
    end = start + len(raw)
    edges, controls, returns = {}, [], set()
    for off in range(0, len(raw), 4):
        pc = start + off
        op = int.from_bytes(raw[off:off + 4], "little")
        if op == 0xd65f0fff or (op & 0xfffffc1f) == 0xd65f0000:
            edges[pc] = []
            returns.add(pc)
        elif (op & 0xff000010) == 0x54000000:
            dest = pc + (_sign_extend((op >> 5) & 0x7ffff, 19) << 2)
            edges[pc] = [pc + 4, dest]
            controls.append((pc, dest))
        elif (op & 0x7e000000) == 0x34000000:
            dest = pc + (_sign_extend((op >> 5) & 0x7ffff, 19) << 2)
            edges[pc] = [pc + 4, dest]
            controls.append((pc, dest))
        elif (op & 0x7e000000) == 0x36000000:
            dest = pc + (_sign_extend((op >> 5) & 0x3fff, 14) << 2)
            edges[pc] = [pc + 4, dest]
            controls.append((pc, dest))
        elif (op & 0xfc000000) == 0x14000000:
            dest = pc + (_sign_extend(op & 0x3ffffff, 26) << 2)
            edges[pc] = [dest]
            controls.append((pc, dest))
        elif (op & 0xfc000000) == 0x94000000:
            # BL: restrict theorem to executions where the call returns normally.
            edges[pc] = [pc + 4]
        else:
            # No unclassified branch-register / authenticated branch-register
            # instruction is accepted inside the retained exact function.
            if (op & 0xfffffc1f) in (0xd61f0000, 0xd63f0000,
                                      0xd61f0800, 0xd63f0800,
                                      0xd61f0c00, 0xd63f0c00):
                raise AssertionError(f"Unmodeled indirect control at {pc:#x}")
            edges[pc] = [pc + 4]
        if any(next_pc not in range(start, end, 4) for next_pc in edges[pc]):
            raise AssertionError(f"Control left exact native function at {pc:#x}")
    return edges, controls, returns

def _reachable(graph, entry, omit=None):
    seen, stack = set(), [entry]
    while stack:
        current = stack.pop()
        if current in seen or current == omit:
            continue
        seen.add(current)
        stack.extend(graph[current])
    return seen

class DesignLibrarySDFStyleLocalCFG(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.w = json.loads(RECORD.read_text())
        cls.source = json.loads(SOURCE.read_text())
        cls.start = int(cls.w["function"]["start_unslid"], 16)
        cls.end = int(cls.w["function"]["end_exclusive_unslid"], 16)
        cls.raw = bytes.fromhex(cls.w["function"]["body_hex"])

    def test_exact_body_and_bound_native_source(self):
        self.assertEqual(self.w["authority"], "TARGET_NATIVE_ARM64_LOCAL_NORMAL_RETURN_PATH_ONLY")
        self.assertEqual(self.w["target"]["build"], "25F80")
        self.assertEqual(self.w["target"]["native_image"], "DesignLibrary")
        self.assertEqual(len(self.raw), 2592)
        self.assertEqual(self.end - self.start, len(self.raw))
        self.assertEqual(self.w["function"]["instruction_words"], 648)
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), self.w["function"]["body_sha256"])
        src = self.source["static_provenance"]
        self.assertEqual(src["cache_subfile"], self.w["target"]["dyld_cache_subfile"])
        offset = int(src["instruction_window_unslid"], 16) - self.start
        self.assertEqual(self.raw[offset:offset + 64].hex(), src["instruction_window_hex"])
        self.assertEqual(hashlib.sha256(self.raw[offset:offset + 64]).hexdigest(),
                         src["instruction_window_sha256"])

    def test_exact_instruction_causal_chain(self):
        for site, expected_bytes in self.w["claimed_structure"]["exact_instructions_le"].items():
            address = int(site, 16)
            self.assertEqual(self.raw[address - self.start:address - self.start + 4].hex(),
                             expected_bytes, site)
        self.assertEqual(self.w["claimed_structure"]["exact_instructions_le"]["0x23ffbc760"], "01106c1e")
        self.assertEqual(self.w["claimed_structure"]["exact_instructions_le"]["0x23ffbc764"], "0008611e")
        self.assertEqual(self.w["claimed_structure"]["exact_instructions_le"]["0x23ffbc780"], "a2028052")

    def test_all_normal_returns_must_pass_native_handoff(self):
        graph, controls, returns = _control_graph(self.start, self.raw)
        recorded = [(int(a, 16), int(b, 16)) for a, b in
                    self.w["claimed_structure"]["direct_control_edges"]]
        self.assertEqual(controls, recorded)
        self.assertEqual(len(controls), 11)
        self.assertTrue(all(dst > src for src, dst in controls))
        expected_return = int(self.w["claimed_structure"]["normal_return_site"], 16)
        self.assertEqual(returns, {expected_return})
        full = _reachable(graph, self.start)
        self.assertEqual(len(full), self.w["function"]["instruction_words"])
        self.assertIn(expected_return, full)
        for address_hex in self.w["claimed_structure"]["normal_return_requires_sites"]:
            address = int(address_hex, 16)
            with self.subTest(site=address_hex):
                self.assertIn(address, full)
                self.assertTrue(returns.isdisjoint(_reachable(graph, self.start, omit=address)))
        self.assertEqual(self.w["claimed_structure"]["indirect_control_transfers_inside_function"], 0)
        self.assertEqual(self.w["claimed_structure"]["normal_return_bypass_count"], 0)

    def test_canonical_P_remains_open(self):
        self.assertEqual(self.source["proof_status"], "LG-P-SCALARS-OPEN")
        self.assertTrue(any("upstream" in s for s in self.w["limits"]))

if __name__ == "__main__":
    unittest.main()
