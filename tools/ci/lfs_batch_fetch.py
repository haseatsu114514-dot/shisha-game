#!/usr/bin/env python3
"""Download the Git LFS objects behind the given pointer files with a few batch requests.

Used by tools/ci/lfs_images.sh to materialize checked-out assets from the local store.
`git lfs smudge` asks the LFS API once per file. CI checks out without credentials, so a
change to hundreds of images (2026-11-13: 320 portraits re-encoded, LD03) made every browser
shard send hundreds of unauthenticated API requests and fail with "LFS: API rate limit
exceeded". Here the API is asked once per 100 objects; the downloads themselves go to the
storage host and do not count against that limit. Objects already in the local LFS store
(restored from the CI cache) are skipped. With --checkout only unresolved files need
a separate git-lfs process. Never publish bytes that fail the pointer size or SHA-256.

usage: python3 tools/ci/lfs_batch_fetch.py [--checkout] <pointer file>...
       python3 tools/ci/lfs_batch_fetch.py --checkout-from <NUL-delimited file>
"""
import concurrent.futures
import hashlib
import http.client
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

BATCH = 100
WORKERS = 8
LFS_JSON = "application/vnd.git-lfs+json"


def log(message, *, file=None):
    """A closed log sink must not turn a successful fetch into a retry."""
    stream = sys.stdout if file is None else file
    try:
        print(message, file=stream, flush=True)
    except (OSError, ValueError):
        # Python retries buffered writes at shutdown and can otherwise exit 120.
        if stream is sys.__stdout__ or stream is sys.__stderr__:
            try:
                with open(os.devnull, "w") as sink:
                    os.dup2(sink.fileno(), stream.fileno())
            except (OSError, ValueError):
                pass


def lfs_env():
    out = subprocess.run(["git", "lfs", "env"], capture_output=True, text=True, check=True).stdout
    endpoint = re.search(r"^Endpoint=(\S+)", out, re.M)
    media = re.search(r"^LocalMediaDir=(.+)$", out, re.M)
    if not media:
        raise SystemExit("git lfs env: no LocalMediaDir")
    return endpoint.group(1) if endpoint else None, media.group(1).strip()


def read_pointer(path):
    # Only plain SHA-256 pointers can be materialized without LFS extensions.
    with open(path, "rb") as f:
        match = re.fullmatch(rb"version https://git-lfs\.github\.com/spec/v1\r?\n"
                             rb"oid sha256:([0-9a-f]{64})\r?\nsize ([0-9]+)\r?\n?", f.read(2048))
    return (match[1].decode(), int(match[2])) if match else None


def object_path(media, oid):
    return Path(media, oid[:2], oid[2:4], oid)


def stored(media, oid, size):
    path = object_path(media, oid)
    return path.is_file() and path.stat().st_size == size


def request(url, data=None, headers=None, tries=5):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=headers or {}, method="POST" if data else "GET")
            with urllib.request.urlopen(req, timeout=120) as res:
                return res.read()
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == tries - 1:
                raise
        except (urllib.error.URLError, TimeoutError):
            if attempt == tries - 1:
                raise
        time.sleep(2 ** attempt)


def download(media, item):
    oid, size = item["oid"], item["size"]
    action = (item.get("actions") or {}).get("download")
    if not action:
        raise RuntimeError(f"{oid}: {item.get('error', 'no download action')}")
    body = request(action["href"], headers=action.get("header") or {})
    if len(body) != size or hashlib.sha256(body).hexdigest() != oid:
        raise RuntimeError(f"{oid}: content does not match the pointer")
    folder = os.path.join(media, oid[:2], oid[2:4])
    os.makedirs(folder, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=folder)
    with os.fdopen(fd, "wb") as f:
        f.write(body)
    os.replace(tmp, os.path.join(folder, oid))
    return len(body)


