"""Require every original control frame and channel across four hosted GPU shards."""
import json
import math
import sys
from pathlib import Path

root = Path(sys.argv[1])
reports = []
for shard in range(4):
    report = json.loads((root / f"native-control-webgpu-{shard}" /
                         "native-controls-gpu.json").read_text())
    expected = list(range(shard, 78, 4))
    if not (report["shard"] == shard and report["native"] is False
            and report["frameIds"] == expected
            and report["totalFrames"] == 78
            and report["frames"] == len(expected)
            and math.isfinite(report["maxAbsoluteError"])
            and 0 <= report["maxAbsoluteError"] <= 2e-4):
        raise SystemExit(f"Unqualified control shard {shard}")
    reports.append(report)
frames = sum(r["frames"] for r in reports)
channels = sum(r["channels"] for r in reports)
if frames != 78 or channels != 71488:
    raise SystemExit(f"Unexpected control coverage: {frames} frames, {channels} channels")
print(json.dumps({"frames": frames, "channels": channels,
                  "maxAbsoluteError": max(r["maxAbsoluteError"] for r in reports),
                  "shards": 4, "qualified": True}))
