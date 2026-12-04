"""Reusable observation envelope primitives; fail closed before adapter replay."""
import hashlib
import json
import math


def identity(request):
    return hashlib.sha256(json.dumps(request, sort_keys=True, separators=(",", ":"),
                                     allow_nan=False).encode()).hexdigest()


def validate_envelope(batch):
    if batch.get("schema") != 1 or not isinstance(batch.get("scope"), str):
        raise ValueError("Invalid observation schema/scope")
    if not isinstance(batch.get("target"), dict):
        raise ValueError("Target fingerprint missing")
    replicas = batch.get("replicates")
    if not isinstance(replicas, list) or len(replicas) < 2:
        raise ValueError("Independent replicates required")
    expected = None
    for rep in replicas:
        rows = rep.get("rows")
        if not isinstance(rows, list) or not rows:
            raise ValueError("Empty replicate")
        keys = []
        labels = set()
        for row in rows:
            request, actual = row.get("requested"), row.get("actual")
            if not isinstance(request, dict) or not isinstance(actual, dict):
                raise ValueError("Requested and actual state required")
            key = identity(request)
            if key != row.get("fixtureID") or key in keys:
                raise ValueError("Incorrect or duplicated fixture identity")
            keys.append(key)
            label = actual.get("eventLabel")
            if not isinstance(label, str) or not label or label in labels:
                raise ValueError("Absent or duplicated event identity")
            labels.add(label)
            if "frameID" not in actual or "nativeResourceID" not in actual:
                raise ValueError("Explicit unobserved identity fields required")
            start, end = actual.get("gpuStart"), actual.get("gpuEnd")
            if (start is None) != (end is None):
                raise ValueError("Partial timing interval")
            if start is not None and (not math.isfinite(start) or not math.isfinite(end)
                                      or not 0 < start <= end):
                raise ValueError("Invalid observed GPU interval")
        if expected is not None and keys != expected:
            raise ValueError("Replicate fixture identities differ")
        expected = keys
    return len(expected)
