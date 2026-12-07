#!/usr/bin/env python3
"""Turn the workshop deck into diagram data for the workbench.

Reads a Slides API presentation JSON (`gslides readonly info <deck> --json`) and writes
web/src/diagrams/deck.json: for every slide, its title and its shapes, lines and icons in slide points.
The workbench draws these as SVG, so each workbench page shows the same diagram as the slide it pairs with.

Usage: scripts/deck_to_diagrams.py <presentation.json> [out.json]
"""
from __future__ import annotations

import json
import math
import pathlib
import sys

EMU = 12700.0
CHROME_ASSETS = {"g_logo", "devfest_lockup", "frame_cover", "frame_content"}


def hex_color(c: dict | None) -> str | None:
    if not c:
        return None
    rgb = c.get("rgbColor")
    if rgb is None:
        return "#18181B"
    return "#%02X%02X%02X" % tuple(int(round(rgb.get(k, 0) * 255)) for k in ("red", "green", "blue"))


def affine(el: dict):
    t = el.get("transform", {})
    a, b = t.get("scaleX", 0.0), t.get("shearY", 0.0)
    c, d = t.get("shearX", 0.0), t.get("scaleY", 0.0)
    e, f = t.get("translateX", 0.0) / EMU, t.get("translateY", 0.0) / EMU
    w = el.get("size", {}).get("width", {}).get("magnitude", 0) / EMU
    h = el.get("size", {}).get("height", {}).get("magnitude", 0) / EMU
    return (a, b, c, d, e, f), w, h


def apply(m, x, y):
    a, b, c, d, e, f = m
    return (round(a * x + c * y + e, 2), round(b * x + d * y + f, 2))


def box(el: dict):
    """Position, size and rotation (degrees) of a shape or image."""
    m, w, h = affine(el)
    a, b, c, d, e, f = m
    sx, sy = math.hypot(a, b), math.hypot(c, d)
    rot = math.degrees(math.atan2(b, a)) if (abs(b) > 1e-9 or a < 0) else 0.0
    return round(e, 2), round(f, 2), round(w * sx, 2), round(h * sy, 2), round(rot, 2)


def paragraphs(shape: dict):
    out, cur = [], None
    for te in shape.get("text", {}).get("textElements", []):
        if "paragraphMarker" in te:
            st = te["paragraphMarker"].get("style", {})
            cur = {"align": st.get("alignment", "START"), "ls": st.get("lineSpacing", 100), "runs": []}
            out.append(cur)
        elif "textRun" in te and cur is not None:
            tr = te["textRun"]
            s = tr.get("content", "").replace("\x0b", "\n")
            if s.endswith("\n"):
                s = s[:-1]
            if not s:
                continue
            st = tr.get("style", {})
            fam = st.get("fontFamily", "Google Sans")
            run = {"s": s, "sz": st.get("fontSize", {}).get("magnitude", 11)}
            if st.get("bold"):
                run["b"] = 1
            if st.get("strikethrough"):
                run["strike"] = 1
            if "Mono" in fam or "Courier" in fam:
                run["mono"] = 1
            col = hex_color(st.get("foregroundColor", {}).get("opaqueColor"))
            if col:
                run["c"] = col
            cur["runs"].append(run)
    return [p for p in out if p["runs"]]


def convert_shape(el: dict):
    sh = el["shape"]
    sp = sh.get("shapeProperties", {})
    x, y, w, h, rot = box(el)
    out = {"t": "shape", "id": el["objectId"], "kind": sh.get("shapeType", "RECTANGLE"),
           "x": x, "y": y, "w": w, "h": h}
    if rot:
        out["rot"] = rot
    bg = sp.get("shapeBackgroundFill", {})
    if bg.get("propertyState") != "NOT_RENDERED" and "solidFill" in bg:
        out["fill"] = hex_color(bg["solidFill"].get("color"))
        alpha = bg["solidFill"].get("alpha", 1)
        if alpha < 1:
            out["fo"] = round(alpha, 2)
    ol = sp.get("outline", {})
    if ol.get("propertyState") != "NOT_RENDERED" and "outlineFill" in ol:
        out["stroke"] = hex_color(ol["outlineFill"].get("solidFill", {}).get("color"))
        out["sw"] = round(ol.get("weight", {}).get("magnitude", 9525) / EMU, 2)
        if ol.get("dashStyle", "SOLID") != "SOLID":
            out["dash"] = 1
    out["va"] = sp.get("contentAlignment", "TOP")
    paras = paragraphs(sh)
    if paras:
        out["paras"] = paras
    return out


