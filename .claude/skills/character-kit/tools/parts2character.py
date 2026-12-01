#!/usr/bin/env python3
"""Turn exported artwork layers into a cut-out character: cropped part PNGs + character.json for cutout.js.

    python3 parts2character.py <layers_dir | file.psd> <out_dir> [--name maya]

Input: every layer exported as a FULL-CANVAS transparent PNG (all files the same size, so positions line up), named
by the convention in ../ARTWORK.md:
    torso.png  head.png  neck.png  legs.png | leg_l_upper.png leg_l_lower.png leg_r_upper.png leg_r_lower.png
    arm_l_upper.png arm_l_lower.png arm_r_upper.png arm_r_lower.png  prop_<name>.png
    eyes/open.png eyes/closed.png eyes/half.png ...   mouth/X.png mouth/A.png ... mouth/H.png (+ smile grin ...)
    brows/neutral.png brows/up.png ...
A layered .psd works too (needs `pip install psd-tools`): layer names as above, groups named eyes / mouth / brows.
Optional <layers_dir>/rig.json overrides: {"pivots": {"head": [x, y]}, "parents": {"prop_mic": "arm_r_lower"},
"z": {"arm_l_upper": 1}, "angles": {"arm_l_upper": 25}} (pivots in canvas pixels; angles = rest pose in degrees).
"""
import json
import sys
from pathlib import Path

from PIL import Image

PARENT = {"head": "torso", "neck": "torso", "legs": "torso", "arm_l_upper": "torso", "arm_r_upper": "torso",
          "arm_l_lower": "arm_l_upper", "arm_r_lower": "arm_r_upper", "leg_l_upper": "torso", "leg_r_upper": "torso",
          "leg_l_lower": "leg_l_upper", "leg_r_lower": "leg_r_upper"}
Z = {"leg_l_upper": 1, "leg_l_lower": 1, "leg_r_upper": 1, "leg_r_lower": 1, "legs": 1, "arm_l_upper": 2, "arm_l_lower": 2,
     "torso": 3, "neck": 3, "head": 4, "arm_r_upper": 5, "arm_r_lower": 5}
SWAPS = ("eyes", "mouth", "brows")
PAD = 2


def load_layers(src: Path):
    """-> {name: RGBA Image (full canvas)}; names like 'head', 'mouth/A'."""
    layers = {}
    if src.suffix.lower() == ".psd":
        from psd_tools import PSDImage  # optional dependency
        psd = PSDImage.open(src)
        W, H = psd.size

        def walk(group, prefix=""):
            for lay in group:
                name = lay.name.strip().lower().replace(" ", "_")
                if lay.is_group():
                    walk(lay, (name + "/") if name in SWAPS else prefix)
                elif lay.is_visible() or prefix:
                    canvas = Image.new("RGBA", (W, H))
                    im = lay.composite()
                    if im is not None:
                        canvas.paste(im, (lay.left, lay.top), im)
                        layers[prefix + name] = canvas
        walk(psd)
        return layers
    for f in sorted(src.rglob("*.png")):
        rel = f.relative_to(src).with_suffix("").as_posix().lower().replace(" ", "_")
        layers[rel] = Image.open(f).convert("RGBA")
    return layers


def bbox(im):
    b = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if not b:
        return None
    W, H = im.size
    return (max(0, b[0] - PAD), max(0, b[1] - PAD), min(W, b[2] + PAD), min(H, b[3] + PAD))


