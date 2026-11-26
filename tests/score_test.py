import json, pathlib, tempfile, unittest, hashlib, subprocess, sys
from scripts.score import compare
class ScoreTests(unittest.TestCase):
    def test_exact(self):
        self.assertTrue(compare(bytes([1,2,3,255]),bytes([1,2,3,255]),1,1,[0,0,1,1])["exact"])
    def test_error(self):
        r=compare(bytes([0,0,0,255]),bytes([10,10,10,255]),1,1,[0,0,1,1]);self.assertEqual(r["rmse"],10)
    def test_roi(self):
        with self.assertRaises(ValueError):compare(bytes(4),bytes(4),1,1,[0,0,2,1])
if __name__=="__main__":unittest.main()
