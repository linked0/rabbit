#!/usr/bin/env bash
# Build the WebGL player using an activated Editor with Web Build Support.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
project="$root/unity/WonderlandPlus"
version="$(awk '/^m_EditorVersion:/ {print $2}' "$project/ProjectSettings/ProjectVersion.txt")"
editor="${UNITY_EDITOR:-/Applications/Unity/Hub/Editor/$version/Unity.app/Contents/MacOS/Unity}"
if [[ ! -x "$editor" ]]; then
  echo "Install Unity $version with Web Build Support, or set UNITY_EDITOR to the Editor executable." >&2
  exit 1
fi

# Unity names the generated files after the last directory of the output path.
stage="$(mktemp -d "$project/.webgl.XXXXXXXX")"
destination="$root/public/wonderland-plus/Build"
cleanup() {
  if [[ -d "$stage/previous" && ! -e "$destination" ]]; then
    mv "$stage/previous" "$destination" || return 1
  fi
  rm -rf -- "$stage"
}
trap cleanup EXIT
export WONDERLAND_BUILD_PATH="$stage/WonderlandPlus"
"$editor" -batchmode -nographics -quit -projectPath "$project" -buildTarget WebGL \
  -executeMethod WonderlandBuild.WebGL -logFile -

# Leave the last working player alone on licensing, compiler or packaging failures.
build="$WONDERLAND_BUILD_PATH/Build"
for suffix in loader.js framework.js.unityweb wasm.unityweb data.unityweb; do
  if [[ ! -s "$build/WonderlandPlus.$suffix" ]]; then
    echo "Unity did not produce WonderlandPlus.$suffix" >&2
    exit 1
  fi
done
mkdir -p "$(dirname "$destination")"
if [[ -d "$destination" ]]; then
  mv "$destination" "$stage/previous"
fi
mv "$build" "$destination"
echo "Built Wonderland+ in $destination"
