#!/usr/bin/env bash
# Use "bash apply.sh settings.json <new-directory>" to render a copy and check isolation.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
preset="$(realpath "$1")"
out="$(realpath -m "$2")"
cd "$here"
blender -t 4 -b --factory-startup --python-exit-code 1 -P scripts/apply.py -- "$preset" "$out"
python3 scripts/check_edits.py "$out"
