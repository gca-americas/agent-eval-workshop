"""One-time prep of the copied DevFest master deck into a clean 3-template + asset-shelf deck.

- Keeps only: Cover (slide 1), Section frame (slide 20), Content chrome (slide 64)
- Strips non-chrome elements from the content + section templates
- Creates an 'asset shelf' slide and uploads every icon / illustration onto it once
  (createImage later reuses their fresh contentUrls on every slide)
"""

import json
import pathlib
import subprocess
import sys
import time

G = "/google/bin/releases/gemini-agents-gslides/gslides"
P = "16cvbM3hWQYlZumgfI8gzLtBw5bHM-XxoLZwarShINkI"
V2 = pathlib.Path(__file__).parent
ASSETS = V2.parent / "assets"

COVER, SECTION, CONTENT = "h83065d68867cc31_1_0", "h5392727e58ce1d50_0_0", "h5392727e58ce1d50_0_235"
SHELF = "zz_asset_shelf"


def run(args, check=True):
    r = subprocess.run(args, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError(f"{args[:4]} failed: {r.stdout}\n{r.stderr}")
    return r


def info():
    return json.loads(run([G, "readonly", "info", P, "--json"]).stdout)


def raw(reqs, name="prep"):
    f = V2 / f"{name}.json"
    f.write_text(json.dumps(reqs))
    run([G, "mutate", "raw-batch", P, "--file", str(f)])


def strip():
    inf = info()
    keep = {COVER, SECTION, CONTENT, SHELF}
    reqs = [{"deleteObject": {"objectId": s["objectId"]}} for s in inf["slides"] if s["objectId"] not in keep]
    for s in inf["slides"]:
        if s["objectId"] == CONTENT:
            for e in s["pageElements"]:
                if e["objectId"] not in ("h5392727e58ce1d50_0_236", "h5392727e58ce1d50_0_237", "h5392727e58ce1d50_0_238"):
                    reqs.append({"deleteObject": {"objectId": e["objectId"]}})
        if s["objectId"] == SECTION:
            for e in s["pageElements"]:
                if e["objectId"] in ("h5392727e58ce1d50_0_177", "test_img_robot_01"):
                    reqs.append({"deleteObject": {"objectId": e["objectId"]}})
    if not any(s["objectId"] == SHELF for s in inf["slides"]):
        reqs.append({"createSlide": {"objectId": SHELF, "slideLayoutReference": {"predefinedLayout": "BLANK"}}})
    if reqs:
        raw(reqs, "prep_strip")
    print(f"strip: {len(reqs)} requests")


def shelf_assets():
    inf = info()
    shelf = next(s for s in inf["slides"] if s["objectId"] == SHELF)
    have = {e.get("description", "") for e in shelf.get("pageElements", [])}
    return shelf, have


def upload(paths):
    for p in paths:
        _, have = shelf_assets()
        name = p.stem
        if name in have:
            continue
        for attempt in range(8):
            r = run([G, "mutate", "insert-image-from-file", P, "--slide", SHELF, "--file", str(p),
                     "--x", "10", "--y", "10", "--width", "60", "--height", "60", "--json"], check=False)
            if r.returncode == 0:
                break
            print(f"  retry {name} ({attempt}) {r.stdout[:80]}{r.stderr[:80]}")
            time.sleep(8 + attempt * 6)
        else:
            sys.exit(f"upload failed {name}")
        # tag the newest image on the shelf with the asset name (description = alt text)
        shelf, _ = shelf_assets()
        imgs = [e for e in shelf["pageElements"] if "image" in e and not e.get("description")]
        new = imgs[-1]
        raw([{"updatePageElementAltText": {"objectId": new["objectId"], "description": name}}], "prep_alt")
        print(f"  uploaded {name} -> {new['objectId']}")


if __name__ == "__main__":
    strip()
    files = sorted((ASSETS / "icons").glob("*.png")) + sorted((ASSETS / "illus").glob("*.png"))
    upload(files)
    shelf, have = shelf_assets()
    print("shelf assets:", sorted(have))