def default_pivot(name, b):
    x0, y0, x1, y1 = b
    w, h = x1 - x0, y1 - y0
    cx = (x0 + x1) / 2
    if name == "torso":
        return [cx, y1 - min(w, h) * 0.25]          # hip, a little above the bottom of the torso
    if name in ("head", "neck"):
        return [cx, y1 - h * 0.06]                   # base of the head
    if "_upper" in name or "_lower" in name:
        return [cx, y0 + min(w, h) * 0.5]            # top joint: shoulder / elbow / hip / knee (round end)
    if name == "legs":
        return [cx, y0 + h * 0.04]
    return [cx, (y0 + y1) / 2]


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(2)
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    name = sys.argv[sys.argv.index("--name") + 1] if "--name" in sys.argv else out.name
    over = {}
    if src.is_dir() and (src / "rig.json").exists():
        over = json.loads((src / "rig.json").read_text())
    layers = load_layers(src)
    if not layers:
        sys.exit("no layers found")
    sizes = {im.size for im in layers.values()}
    if len(sizes) != 1:
        sys.exit(f"all layers must be exported at the same canvas size, got {sizes}")
    W, H = sizes.pop()
    (out / "parts").mkdir(parents=True, exist_ok=True)

    plain = {n: im for n, im in layers.items() if "/" not in n}
    sets = {}
    for n, im in layers.items():
        if "/" in n:
            kind, state = n.split("/", 1)
            if len(state) == 1 and state.upper() in "XABCDEFGH":
                state = state.upper()           # the standard mouth letters are capitals
            if kind in SWAPS:
                sets.setdefault(kind, {})[state] = im
    if "torso" not in plain:
        sys.exit("a 'torso' layer is required (it is the root every other part hangs from)")

    parts, boxes, pivots = [], {}, {}
    for n, im in plain.items():
        b = bbox(im)
        if not b:
            print("skip empty layer", n)
            continue
        boxes[n] = b
        pivots[n] = list(over.get("pivots", {}).get(n, default_pivot(n, b)))
        im.crop(b).save(out / "parts" / f"{n}.png")
    union = [min(b[0] for b in boxes.values()), min(b[1] for b in boxes.values()), max(b[2] for b in boxes.values()), max(b[3] for b in boxes.values())]
    for n, b in boxes.items():
        par = over.get("parents", {}).get(n, PARENT.get(n, None if n == "torso" else "torso"))
        if par and par not in boxes:
            par = "torso"
        px, py = pivots[n]
        if par:
            pb = boxes[par]
            x, y = px - pb[0], py - pb[1]
        else:
            x, y = px, py
        parts.append({"id": n, "src": f"parts/{n}.png", "w": b[2] - b[0], "h": b[3] - b[1], "x": round(x, 1), "y": round(y, 1),
                      "pivot": [round(px - b[0], 1), round(py - b[1], 1)], "parent": par, "z": over.get("z", {}).get(n, Z.get(n, 6)),
                      "angle": over.get("angles", {}).get(n, 0)})
    swaps = {}
    for kind, states in sets.items():
        bs = [bbox(im) for im in states.values()]
        bs = [b for b in bs if b]
        if not bs:
            continue
        u = (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))
        host = "head" if "head" in boxes else "torso"
        hb = boxes[host]
        (out / "parts" / kind).mkdir(exist_ok=True)
        st = {}
        for state, im in states.items():
            im.crop(u).save(out / "parts" / kind / f"{state}.png")
            st[state] = f"parts/{kind}/{state}.png"
        swaps[kind] = {"part": host, "x": u[0] - hb[0], "y": u[1] - hb[1], "w": u[2] - u[0], "h": u[3] - u[1], "states": st}
    data = {"name": name, "size": [W, H], "anchor": [round((union[0] + union[2]) / 2, 1), union[3]], "parts": parts, "swaps": swaps}
    (out / "character.json").write_text(json.dumps(data, indent=1))
    print(f"{name}: {len(parts)} parts, swaps {', '.join(f'{k}({len(v["states"])})' for k, v in swaps.items()) or 'none'} -> {out / 'character.json'}")
    missing = [s for s in "XABCDEFGH" if "mouth" in swaps and s not in swaps["mouth"]["states"]]
    if missing:
        print("note: mouth shapes not drawn (fallbacks will be used):", " ".join(missing))


if __name__ == "__main__":
    main()