def fetch(endpoint, media, pointers):
    # Check even cached declarations before choosing one size for each OID.
    sizes = {}
    for pointer in pointers.values():
        if pointer:
            oid, size = pointer
            if sizes.setdefault(oid, size) != size:
                raise SystemExit(f"Conflicting Git LFS sizes for {oid}: {sizes[oid]} / {size}")
    wanted = {oid: size for oid, size in sizes.items() if not stored(media, oid, size)}
    log(f"Git LFS batch: {len(wanted)} object(s) to download")
    # Unique cache misses, before requests. Retries and smudge are outside this estimate.
    log(f"Git LFS batch: planned payload bytes={sum(wanted.values())}")
    if not wanted:
        return
    if not endpoint:
        raise ValueError("No Git LFS batch endpoint")
    headers = {"Accept": LFS_JSON, "Content-Type": LFS_JSON}
    objects = [{"oid": oid, "size": size} for oid, size in wanted.items()]
    items = {}
    for start in range(0, len(objects), BATCH):
        chunk = objects[start:start + BATCH]
        payload = json.dumps({"operation": "download", "transfers": ["basic"], "objects": chunk}).encode()
        requested = {obj["oid"] for obj in chunk}
        for item in json.loads(request(f"{endpoint}/objects/batch", payload, headers))["objects"]:
            oid = item.get("oid") if isinstance(item, dict) else None
            if not isinstance(oid, str) or oid not in requested or item.get("size") != wanted[oid]:
                log("Git LFS batch: unexpected object or size", file=sys.stderr)
                continue
            # A malformed duplicate must not hide a later usable response.
            actions = item.get("actions")
            action = actions.get("download") if isinstance(actions, dict) else None
            href = action.get("href") if isinstance(action, dict) else None
            if not isinstance(href, str) or not href:
                log(f"Git LFS batch: {oid}: {item.get('error', 'no download action')}", file=sys.stderr)
                continue
            items.setdefault(oid, item)
    downloaded = 0
    verified_bytes = 0
    with concurrent.futures.ThreadPoolExecutor(WORKERS) as pool:
        futures = [pool.submit(download, media, item) for item in items.values()]
        for future in concurrent.futures.as_completed(futures):
            try:
                verified_bytes += future.result()
                downloaded += 1
            except Exception as error:  # left for the per-file smudge that follows
                log(f"Git LFS batch: {error}", file=sys.stderr)
    log(f"Git LFS batch: {downloaded} downloaded, {len(wanted) - downloaded} left for per-file download")
    log(f"Git LFS batch: verified payload bytes={verified_bytes}")


def require_tracked(paths):
    # Pinned ordinary files must never be LFS pointers. Validate every path
    # before downloading or changing anything, with a single git process.
    names = [os.fsencode(path) for path in paths]
    out = subprocess.check_output(["git", "check-attr", "-z", "--stdin", "filter"],
                                  input=b"\0".join(names) + b"\0").split(b"\0")
    for i, path in enumerate(names):
        if out[3 * i:3 * i + 3] != [path, b"filter", b"lfs"]:
            raise SystemExit(f"Asset replaced by a Git LFS pointer (it is pinned as a normal Git file; restore it from main): {os.fsdecode(path)}")


def materialize(media, path, oid, size):
    if stored(media, oid, size):
        body = object_path(media, oid).read_bytes()
    else:
        with open(path, "rb") as src:
            body = subprocess.check_output(["git", "lfs", "smudge", "--", path], stdin=src)
    if len(body) != size or hashlib.sha256(body).hexdigest() != oid:
        raise SystemExit(f"Git LFS content does not match pointer: {path}")
    # Copy rather than link: tests that edit an asset must not poison the cache.
    tmp = tempfile.NamedTemporaryFile(dir=os.path.dirname(path), delete=False)
    try:
        with tmp:
            tmp.write(body)
            os.fchmod(tmp.fileno(), 0o644)
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def main(paths, checkout=False):
    pointers = {path: read_pointer(path) for path in paths}
    if checkout:
        log(f"Git LFS assets to fetch: {len(pointers)}")
        require_tracked(pointers)
        for path, pointer in pointers.items():
            if not pointer:
                raise SystemExit(f"Invalid Git LFS pointer: {path}")
    endpoint, media = lfs_env()
    try:
        fetch(endpoint, media, pointers)
    except (OSError, ValueError, KeyError, TypeError, http.client.HTTPException) as error:
        if not checkout:
            raise
        log(f"Git LFS batch download failed; falling back to per-file download: {error}", file=sys.stderr)
    if checkout:
        for path, pointer in pointers.items():
            materialize(media, path, *pointer)
    return 0


if __name__ == "__main__":
    if sys.argv[1:2] == ["--checkout-from"]:
        if len(sys.argv) != 3:
            raise SystemExit("--checkout-from requires a NUL-delimited file")
        raw = Path(sys.argv[2]).read_bytes()
        if not raw:
            sys.exit(0)
        if not raw.endswith(b"\0"):
            raise SystemExit("Truncated Git LFS path list")
        paths = [os.fsdecode(name) for name in dict.fromkeys(raw[:-1].split(b"\0"))]
        sys.exit(main(paths, checkout=True))
    checkout = sys.argv[1:2] == ["--checkout"]
    sys.exit(main(sys.argv[2:] if checkout else sys.argv[1:], checkout))
