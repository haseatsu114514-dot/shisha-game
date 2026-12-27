"""Generate conforming triangular shells from hand-placed axial guides. Run from the project directory."""

import json, sys, os, hashlib, pickle
from pathlib import Path
import cv2 as cv, numpy as np
from scipy.spatial import Delaunay
from PIL import Image

cv.setNumThreads(1)
ROOT = Path(os.getenv("ART", "source"))
guides = {}
for p in Path("maps").glob("group*.json"):
    guides.update(json.loads(p.read_text()))


def labels(parts, a):
    # assign the foreground to the first covering bone, otherwise the nearest envelope
    h, w = a.shape
    k = w / 300
    Y, X = np.mgrid[:h, :w].astype("f")
    X = (X + 0.5) / k
    Y = (Y + 0.5) / k
    best = np.full(a.shape, 1e6, "f")
    L = np.zeros_like(a)
    for i, (_, _, _, path) in enumerate(parts):
        for (x, y, r), (u, v, s) in zip(path, path[1:] or path):
            x0 = max(0, int(k * (min(x, u) - max(r, s) - 38)))
            x1 = int(k * (max(x, u) + max(r, s) + 38))
            y0 = max(0, int(k * (min(y, v) - max(r, s) - 38)))
            y1 = int(k * (max(y, v) + max(r, s) + 38))
            roi = np.s_[y0:y1, x0:x1]
            dx = X[roi] - x
            dy = Y[roi] - y
            b = u - x
            c = v - y
            t = ((dx * b + dy * c) / max(0.01, b * b + c * c)).clip(0, 1)
            d = np.sqrt((dx - b * t) ** 2 + (dy - c * t) ** 2) - r - (s - r) * t
            replace = (best[roi] > 0) & (d < best[roi])
            best[roi][replace] = d[replace]
            L[roi][replace] = i + 1
    L[cv.dilate((a > 2).astype("uint8"), np.ones((13, 13), "uint8")) == 0] = 0
    return L


