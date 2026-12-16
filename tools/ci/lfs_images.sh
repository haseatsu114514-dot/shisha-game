#!/usr/bin/env bash
# Replace Git LFS pointer files in the checked-out game folders with the real
# images and DJ audio. Used by CI and the Pages deploy.
#   tools/ci/lfs_images.sh hash   # print a key for the LFS cache
#   tools/ci/lfs_images.sh fetch  # verify tracking, fetch/cache, verify content and replace
#   tools/ci/lfs_images.sh check  # fail if a pointer is left
# It only looks at files on disk. `git lfs ls-files` / `git lfs pull` scan the
# whole tree and, in a sparse blobless checkout, fetch every missing file one by
# one (they hung for over 18 minutes).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
dirs=(assets remake/img)

# The NF04 quick test checks carton files, but the quick job's sparse checkout
# predates this image directory. Include it before computing the cache key or
# replacing LFS pointers so the checked files are actually present.
if [ -f remake/js/daily/shop-art-new-flavors.js ] \
  && [ ! -f remake/img/shop/new-flavors/grapefruit.webp ] \
  && [ "$(git config --bool core.sparseCheckout || true)" = true ]; then
  GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout add '/remake/img/shop/new-flavors/'
fi

# Same situation for the chapter-poem panels: the chapter-poems quick test
# checks the panel images, but the quick job's sparse checkout predates this
# image directory.
if [ -f remake/test/chapter_poems.mjs ] \
  && [ ! -f remake/img/ui/poems/poem_ch1.webp ] \
  && [ "$(git config --bool core.sparseCheckout || true)" = true ]; then
  GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout add '/remake/img/ui/poems/'
fi

# The limited-kuji quick test checks these three stand images. Include them in
# sparse CI checkouts before hashing and fetching their LFS objects.
if [ -f remake/test/kuji_limited.mjs ] \
  && [ ! -f remake/img/shop/equipment-v2/stand_custom_melty.webp ] \
  && [ "$(git config --bool core.sparseCheckout || true)" = true ]; then
  GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout add \
    '/remake/img/shop/equipment-v2/stand_custom_melty.webp' \
    '/remake/img/shop/equipment-v2/stand_custom_tosu.webp' \
    '/remake/img/shop/equipment-v2/stand_custom_engraved.webp'
fi

# The portrait Ichidai Shobu quick test checks that every card has its art
# file, but the quick job's sparse checkout predates this image directory.
if [ -f remake/test/ichidai_duel.mjs ] \
  && [ ! -f remake/img/ui/ichidai/card/all_in.webp ] \
  && [ "$(git config --bool core.sparseCheckout || true)" = true ]; then
  GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout add '/remake/img/ui/ichidai/card/'
fi

# Same situation for the dot-art quick test: it checks that every listed dot
# background and dot portrait file exists, but the quick job's sparse checkout
# predates these image directories. It also checks the film scenes that the dot
# cinema shows on its screen (remake/img/cinema/screens/, #4484).
if [ -f remake/test/dot_art.mjs ] \
  && { [ ! -f remake/img/backgrounds/dot/bg_tonari_inside_day.webp ] || [ ! -f remake/img/cinema/screens/shark_boat.webp ]; } \
  && [ "$(git config --bool core.sparseCheckout || true)" = true ]; then
  GIT_LFS_SKIP_SMUDGE=1 git sparse-checkout add \
    '/remake/img/backgrounds/dot/' \
    '/remake/img/sprites/character_variants/dot/' \
    '/remake/img/cinema/screens/'
fi

# Detect selected tracked files missing from disk, but not sparse exclusions.
# Do not hide errors in find/grep under a process substitution. NUL-delimited
# names keep spaces and embedded newlines intact from discovery to check-attr.
missing=$(git ls-files --deleted -- "${dirs[@]}")
if [ -n "$missing" ]; then
  printf 'Missing tracked assets in checkout:\n%s\n' "$missing" >&2
  exit 1
fi
list=$(mktemp)
trap 'rm -f "$list"' EXIT
find "${dirs[@]}" -type f -size -2k \
  \( -iname '*.png' -o -iname '*.webp' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.gif' -o -path 'assets/audio/dj/*.mp3' \) \
  -exec bash -c 'grep --null -l -m1 "^version https://git-lfs.github.com/spec/v1" "$@" || [ "$?" -eq 1 ]' _ {} + | sort -z > "$list"

case "${1:-}" in
  hash)
    # xargs preserves list order and chunks cat calls below the OS argv limit.
    if [ ! -s "$list" ]; then echo none; else xargs -0 cat < "$list" | sha256sum | cut -c1-32; fi
    ;;
  fetch)
    # One attribute check and one Python process for all cached objects.
    # Only missing downloads fall back to individual git-lfs processes.
    if [ -s "$list" ]; then
      python3 tools/ci/lfs_batch_fetch.py --checkout-from "$list"
    else
      echo "Git LFS assets to fetch: 0"
    fi
    "$0" check
    ;;
  check)
    if [ -s "$list" ]; then
      while IFS= read -r -d '' f; do
        printf 'Git LFS pointer left instead of an asset: %s\n' "$f" >&2
      done < "$list"
      exit 1
    fi
    echo "OK: no selected Git LFS pointers left in ${dirs[*]}"
    ;;
  *)
    echo "usage: $0 hash|fetch|check" >&2
    exit 2
    ;;
esac
