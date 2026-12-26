"""Report staged Git LFS pointer sizes without fetching or modifying files."""
import argparse
import io
import os
import re
import subprocess

MIB = 1024 * 1024
WARN_BYTES = 10 * MIB
POINTER = re.compile(rb"version https://git-lfs\.github\.com/spec/v1\r?\n"
                     rb"oid sha256:([0-9a-f]{64})\r?\nsize ([0-9]+)\r?\n?")


def git(*args, data=b""):
    # Never fault in missing objects from a partial clone.
    return subprocess.check_output(["git", "--no-lazy-fetch", *args], input=data,
                                   stderr=subprocess.PIPE)


def staged_blobs():
    raw = git("diff", "--cached", "--raw", "--no-abbrev", "--no-renames",
              "--no-ext-diff", "--no-textconv", "--diff-filter=AMT", "-z")
    fields = iter(raw.split(b"\0")[:-1])
    paths = {}
    for header in fields:
        path = next(fields)
        _, mode, _, blob, _ = header.split()
        if mode.startswith(b"100"):
            paths.setdefault(blob, os.fsdecode(path))
    return paths


def staged_pointers():
    paths = staged_blobs()
    if not paths:
        return {}
    # Inspect only small staged blobs, never the working files or large ordinary Git blobs.
    small = []
    for line in git("cat-file", "--batch-check", data=b"\n".join(paths) + b"\n").splitlines():
        fields = line.split()
        if len(fields) != 3:
            raise SystemExit("Git LFS: ステージした Git オブジェクトをローカルで読めません。")
        blob, kind, size = fields
        if kind == b"blob" and int(size) < 1024:
            small.append(blob)
    if not small:
        return {}
    stream = io.BytesIO(git("cat-file", "--batch", data=b"\n".join(small) + b"\n"))
    pointers = {}
    sizes = {}
    for blob in small:
        size = int(stream.readline().split()[2])
        match = POINTER.fullmatch(stream.read(size))
        stream.read(1)  # batch separator
        if match:
            oid, size = match[1], int(match[2])
            # Validate before removing HEAD copies so neither path order hides a conflict.
            if sizes.setdefault(oid, size) != size:
                raise SystemExit(f"Conflicting Git LFS sizes for {oid.decode()}: {sizes[oid]} / {size}")
            pointers[blob] = (oid, size, paths[blob])
    if not pointers:
        return {}
    # A copy or rename of a pointer already in HEAD adds no new version.
    try:
        head = git("rev-parse", "--verify", "--quiet", "HEAD").strip()
    except subprocess.CalledProcessError as error:
        if error.returncode != 1:  # no HEAD yet on the initial commit
            raise
    else:
        for blob in git("ls-tree", "-r", "--format=%(objectname)", head).splitlines():
            pointers.pop(blob, None)
    objects = {}
    for oid, size, path in pointers.values():
        objects.setdefault(oid, (size, path))
    return objects


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--warn-only", action="store_true", help="only report large batches")
    args = parser.parse_args()
    objects = staged_pointers()
    total = sum(size for size, _ in objects.values())
    if args.warn_only and total < WARN_BYTES:
        return
    prefix = "WARN: " if total >= WARN_BYTES else ""
    print(f"{prefix}Git LFS 追加候補 {len(objects)} 種類、合計 {total:,} bytes "
          f"({total / MIB:.2f} MiB、ステージ分の推定)")
    for size, path in sorted(objects.values(), reverse=True)[:5]:
        print(f"  {size / MIB:8.2f} MiB  {path!r}")
    if total >= WARN_BYTES:
        print("送信前に原画・配布物・検査入力の用途と、一時出力の混入を確認してください。"
              "自動除外はしません。詳しくは docs/tools/lfs_usage.md")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        raise SystemExit(error.stderr.decode(errors="replace").splitlines()[0]
                         if error.stderr else "Git LFS: Git の読み取りに失敗しました。")
