"""Create disjoint colour and facial regions on the original UV grid.
R = palette index, G = feature index, B = feather weight for local UV movement.
"""

import json, re, sys
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import cv2 as cv
import numpy as np
from PIL import Image
from shape import labels, guides, ROOT

SLOTS = ["hair", "skin", "iris", "clothes", "ornament"]
FEATURES = ["eyeL", "eyeR", "browL", "browR", "mouth"]
faces = {}
for file in sorted(Path("maps").glob("face*.json")):
    faces.update(json.loads(file.read_text()))


def ellipse(shape, guide, pad):
    x, y, rx, ry, a = guide
    out = np.zeros(shape, "u1")
    # Only work inside the bounding box of the rotated ellipse.
    span = int(max(rx, ry) + pad + 3)
    region = np.s_[
        max(0, int(y) - span) : int(y) + span, max(0, int(x) - span) : int(x) + span
    ]
    v, u = np.mgrid[region]
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    radial = np.hypot(
        ((u - x) * c + (v - y) * s) / (rx + pad),
        ((v - y) * c - (u - x) * s) / (ry + pad),
    )
    out[region] = np.rint(np.clip((1 - radial) * 3.5, 0, 1) * 255)
    return out


def regions(key, im):
    actor, face = key.split("/")
    regions = faces[key]
    parts = guides[key]
    a = im[:, :, 3]
    L = labels(parts, a)

    def match(pattern):
        return np.array(
            [False] + [bool(re.search(pattern, p[0], re.I)) for p in parts]
        )[L]

    swim = face.startswith("swim_")
    hair = match(r"hair|fringe|braid|locks|ponytail|beard|bob\.")
    if actor in ("rio", "ageha", "hiyori"):
        hair |= match("Crown")
    head = match("^Face$|^Neck$")
    exposed = match("Hand|Fist|Grip|Wave|Forearm|Arm|Neck|^Face$")
    if swim or actor == "tsumugi":
        exposed |= match("Leg|Thigh|Shin|Calf|Foot|Torso|Waist$|Midriff")
    if actor == "samechan" and not swim:
        exposed &= ~match("Forearm|Arm")
    ornament = match(
        "brooch|belt|tie|goggle|glasses|clip|sash|beads|headband|pendant|pouch|choker|ribbon|bow|wristband|visor|buckle"
    )
    if actor == "samechan":
        ornament |= match("Crown")
    # Reconcile capsule boundaries with the actual paint around the face and hands.
    rgb = im[:, :, :3]
    R, G, B = cv.split(rgb.astype("i2"))
    hue, sat, val = cv.split(cv.cvtColor(rgb, cv.COLOR_RGB2HSV))
    warm = (
        ((hue <= 17) | (hue >= 174))
        & (R - B > 9)
        & (R - G > 5)
        & (G - B > -14)
        & (R > 91)
    )
    if actor in ("noor", "steve", "adam", "da_silva", "khalil", "faris"):
        warm &= R > G + 13
    near = cv.dilate(exposed.astype("u1"), np.ones((19, 19), "u1")) > 0
    skin = warm & (exposed | (near & (R > 135)))
    # Keep warm hair and patterned garments distinct from skin.
    skin &= ~(hair & ~head & (R < 195) & ~exposed)
    hair |= head & ~skin & (val < 139) & ~match("Neck")
    if actor == "samechan":
        hair |= (
            (hue >= 101)
            & (hue < 131)
            & (sat > 128)
            & (val < 215)
            & match("Face|Hair|Locks|Hood")
        )
    y, x = np.ogrid[: a.shape[0], : a.shape[1]]
    if actor == "samechan" and not swim:
        # The blue lining of the hood and shark overlap the same colour range as the locks.
        # Keep the hair strictly below the hood opening and above the collar.
        part = match("Face|Locks|Hood|Neck")
        # Trace the inside edge of the cream trim. The hood above it is as dark as the hair.
        edge = {
            "normal": [183, 140, 122, 120, 124, 130, 138, 150, 161, 181],
            "excited": [183, 139, 122, 120, 123, 129, 137, 149, 161, 181],
            "smile": [183, 142, 124, 122, 126, 132, 141, 151, 164, 181],
            "serious": [183, 143, 126, 122, 124, 129, 137, 148, 161, 180],
            "surprise": [174, 131, 122, 122, 127, 132, 142, 153, 167, 185],
            "ventriloquism": [197, 155, 133, 125, 126, 129, 135, 145, 157, 177],
        }
        inside = y > np.interp(x, np.arange(365, 546, 20), edge[face])
        bangs = part & (((x - 449) / 109) ** 2 + ((y - 204) / 106) ** 2 < 1) & inside
        ink = (val < 125) & (R - G < 26) & ((B >= G) | (R < 65))
        blue = (hue >= 104) & (hue <= 129) & (sat > 142) & (B - R > 35)
        tips = (
            match("Locks|Face|Neck|Collar|Hood|Shirt|Shark")
            & (x > 330)
            & (x < 575)
            & inside
            & (y < 365)
        )
        hair = (bangs & ink) | (tips & blue & ((val < 165) | (sat > 183)))
        hair &= ~((x < 402) & (y > 282) & (val > 119))
        if "ventriloquism" in key:
            hair &= ~match("Shark|SharkCrown")
        skin = skin & ((hue < 12) | (hue > 172)) & (G - B < 47)
        skin |= (
            (hue < 11)
            & (R > 200)
            & (G > 110)
            & (R - G > 18)
            & (y > 390)
            & (y < 460)
            & (x > 461)
            & (x < 555)
        )
        ornament |= (hue > 53) & (hue < 98) & (sat > 30) & part
    if actor == "mashiro":
        # Blonde hair continues through the two braids. Separate pale skin from the cream blouse.
        blonde = (hue >= 16) & (hue <= 30) & (sat >= 24) & (val > 60)
        hair = blonde & (hair | match("Face|Neck|Blouse|Ribbon|Braid|Hair") | (y < 360))
        skin = (
            warm
            & ((hue < 16) | (hue > 172))
            & (sat > 35)
            & ((head | (near & (R > 180))) | (match("Hair") & (val > 209)))
        )
        if not swim:
            skin &= head | (match("Hair") & (R > 204)) | (match("Hand") & (R > 175))
    if actor == "tsumugi":
        skin &= (hue < 11) & (sat > 32)
    if actor == "master_hookah":
        skin &= (hue >= 3) & (hue < 16) & (sat > 54) & (R > 143)
        hair |= (sat < 47) & (val > 110) & (hair | head)
    if actor == "mukai_master":
        skin &= (G - B > 15) & (R > 139)
    if actor == "minto":
        hair &= ~match("Hat")
    if actor in (
        "tsumugi",
        "naru",
        "minto",
        "rio",
        "sai",
        "regulara",
        "regularb",
        "yoru",
        "noor",
        "meguru",
    ):
        hair &= ~((R > G + 18) & (R > B + 20) & (R > 128) & (G >= B))
    if actor == "khalil" or actor == "sheikh":
        hair = match("Beard|Hair") & (val < 120)
    if actor == "hiyori" or actor == "ageha":
        hair &= ~skin
    if actor in ("kuraudo", "ayatori", "adam") and swim:
        skin |= warm & match("Torso|UpperArm|Shin|Thigh")
    if actor == "tetsuko":
        hair = a > 0
        skin = ornament = np.zeros_like(a, bool)
    if actor == "shisha_9000":
        skin = hair = np.zeros_like(a, bool)
    slots = np.full(a.shape, 4, "u1")
    slots[hair] = 1
    slots[skin] = 2
    slots[ornament & ~skin] = 5
    # Do not tint the whites of the eyes or obscured skin near a protected feature.
    slots[head & ~skin & ~hair] = 0
    if actor == "samechan":
        slots[match("Shark$") & ~hair] = 0
    if actor == "tetsuko":
        slots[:] = 1
    for item in regions.get("ornament", []):
        slots[ellipse(a.shape, item, 0) > 0] = 5
    # Preserve black ink, near-white specular highlights, silhouette and transparent pixels.
    slots[(val < 35) | ((val > 249) & (sat < 12))] = 0
    feature = np.zeros_like(a)
    strength = np.zeros_like(a)
    for i, part in enumerate(FEATURES, 1):
        if part not in regions:
            continue
        ell = regions[part]
        falloff = ellipse(a.shape, ell, min(6, max(3, ell[3] * 0.6)))
        use = falloff > strength
        feature[use] = i
        strength[use] = falloff[use]
        slots[ellipse(a.shape, ell, 1) > 0] = 0
    for eye in ("irisL", "irisR"):
        if eye in regions:
            active = (ellipse(a.shape, regions[eye], 0) > 0) & (val > 28) & (val < 246)
            slots[active] = 3
    out = np.stack((slots, feature, strength), axis=2)
    out[a < 245] = 0
    return out


def write(row):
    key = row["id"] + "/" + row["face"]
    im = np.asarray(Image.open(ROOT / row["path"]).convert("RGBA"))
    encoded = regions(key, im)
    path = Path("masks", key + ".png")
    path.parent.mkdir(exist_ok=True, parents=True)
    Image.fromarray(encoded).save(path)
    print(key, *np.bincount(encoded[:, :, 0].ravel(), minlength=6)[1:], flush=True)


if __name__ == "__main__":
    rows = json.load(open("list.json"))
    requested = sys.argv[1:]
    with ProcessPoolExecutor(max_workers=3) as pool:
        list(
            pool.map(write, [r for r in rows if not requested or r["id"] in requested])
        )
