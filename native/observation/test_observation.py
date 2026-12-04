"""Reject misaligned, corrupted or overclaimed observations and stale worklists."""
import copy
import gzip
import json
import unittest

import closure_matrix
import observe


class ObservationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.batch = json.loads(gzip.decompress(observe.RECEIPT.read_bytes()))
        cls.matrix = json.loads(closure_matrix.OUT.read_text())

    def test_replay(self):
        self.assertEqual(observe.verify(self.batch)["exactHalfWords"], 49152)

    def test_mutations(self):
        mutations = [
            lambda b: b["target"].update(build="wrong"),
            lambda b: b["replicates"][0]["rows"][0].update(fixtureID="wrong"),
            lambda b: b["replicates"][0]["rows"][0]["actual"].update(frameID="invented"),
            lambda b: b["replicates"][0]["rows"][0]["actual"].update(eventLabel="other"),
            lambda b: b["replicates"][0]["rows"][0]["actual"].update(gpuEnd=-1),
            lambda b: b["replicates"][0]["rows"][0]["actual"].update(width=7),
            lambda b: b["replicates"][0]["rows"][0]["actual"].update(sourceReadbackHex="00"),
            lambda b: b["replicates"][0]["rows"][0].update(outputF16LEHex="00"*8192),
            lambda b: b["replicates"][0]["rows"].pop(),
        ]
        for mutate in mutations:
            with self.subTest(mutation=mutate):
                batch = copy.deepcopy(self.batch)
                mutate(batch)
                with self.assertRaises(ValueError):
                    observe.verify(batch)

    def test_matrix(self):
        closure_matrix.validate(self.matrix)
        self.assertEqual(len(self.matrix["operations"]), len(closure_matrix.read("evidence/native-render-state-ledger.json")["operations"]))
        self.assertEqual(sum(r["baseline"] for r in self.matrix["operations"]), 116)
        self.assertEqual(len(self.matrix["oracleObligations"]), 3)

    def test_matrix_mutations(self):
        for key, value in (("status","native-proof"),("ownerPass",35),("prerequisites",["bogus"])):
            with self.subTest(key=key):
                matrix = copy.deepcopy(self.matrix)
                matrix["operations"][0][key] = value
                with self.assertRaises(ValueError):
                    closure_matrix.validate(matrix)


if __name__ == "__main__":
    unittest.main()
