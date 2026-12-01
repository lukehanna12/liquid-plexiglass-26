"""Extract logical witnesses from retained owned-window traces, without screen pixels."""
import gzip
import json
from pathlib import Path

ROOT = Path(__file__).parent

def read(stem, scheme):
    return [x for line in gzip.decompress((ROOT / f"{stem}-{scheme}.jsonl.gz").read_bytes()).splitlines()
            if "stage" in (x := json.loads(line))]

def rect(model):
    return model["position"] + model["bounds"][2:]

def count_keys(graph):
    return sum(len(l.get("animations", [])) for l in graph)

def segment(x):
    g = x["graph"]
    layers = [l["model"] for l in g if l["path"].startswith("0/1/0/0/") and l["path"].count("/") == 4]
    press = [rect(m) for m in layers if m["background"] and m["bounds"][3] == 24 and
             abs(m["background"]["components"][-1] - .09803921729326248) < 1e-6]
    return dict(stage=x["stage"], time=x["elapsed"], selected=x["selection"],
                pressed=press, animationKeys=count_keys(g), active=x["appActive"], key=x["key"])

def thumb(x):
    g = x["graph"]
    root = next((l for l in g if l["path"].count("/") == 4 and
                 19 <= l["model"]["bounds"][2] <= 26 and 15 <= l["model"]["bounds"][3] <= 21), None)
    if root is None:
        return None
    lift = next((l for l in g if any(f["type"] == "glassBackground" for f in l["filters"])), None)
    opacity = next((l["model"]["opacity"] for l in g if lift and l["path"] == lift["path"].rsplit("/", 2)[0]), 0)
    filters = [dict(size=l["model"]["bounds"][2:], **f) for l in g for f in l["filters"]]
    return dict(stage=x["stage"], time=x["elapsed"], value=x["value"],
                rect=rect(root["model"]), glassOpacity=opacity, filters=filters,
                animationKeys=count_keys(g), active=x["appActive"], key=x["key"])

out = {}
for scheme in ["dark", "light"]:
    out[scheme] = dict(segments=[segment(x) for x in read("segment-interaction", scheme)],
                       lift=[r for x in read("swiftui-offset", scheme) if (r := thumb(x))],
                       repeated=[r for x in read("swiftui-cell", scheme) if (r := thumb(x))],
                       programmatic=[r for x in read("swiftui-value", scheme) if (r := thumb(x))],
                       appkit=read("slider-dynamics", scheme))
# AppKit observations are retained in full in the compressed source; extract just values/rects.
for r in out.values():
    r["appkit"] = [{k: x[k] for k in ["stage", "elapsed", "value", "knob"] if k in x}
                   for x in r["appkit"]]
(ROOT / "witnesses.json").write_text(json.dumps(out, indent=2) + "\n")