def triangulate(L):
    # dense samples along shared part seams, adaptive lattice in the interior
    edge = cv.dilate(L, None) != cv.erode(L, None)
    y, x = np.mgrid[: L.shape[0], : L.shape[1]]
    inside = cv.dilate(L, np.ones((21, 21), "uint8")) > 0
    keep = inside & ((x + 4 * ((y // 11) % 2)) % 11 == 0) & (y % 11 == 0)
    keep |= edge & ((x + 2 * y) % 7 == 0)
    keep |= (
        inside
        & ((x == 0) | (y == 0) | (x == L.shape[1] - 1) | (y == L.shape[0] - 1))
        & ((x + y) % 4 == 0)
    )
    pts = np.column_stack(np.nonzero(keep)[::-1]).astype("f")
    pts += np.random.default_rng(6270).uniform(-0.16, 0.16, pts.shape)
    pts[pts[:,0] < 0.2,0] = -0.48
    pts[pts[:,1] < 0.2,1] = -0.48
    pts[pts[:,0] > L.shape[1] - 1.2,0] = L.shape[1] - 0.52
    pts[pts[:,1] > L.shape[0] - 1.2,1] = L.shape[0] - 0.52
    tri = Delaunay(pts).simplices[:, ::-1]
    C = np.rint(pts[tri].mean(1)).astype(int)
    tag = L[C[:, 1], C[:, 0]]
    return pts, tri, tag


def shell(pts, tris, name, level, depth, guide, mask, palette, relief):
    # Split pinched vertices: weld adjacent triangles only through shared edges
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    k = mask.shape[1] / 300
    a = tris.ravel()
    b = tris[:, [1, 2, 0]].ravel()
    ids = np.arange(len(a))
    nxt = ids // 3 * 3 + (ids + 1) % 3
    key = np.minimum(a, b).astype("int64") * len(pts) + np.maximum(a, b)
    order = key.argsort()
    same = key[order[1:]] == key[order[:-1]]
    s, t = order[:-1][same], order[1:][same]
    row = np.r_[s, nxt[s]]
    col = np.r_[nxt[t], t]
    adj = coo_matrix((np.ones(len(row), "B"), (row, col)), shape=(len(a), len(a)))
    n, idx = connected_components(adj, directed=False)
    rim = np.ones(len(a), bool)
    rim[s] = False
    rim[t] = False
    edges = np.column_stack([idx[rim], idx[nxt[rim]]])
    f = idx.reshape(-1, 3)
    orig = np.zeros(n, int)
    orig[idx] = a
    uv = pts[orig]
    x, y = uv.T
    px, py = np.rint(uv).astype(int).T
    # Rounded section, softer transition on the back, subtle facial planes
    x0 = max(0, min(px) - 12)
    y0 = max(0, min(py) - 12)
    M = mask[y0 : max(py) + 13, x0 : max(px) + 13].copy()
    M[[0, -1], :] = 0
    M[:, [0, -1]] = 0
    dist = (
        cv.GaussianBlur(cv.distanceTransform(M, cv.DIST_L2, 5), (0, 0), 2.3)[
            py - y0, px - x0
        ]
        / k
    )
    rad = max(2, np.percentile(dist, 98))
    norm = np.clip(dist / rad, 0, 1)
    amp = depth * np.sqrt(1 - (1 - norm) ** 2)
    centre = level - depth * 0.38
    # Lower the bulge at cloth seams. Thin ink lines and folds contribute shallow relief.
    kind = name.lower()
    volume = (
        0.64
        if any(
            k in kind
            for k in ("head", "fac", "shin", "arm", "leg", "calf", "thigh", "muzzle")
        )
        else 0.48
    )
    front = centre + volume * amp + 1.2 + relief[py, px] * np.minimum(norm * 4, 1)
    back = centre - 0.77 * amp - 1.2
    if "face" in name.lower():
        cx, cy = (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
        dx = (x - cx) / max(1, np.ptp(x))
        dy = (y - cy) / max(1, np.ptp(y))
        front += depth * (
            0.16 * np.exp(-60 * dx**2 - 32 * (dy - 0.09) ** 2)
            - 0.055 * np.exp(-20 * (abs(dx) - 0.2) ** 2 - 90 * (dy + 0.09) ** 2)
        )
    V = (
        np.vstack(
            [
                np.column_stack([(x + 0.5) / k - 150, -z, (mask.shape[0] - y - 0.5) / k])
                for z in (front, back)
            ]
        ).astype("f")
        / 150
    )
    F = np.vstack(
        [
            f,
            f[:, ::-1] + n,
            edges[:, [1, 0, 0]] + [0, 0, n],
            edges[:, [1, 0, 1]] + [0, n, n],
        ]
    ).astype("i")
    rgba = palette[py, px].copy()
    return name, V, F, len(f), rgba, guide


def make(d):
    key = d["id"] + "/" + d["face"]
    parts = guides[key]
    p = ROOT / d["path"]
    if hashlib.sha256(p.read_bytes()).hexdigest() != d["sha256"]:
        raise ValueError(f"Source differs from reference or is an LFS pointer: {p}")
    im = Image.open(p)
    assert im.mode == "RGBA"
    palette = np.asarray(im)[:, :, :3]
    a = np.asarray(im)[:, :, 3]
    luma = cv.cvtColor(np.asarray(im), cv.COLOR_RGBA2GRAY).astype("f") / 255
    fine = cv.GaussianBlur(luma, (0, 0), 2.6)
    relief = 1.5 * (fine - cv.GaussianBlur(fine, (0, 0), 11))
    L = labels(parts, a)
    pts, tris, tag = triangulate(L)
    meshes = []
    for i, (name, z, r, path) in enumerate(parts):
        f = tris[tag == i + 1]
        if len(f) > 0:
            meshes.append(
                shell(
                    pts,
                    f,
                    name,
                    z,
                    r,
                    path,
                    (L == i + 1).astype("uint8"),
                    palette,
                    relief,
                )
            )
    Path("geo", d["id"]).mkdir(parents=True, exist_ok=True)
    with open("geo/" + key + ".pkl", "wb") as stream:
        pickle.dump((hashlib.sha256(p.read_bytes()).hexdigest(), meshes), stream)
    print(key, len(meshes), sum(len(x[1]) for x in meshes), flush=True)


if __name__ == "__main__":
    for d in json.load(open("list.json")):
        if d["id"] + "/" + d["face"] in guides and (
            len(sys.argv) == 1
            or d["id"] in sys.argv
            or d["id"] + "/" + d["face"] in sys.argv
        ):
            make(d)
