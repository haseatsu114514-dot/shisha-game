#!/usr/bin/env bash
# Run in a fresh directory so a regeneration cannot replace the archived models.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
export ART="$(cd "$here/../../.." && pwd)"
export OPENBLAS_NUM_THREADS=1
work="$(mktemp -d "$ART/../blender-6270.XXXXXXXX")"
printf '出力先 %s\n' "$work"
cd "$work"
cp -r "$here"/{list.json,maps,scripts} .
mkdir models renders qa
python3 scripts/make.py "$@"
blender -t 4 -b --factory-startup --python-exit-code 1 -P scripts/build.py -- "$@"
python3 scripts/regions.py "$@"
blender -t 4 -b --factory-startup --python-exit-code 1 -P scripts/controls.py -- "$@"
mv models base-models
mv editable models
blender -t 4 -b --factory-startup --python-exit-code 1 -P scripts/render.py -- "$@"
