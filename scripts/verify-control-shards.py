"""Require every original control frame and channel across the configured hosted GPU shards."""
import json
import math
import sys
from pathlib import Path

root = Path(sys.argv[1])
shard_count = int(sys.argv[2]) if len(sys.argv) > 2 else 4
if not 1 <= shard_count <= 98:
    raise SystemExit("Invalid shard count")
# Per-frame channel inventory: 48 small frames, 2 full segment witnesses,
# 6 menu-size frames, 6 full slider-thumb frames, 36 small frames.
frame_channels = [48] * 48 + [178 * 32 * 4] * 2 + [12 * 10 * 4] * 6 + [32 * 26 * 4] * 6 + [48] * 36
assert len(frame_channels) == 98 and sum(frame_channels) == 72448
reports = []
for shard in range(shard_count):
    report = json.loads((root / f"native-control-webgpu-{shard}" /
                         "native-controls-gpu.json").read_text())
    expected = list(range(shard, 98, shard_count))
    if not (report["shard"] == shard and report["native"] is False
            and report["shardCount"] == shard_count
            and report["frameIds"] == expected
            and report["channels"] == sum(frame_channels[i] for i in expected)
            and report["totalFrames"] == 98
            and report["frames"] == len(expected)
            and math.isfinite(report["maxAbsoluteError"])
            and 0 <= report["maxAbsoluteError"] <= 2e-4):
        raise SystemExit(f"Unqualified control shard {shard}")
    reports.append(report)
frames = sum(r["frames"] for r in reports)
channels = sum(r["channels"] for r in reports)
if frames != 98 or channels != 72448:
    raise SystemExit(f"Unexpected control coverage: {frames} frames, {channels} channels")
print(json.dumps({"frames": frames, "channels": channels,
                  "maxAbsoluteError": max(r["maxAbsoluteError"] for r in reports),
                  "shards": shard_count, "qualified": True}))
