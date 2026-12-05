"""Guard the owner-authorized input boundary without modifying diagnostic evidence."""
import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REF = "evidence/native-input-provider-scope.json"


def read(path):
    return json.loads((ROOT / path).read_text())


class InputProviderScopeTests(unittest.TestCase):
    def test_scope_and_evidence(self):
        scope = read(REF)
        self.assertEqual(scope["excludedProvider"]["id"], "external-os-window-shadow")
        self.assertEqual(scope["excludedProvider"]["status"], "excluded-input-provider")
        self.assertEqual(scope["observation"]["attribution"], "project-owner-observed")
        self.assertEqual(scope["observation"]["causalVerification"], "not independently isolated")
        policy = scope["qualificationPolicy"]
        for key in ("baselineDenominatorChanged", "operationStatusesChanged",
                    "oracleObligationsChanged", "rawEvidenceChanged",
                    "strictGraphGateRelaxed", "newNumericalTolerance"):
            self.assertIs(policy[key], False)
        base = ROOT / "evidence/qualification/native-environment"
        expected = {str(p.relative_to(ROOT)) for p in base.rglob("*") if p.is_file()}
        self.assertEqual(expected, set(scope["retainedEvidenceSHA256"]))
        for p, digest in scope["retainedEvidenceSHA256"].items():
            self.assertEqual(hashlib.sha256((ROOT / p).read_bytes()).hexdigest(), digest, p)
        for path in ("evidence/native-render-state-ledger.json",
                     "evidence/native-environment-contract.json",
                     "evidence/native-pass-ownership.json",
                     "evidence/native-closure-matrix.json"):
            self.assertEqual(read(path)["inputProviderScope"], REF, path)
        matrix = read("evidence/native-closure-matrix.json")
        self.assertEqual({r["id"] for r in matrix["operations"]
                          if r.get("inputProviderScope") == REF},
                         set(scope["affectedOperations"]))
        self.assertEqual(matrix["baselineCount"], 116)
        self.assertEqual(len(matrix["oracleObligations"]), 3)
        for r in matrix["operations"]:
            if r["id"] in scope["affectedOperations"]:
                self.assertIn(REF, r["evidence"])
                self.assertIn("remain unwaived", r["remainingOrProofScope"])


if __name__ == "__main__":
    unittest.main()