def convert_line(el: dict):
    ln = el["line"]
    lp = ln.get("lineProperties", {})
    m, w, h = affine(el)
    kind = ln.get("lineType", "STRAIGHT_CONNECTOR_1")
    p0, p1 = apply(m, 0, 0), apply(m, w, h)
    sc, ec = lp.get("startConnection", {}), lp.get("endConnection", {})
    normal = {0: (0, -1), 1: (-1, 0), 2: (0, 1), 3: (1, 0)}.get(sc.get("connectionSiteIndex"))
    if kind.startswith("CURVED") and normal and sc.get("connectionSiteIndex") == ec.get("connectionSiteIndex"):
        k = 32  # same side on both shapes: a U that dips away from them
        c1 = (round(p0[0] + normal[0] * k, 2), round(p0[1] + normal[1] * k, 2))
        c2 = (round(p1[0] + normal[0] * k, 2), round(p1[1] + normal[1] * k, 2))
        d = f"M{p0[0]} {p0[1]} C{c1[0]} {c1[1]} {c2[0]} {c2[1]} {p1[0]} {p1[1]}"
    elif kind.startswith("CURVED_CONNECTOR_2"):
        c1, c2 = apply(m, 0.55 * w, 0), apply(m, w, 0.45 * h)
        d = f"M{p0[0]} {p0[1]} C{c1[0]} {c1[1]} {c2[0]} {c2[1]} {p1[0]} {p1[1]}"
    elif kind.startswith("CURVED"):
        c1, c2 = apply(m, w / 2, 0), apply(m, w / 2, h)
        d = f"M{p0[0]} {p0[1]} C{c1[0]} {c1[1]} {c2[0]} {c2[1]} {p1[0]} {p1[1]}"
    elif kind.startswith("BENT_CONNECTOR_2"):
        q = apply(m, w, 0)
        d = f"M{p0[0]} {p0[1]} L{q[0]} {q[1]} L{p1[0]} {p1[1]}"
    elif kind.startswith("BENT"):
        q1, q2 = apply(m, w / 2, 0), apply(m, w / 2, h)
        d = f"M{p0[0]} {p0[1]} L{q1[0]} {q1[1]} L{q2[0]} {q2[1]} L{p1[0]} {p1[1]}"
    else:
        d = f"M{p0[0]} {p0[1]} L{p1[0]} {p1[1]}"
    out = {"t": "line", "id": el["objectId"], "d": d,
           "c": hex_color(lp.get("lineFill", {}).get("solidFill", {}).get("color")) or "#18181B",
           "w": round(lp.get("weight", {}).get("magnitude", 12700) / EMU, 2)}
    if lp.get("dashStyle", "SOLID") != "SOLID":
        out["dash"] = 1
    if lp.get("endArrow", "NONE") != "NONE":
        out["end"] = 1
    if lp.get("startArrow", "NONE") != "NONE":
        out["start"] = 1
    return out


def plain(shape_out: dict) -> str:
    return " ".join("".join(r["s"] for r in p["runs"]) for p in shape_out.get("paras", [])).strip()


def convert_slide(slide: dict, number: int):
    els, title = [], ""
    for el in slide.get("pageElements", []):
        if "image" in el:
            asset = (el.get("title") or "").removeprefix("asset:")
            if not asset or asset in CHROME_ASSETS:
                continue
            x, y, w, h, _ = box(el)
            els.append({"t": "img", "id": el["objectId"], "asset": asset, "x": x, "y": y, "w": w, "h": h})
        elif "shape" in el:
            s = convert_shape(el)
            has_text = bool(s.get("paras"))
            if not has_text and "fill" not in s and "stroke" not in s:
                continue  # invisible connector anchors
            big = max((r["sz"] for p in s.get("paras", []) for r in p["runs"]), default=0)
            if has_text and big >= 26 and s["y"] < 70 and not title:
                title = " ".join(plain(s).split())
                continue
            els.append(s)
        elif "line" in el:
            els.append(convert_line(el))
    ys = []
    for e in els:
        if e["t"] == "line":
            nums = [float(v) for v in e["d"].replace("M", " ").replace("C", " ").replace("L", " ").split()]
            ys += nums[1::2]
        elif not e.get("rot"):
            ys += [e["y"], e["y"] + e["h"]]
    y0 = max(0, math.floor(min(ys) - 8)) if ys else 0
    y1 = min(405, math.ceil(max(ys) + 8)) if ys else 405
    return {"id": slide["objectId"], "n": number, "title": title, "y0": y0, "y1": y1, "els": els}


def main() -> None:
    src = pathlib.Path(sys.argv[1])
    out = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else (
        pathlib.Path(__file__).resolve().parent.parent / "web" / "src" / "diagrams" / "deck.json")
    deck = json.loads(src.read_text())
    slides = {}
    for i, s in enumerate(deck["slides"], 1):
        if s.get("slideProperties", {}).get("isSkipped"):
            continue
        slides[s["objectId"]] = convert_slide(s, i)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"deck_title": deck.get("title", ""), "slides": slides}, ensure_ascii=False))
    print(f"wrote {out} ({out.stat().st_size // 1024} KB): {len(slides)} slides")
    for s in slides.values():
        print(f"  {s['n']:2d} {s['id']:24s} {len(s['els']):3d} els  y {s['y0']}-{s['y1']}  {s['title']}")


if __name__ == "__main__":
    main()
