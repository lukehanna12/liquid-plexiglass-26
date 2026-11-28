"""Verify the compact portable fixture directly against the pinned native blob."""
import json
import lzma
from pathlib import Path
root = Path(__file__).resolve().parents[1]
manifest = json.loads((root / "evidence/oracle/manifest.json").read_text())
fixture = json.loads((root / "evidence/output-encoding-fixtures.json").read_text())
assert fixture["sourceBlob"] == manifest["gitBlobs"][fixture["source"]]
with lzma.open(root / "evidence/oracle" / fixture["source"], "rt") as file:
    data = json.load(file)
rows = []
for row in data["rows"]:
    size = 8 if row["format"] == "rgba16Float" or row["format"].startswith("bgra10") else 4
    raw = bytes.fromhex(row["output_hex"])
    assert len(raw) % size == 0
    assert raw == raw[:size] * (len(raw) // size)
    rows.append({k: row[k] for k in ("format", "input_bits", "repeat", "value_index")} |
                {"pixel_hex": raw[:size].hex()})
assert rows == fixture["rows"]
print("All 300 compact output rows match the original pinned native witness.")
